import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import Solver from "npm:javascript-lp-solver@0.4.24";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get estabelecimento_id
    const { data: estabData } = await supabase.rpc("get_user_estabelecimento_id");
    if (!estabData) {
      return jsonOk({ error: "Usuário sem estabelecimento" });
    }
    const estabId = estabData as string;

    // Parse body
    const body = await req.json().catch(() => ({}));
    const selectedProductIds: string[] | null = body.produto_ids ?? null;
    const minQuantities: Record<string, number> = body.quantidades_minimas ?? {};

    // 1. Fetch active products with ficha técnica (insumos diretos)
    let prodQuery = supabase
      .from("produtos")
      .select("id, nome, preco_venda, preco_custo, ativo")
      .eq("estabelecimento_id", estabId)
      .eq("ativo", true);

    if (selectedProductIds && selectedProductIds.length > 0) {
      prodQuery = prodQuery.in("id", selectedProductIds);
    }

    const { data: allProducts, error: prodErr } = await prodQuery;
    if (prodErr) throw prodErr;
    if (!allProducts || allProducts.length === 0) {
      return jsonOk({ error: "Nenhum produto ativo encontrado." });
    }

    // 2. Get produto_insumos for these products
    const productIds = allProducts.map((p) => p.id);
    const { data: piData, error: piErr } = await supabase
      .from("produto_insumos")
      .select("produto_id, insumo_id, quantidade_usada")
      .in("produto_id", productIds);
    if (piErr) throw piErr;

    // 3. Get produto_preparos for these products
    const { data: ppData, error: ppErr } = await supabase
      .from("produto_preparos")
      .select("produto_id, preparo_id, quantidade_usada")
      .in("produto_id", productIds);
    if (ppErr) throw ppErr;

    // Filter to products that have ficha técnica
    const prodWithFicha = new Set<string>();
    (piData ?? []).forEach((r) => prodWithFicha.add(r.produto_id));
    (ppData ?? []).forEach((r) => prodWithFicha.add(r.produto_id));

    const products = allProducts.filter((p) => prodWithFicha.has(p.id));
    if (products.length === 0) {
      return jsonOk({ error: "Nenhum produto com ficha técnica encontrado." });
    }

    // 4. Get insumos with controla_estoque=true
    const insumoIds = [...new Set((piData ?? []).map((r) => r.insumo_id))];
    const preparoIds = [...new Set((ppData ?? []).map((r) => r.preparo_id))];

    let insumosMap: Record<string, { nome: string; estoque: number }> = {};
    if (insumoIds.length > 0) {
      const { data: insData } = await supabase
        .from("insumos")
        .select("id, nome, estoque_atual, controla_estoque")
        .in("id", insumoIds)
        .eq("controla_estoque", true);
      (insData ?? []).forEach((i) => {
        insumosMap[i.id] = { nome: i.nome, estoque: Number(i.estoque_atual ?? 0) };
      });
    }

    let preparosMap: Record<string, { nome: string; estoque: number }> = {};
    if (preparoIds.length > 0) {
      const { data: prepData } = await supabase
        .from("preparos")
        .select("id, nome, estoque_atual")
        .in("id", preparoIds);
      (prepData ?? []).forEach((p) => {
        preparosMap[p.id] = { nome: p.nome, estoque: Number(p.estoque_atual ?? 0) };
      });
    }

    // Check if all stock is zero
    const allStockZero =
      Object.values(insumosMap).every((i) => i.estoque <= 0) &&
      Object.values(preparosMap).every((p) => p.estoque <= 0);

    if (allStockZero && Object.keys(insumosMap).length + Object.keys(preparosMap).length > 0) {
      return jsonOk({
        aviso: "Estoque zerado em todos os insumos. Não é possível produzir nenhum item.",
        produtos: [],
        totais: { faturamento_total: 0, custo_total: 0, lucro_bruto: 0 },
      });
    }

    // 5. Build LP model
    // Constraints: one per insumo/preparo with stock
    const constraints: Record<string, { max: number }> = {};
    for (const [id, info] of Object.entries(insumosMap)) {
      constraints[`insumo_${id}`] = { max: info.estoque };
    }
    for (const [id, info] of Object.entries(preparosMap)) {
      constraints[`preparo_${id}`] = { max: info.estoque };
    }

    // Variables: one per product
    const variables: Record<string, Record<string, number>> = {};
    const ints: Record<string, number> = {};

    for (const prod of products) {
      const varName = `prod_${prod.id}`;
      const lucroBruto = Number(prod.preco_venda) - Number(prod.preco_custo);
      const varObj: Record<string, number> = { lucro: lucroBruto };

      // Add insumo constraints
      (piData ?? [])
        .filter((r) => r.produto_id === prod.id && insumosMap[r.insumo_id])
        .forEach((r) => {
          varObj[`insumo_${r.insumo_id}`] = Number(r.quantidade_usada);
        });

      // Add preparo constraints
      (ppData ?? [])
        .filter((r) => r.produto_id === prod.id && preparosMap[r.preparo_id])
        .forEach((r) => {
          varObj[`preparo_${r.preparo_id}`] = Number(r.quantidade_usada);
        });

      variables[varName] = varObj;
      ints[varName] = 1;

      // Minimum quantity constraint
      const minQty = minQuantities[prod.id];
      if (minQty && minQty > 0) {
        constraints[`min_${prod.id}`] = { min: minQty } as any;
        varObj[`min_${prod.id}`] = 1;
      }
    }

    const model = {
      optimize: "lucro",
      opType: "max" as const,
      constraints,
      variables,
      ints,
    };

    // 6. Solve
    const solution = Solver.Solve(model);

    if (!solution.feasible) {
      return jsonOk({
        error: "Não foi possível encontrar um mix viável. Verifique se as quantidades mínimas não excedem o estoque disponível.",
      });
    }

    // 7. Build result
    const resultProdutos: any[] = [];
    let totalFat = 0;
    let totalCusto = 0;
    let totalLucro = 0;

    for (const prod of products) {
      const varName = `prod_${prod.id}`;
      const qty = Math.floor(solution[varName] ?? 0);
      if (qty <= 0) continue;

      const fat = qty * Number(prod.preco_venda);
      const custo = qty * Number(prod.preco_custo);
      const lucro = fat - custo;

      // Find limiting insumo for this product
      let limitante: string | null = null;
      let minCap = Infinity;

      (piData ?? [])
        .filter((r) => r.produto_id === prod.id && insumosMap[r.insumo_id])
        .forEach((r) => {
          const cap = Math.floor(insumosMap[r.insumo_id].estoque / Number(r.quantidade_usada));
          if (cap < minCap) {
            minCap = cap;
            limitante = insumosMap[r.insumo_id].nome;
          }
        });

      (ppData ?? [])
        .filter((r) => r.produto_id === prod.id && preparosMap[r.preparo_id])
        .forEach((r) => {
          const cap = Math.floor(preparosMap[r.preparo_id].estoque / Number(r.quantidade_usada));
          if (cap < minCap) {
            minCap = cap;
            limitante = preparosMap[r.preparo_id].nome + " (preparo)";
          }
        });

      resultProdutos.push({
        produto_id: prod.id,
        nome: prod.nome,
        preco_venda: Number(prod.preco_venda),
        preco_custo: Number(prod.preco_custo),
        quantidade_sugerida: qty,
        faturamento_potencial: fat,
        custo_total: custo,
        lucro_bruto: lucro,
        insumo_limitante: limitante,
      });

      totalFat += fat;
      totalCusto += custo;
      totalLucro += lucro;
    }

    resultProdutos.sort((a, b) => b.lucro_bruto - a.lucro_bruto);

    // Get financial config for lucro liquido
    const { data: cfgData } = await supabase
      .from("configuracoes_financeiras")
      .select("tipo_imposto, percentual_imposto, valor_das")
      .eq("estabelecimento_id", estabId)
      .limit(1)
      .maybeSingle();

    let impostoEstimado = 0;
    if (cfgData?.tipo_imposto === "percentual") {
      impostoEstimado = totalFat * (Number(cfgData.percentual_imposto ?? 0) / 100);
    } else if (cfgData?.tipo_imposto === "fixo") {
      impostoEstimado = Number(cfgData.valor_das ?? 0);
    }

    const { data: fixosData } = await supabase
      .from("gastos_fixos")
      .select("valor")
      .eq("estabelecimento_id", estabId)
      .eq("ativo", true);
    const gastosFixos = (fixosData ?? []).reduce((s, r) => s + Number(r.valor), 0);

    const { data: varData } = await supabase
      .from("gastos_variaveis")
      .select("valor")
      .eq("estabelecimento_id", estabId);
    const gastosVar = (varData ?? []).reduce((s, r) => s + Number(r.valor), 0);

    const lucroLiquido = totalLucro - impostoEstimado - gastosFixos - gastosVar;

    return jsonOk({
      produtos: resultProdutos,
      totais: {
        faturamento_total: totalFat,
        custo_total: totalCusto,
        lucro_bruto: totalLucro,
        imposto_estimado: impostoEstimado,
        gastos_fixos: gastosFixos,
        gastos_variaveis: gastosVar,
        lucro_liquido: lucroLiquido,
      },
      config_imposto: {
        tipo: cfgData?.tipo_imposto ?? null,
        percentual: cfgData?.percentual_imposto ?? null,
        valor_das: cfgData?.valor_das ?? null,
      },
    });
  } catch (err: any) {
    console.error("calcular-mix-ideal error:", err);
    return new Response(JSON.stringify({ error: err.message ?? "Erro interno" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function jsonOk(data: any) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: {
      ...{
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers":
          "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
      },
      "Content-Type": "application/json",
    },
  });
}
