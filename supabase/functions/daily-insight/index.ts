import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "llama-3.1-8b-instant";

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const groqKey = Deno.env.get("GROQ_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get yesterday's date in Brasília timezone
    const now = new Date();
    const brFormatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const todayBR = brFormatter.format(now);

    // Yesterday in BR
    const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const yesterdayBR = brFormatter.format(yesterdayDate);

    // Get all establishments with active plans that include consultor_ia
    const { data: assinaturas } = await supabase
      .from("assinaturas")
      .select("estabelecimento_id, plano_id, planos(modulos_permitidos)")
      .eq("status", "ativa");

    if (!assinaturas || assinaturas.length === 0) {
      return new Response(JSON.stringify({ message: "No active subscriptions" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Filter only plans with consultor_ia access
    const estabsComIA = assinaturas.filter((a: any) => {
      const modulos = (a.planos as any)?.modulos_permitidos ?? [];
      return modulos.includes("consultor_ia");
    });

    let generated = 0;
    let skipped = 0;

    for (const assinatura of estabsComIA) {
      const estabId = assinatura.estabelecimento_id;

      // Check if insight already exists for today
      const { data: existing } = await supabase
        .from("consultor_insights")
        .select("id")
        .eq("estabelecimento_id", estabId)
        .eq("data_referencia", todayBR)
        .limit(1);

      if (existing && existing.length > 0) {
        skipped++;
        continue;
      }

      // Fetch yesterday's sales data
      const startOfYesterday = `${yesterdayBR}T00:00:00-03:00`;
      const endOfYesterday = `${yesterdayBR}T23:59:59-03:00`;

      const [pagRes, comandasRes, vrRes] = await Promise.all([
        supabase
          .from("pagamentos")
          .select("valor, metodo")
          .eq("estabelecimento_id", estabId)
          .gte("criado_em", startOfYesterday)
          .lte("criado_em", endOfYesterday),
        supabase
          .from("comandas")
          .select("valor_total, desconto_manual")
          .eq("estabelecimento_id", estabId)
          .eq("status", "fechada")
          .gte("closed_at", startOfYesterday)
          .lte("closed_at", endOfYesterday),
        supabase
          .from("vendas_rapidas")
          .select("valor_total")
          .eq("estabelecimento_id", estabId)
          .gte("created_at", startOfYesterday)
          .lte("created_at", endOfYesterday),
      ]);

      const pags = pagRes.data ?? [];
      const comandas = comandasRes.data ?? [];
      const vr = (vrRes.data ?? []) as any[];

      const faturamento = pags.reduce((s: number, p: any) => s + Number(p.valor), 0)
        + vr.reduce((s: number, v: any) => s + Number(v.valor_total), 0);
      const qtdVendas = comandas.length + vr.length;
      const ticketMedio = qtdVendas > 0 ? faturamento / qtdVendas : 0;
      const descontos = comandas.reduce((s: number, c: any) => s + Number(c.desconto_manual ?? 0), 0);

      // Payment breakdown
      const porMetodo: Record<string, number> = {};
      pags.forEach((p: any) => {
        porMetodo[p.metodo] = (porMetodo[p.metodo] ?? 0) + Number(p.valor);
      });

      const fmtBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

      const contexto = `Dados de ontem (${yesterdayBR}):
- Faturamento: ${fmtBRL(faturamento)}
- Vendas: ${qtdVendas}
- Ticket médio: ${fmtBRL(ticketMedio)}
- Descontos: ${fmtBRL(descontos)}
- Pagamentos: ${Object.entries(porMetodo).map(([m, v]) => `${m}: ${fmtBRL(v)}`).join(", ") || "nenhum"}`;

      // Generate insight via Groq
      const groqRes = await fetch(GROQ_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            {
              role: "system",
              content: `Você é um consultor financeiro de restaurantes. Gere um insight curto (máximo 2 frases) sobre o dia anterior do estabelecimento. Seja direto, use dados concretos. Formate valores em R$ com ponto para milhar e vírgula para centavos. Não use emojis. Não use listas. Tom: consultivo e confiante.`,
            },
            { role: "user", content: contexto },
          ],
          temperature: 0.7,
          max_tokens: 150,
        }),
      });

      if (!groqRes.ok) {
        console.error(`Groq error for ${estabId}:`, await groqRes.text());
        continue;
      }

      const groqData = await groqRes.json();
      const insight = groqData.choices?.[0]?.message?.content?.trim();

      if (!insight) continue;

      // Save insight
      await supabase.from("consultor_insights").insert({
        estabelecimento_id: estabId,
        conteudo: insight,
        data_referencia: todayBR,
      });

      generated++;

      // Small delay to avoid rate limits
      await new Promise((r) => setTimeout(r, 500));
    }

    return new Response(
      JSON.stringify({ message: `Generated: ${generated}, Skipped: ${skipped}` }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    console.error("Daily insight error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
