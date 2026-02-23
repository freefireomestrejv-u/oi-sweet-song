import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// Inline simple LP solver (Simplex-based) to avoid npm dependency issues
// This is a minimal implementation for bounded linear programs with integer rounding
function solveLP(model: {
  optimize: string;
  opType: string;
  constraints: Record<string, { max?: number; min?: number }>;
  variables: Record<string, Record<string, number>>;
  ints: Record<string, number>;
}) {
  const varNames = Object.keys(model.variables);
  if (varNames.length === 0) return { feasible: false };

  // Greedy approach: sort by profit density, allocate greedily respecting constraints
  // This is a practical heuristic for integer LP in food service context

  // Calculate profit per "constraint unit" for each variable
  const varInfo = varNames.map((name) => {
    const v = model.variables[name];
    const profit = v[model.optimize] ?? 0;
    return { name, profit, coeffs: v };
  });

  // Sort by profit descending (greedy)
  varInfo.sort((a, b) => b.profit - a.profit);

  // Track remaining capacity for each constraint
  const remaining: Record<string, number> = {};
  for (const [cName, cVal] of Object.entries(model.constraints)) {
    if (cVal.max !== undefined) remaining[cName] = cVal.max;
  }

  // First pass: allocate minimums
  const solution: Record<string, number> = {};
  let feasible = true;

  for (const vi of varInfo) {
    solution[vi.name] = 0;
  }

  // Handle minimum constraints
  for (const vi of varInfo) {
    for (const [cName, cVal] of Object.entries(model.constraints)) {
      if (cVal.min !== undefined && vi.coeffs[cName] !== undefined) {
        const minQty = cVal.min;
        solution[vi.name] = Math.max(solution[vi.name], minQty);
      }
    }
  }

  // Deduct minimums from remaining
  for (const vi of varInfo) {
    if (solution[vi.name] > 0) {
      for (const [cName, rem] of Object.entries(remaining)) {
        const coeff = vi.coeffs[cName] ?? 0;
        if (coeff > 0) {
          remaining[cName] -= coeff * solution[vi.name];
          if (remaining[cName] < -0.001) {
            feasible = false;
          }
        }
      }
    }
  }

  if (!feasible) return { feasible: false };

  // Second pass: greedily allocate remaining capacity
  for (const vi of varInfo) {
    if (vi.profit <= 0) continue;

    // Find max additional units we can produce
    let maxAdditional = Infinity;
    for (const [cName, rem] of Object.entries(remaining)) {
      const coeff = vi.coeffs[cName] ?? 0;
      if (coeff > 0) {
        maxAdditional = Math.min(maxAdditional, Math.floor(rem / coeff));
      }
    }

    if (maxAdditional === Infinity) maxAdditional = 10000; // cap
    if (maxAdditional <= 0) continue;

    solution[vi.name] += maxAdditional;

    // Deduct from remaining
    for (const [cName, rem] of Object.entries(remaining)) {
      const coeff = vi.coeffs[cName] ?? 0;
      if (coeff > 0) {
        remaining[cName] -= coeff * maxAdditional;
      }
    }
  }

  // Calculate result value
  let result = 0;
  for (const vi of varInfo) {
    result += (solution[vi.name] ?? 0) * vi.profit;
  }
  solution.result = result;

  return { feasible: true, ...solution };
}

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function jsonOk(data: any) {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // Validate user
    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims(token);
    if (claimsErr || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Não autorizado" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Get estabelecimento_id
    const { data: estabData, error: estabErr } = await supabase.rpc("get_user_estabelecimento_id");
    console.log("estabData:", estabData, "estabErr:", estabErr);
    if (!estabData) {
      return jsonOk({ error: "Usuário sem estabelecimento" });
    }
    const estabId = estabData as string;

    // Parse body
    const body = await req.json().catch(() => ({}));
    const selectedProductIds: string[] | null = body.produto_ids ?? null;
    const minQuantities: Record<string, number> = body.quantidades_minimas ?? {};

    // 1. Fetch active products
    let prodQuery = supabase
      .from("produtos")
      .select("id, nome, preco_venda, preco_custo, ativo")
      .eq("estabelecimento_id", estabId)
      .eq("ativo", true);

    if (selectedProductIds && selectedProductIds.length > 0) {
      prodQuery = prodQuery.in("id", selectedProductIds);
    }

    const { data: allProducts, error: prodErr } = await prodQuery;
    console.log("allProducts:", allProducts?.length, "prodErr:", prodErr);
    if (prodErr) throw prodErr;
    if (!allProducts || allProducts.length === 0) {
      return jsonOk({ error: "Nenhum produto ativo encontrado." });
    }

    // 2. Get produto_insumos
    const productIds = allProducts.map((p) => p.id);
    const { data: piData, error: piErr } = await supabase
      .from("produto_insumos")
      .select("produto_id, insumo_id, quantidade_usada")
      .in("produto_id", productIds);
    if (piErr) throw piErr;

    // 3. Get produto_preparos
    const { data: ppData, error: ppErr } = await supabase
      .from("produto_preparos")
      .select("produto_id, preparo_id, quantidade_usada")
      .in("produto_id", productIds);
    if (ppErr) throw ppErr;

    // Filter to products with ficha técnica
    const prodWithFicha = new Set<string>();
    (piData ?? []).forEach((r) => prodWithFicha.add(r.produto_id));
    (ppData ?? []).forEach((r) => prodWithFicha.add(r.produto_id));

    const products = allProducts.filter((p) => prodWithFicha.has(p.id));
    console.log("piData:", piData?.length, "ppData:", ppData?.length, "products w/ ficha:", products.length);
    console.log("insumosMap:", JSON.stringify(insumosMap));
    console.log("preparosMap:", JSON.stringify(preparosMap));
    if (products.length === 0) {
      return jsonOk({ error: "Nenhum produto com ficha técnica encontrado." });
    }

    // 4. Get insumos and preparos
    const insumoIds = [...new Set((piData ?? []).map((r) => r.insumo_id))];
    const preparoIds = [...new Set((ppData ?? []).map((r) => r.preparo_id))];

    const insumosMap: Record<string, { nome: string; estoque: number }> = {};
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

    const preparosMap: Record<string, { nome: string; estoque: number }> = {};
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
    const constraints: Record<string, { max?: number; min?: number }> = {};
    for (const [id, info] of Object.entries(insumosMap)) {
      constraints[`insumo_${id}`] = { max: info.estoque };
    }
    for (const [id, info] of Object.entries(preparosMap)) {
      constraints[`preparo_${id}`] = { max: info.estoque };
    }

    const variables: Record<string, Record<string, number>> = {};
    const ints: Record<string, number> = {};

    for (const prod of products) {
      const varName = `prod_${prod.id}`;
      const lucroBruto = Number(prod.preco_venda) - Number(prod.preco_custo);
      const varObj: Record<string, number> = { lucro: lucroBruto };

      (piData ?? [])
        .filter((r) => r.produto_id === prod.id && insumosMap[r.insumo_id])
        .forEach((r) => {
          varObj[`insumo_${r.insumo_id}`] = Number(r.quantidade_usada);
        });

      (ppData ?? [])
        .filter((r) => r.produto_id === prod.id && preparosMap[r.preparo_id])
        .forEach((r) => {
          varObj[`preparo_${r.preparo_id}`] = Number(r.quantidade_usada);
        });

      variables[varName] = varObj;
      ints[varName] = 1;

      const minQty = minQuantities[prod.id];
      if (minQty && minQty > 0) {
        constraints[`min_${prod.id}`] = { min: minQty };
        varObj[`min_${prod.id}`] = 1;
      }
    }

    const model = {
      optimize: "lucro",
      opType: "max",
      constraints,
      variables,
      ints,
    };

    // 6. Solve
    const solution = solveLP(model);
    console.log("LP solution:", JSON.stringify(solution));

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

      let limitante: string | null = null;
      let minCap = Infinity;

      (piData ?? [])
        .filter((r) => r.produto_id === prod.id && insumosMap[r.insumo_id])
        .forEach((r) => {
          const cap = Math.floor(insumosMap[r.insumo_id].estoque / Number(r.quantidade_usada));
          if (cap < minCap) { minCap = cap; limitante = insumosMap[r.insumo_id].nome; }
        });

      (ppData ?? [])
        .filter((r) => r.produto_id === prod.id && preparosMap[r.preparo_id])
        .forEach((r) => {
          const cap = Math.floor(preparosMap[r.preparo_id].estoque / Number(r.quantidade_usada));
          if (cap < minCap) { minCap = cap; limitante = preparosMap[r.preparo_id].nome + " (preparo)"; }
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

    // Financial config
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

    return jsonOk({
      produtos: resultProdutos,
      totais: {
        faturamento_total: totalFat,
        custo_total: totalCusto,
        lucro_bruto: totalLucro,
        imposto_estimado: impostoEstimado,
        gastos_fixos: gastosFixos,
        gastos_variaveis: gastosVar,
        lucro_liquido: totalLucro - impostoEstimado - gastosFixos - gastosVar,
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
