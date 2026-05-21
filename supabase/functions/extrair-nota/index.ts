import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { image_base64 } = await req.json();
    if (!image_base64) throw new Error("image_base64 is required");

    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY not configured");

    const resp = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "meta-llama/llama-4-scout-17b-16e-instruct",
        messages: [
          {
            role: "system",
            content: `Você é um extrator de dados de notas fiscais. Analise a imagem e extraia:
- data_compra (formato YYYY-MM-DD)
- fornecedor (nome da empresa/fornecedor)
- cnpj_fornecedor (CNPJ se visível)
- numero_nota (número da nota fiscal)
- valor_total (valor numérico, apenas dígitos e ponto decimal)
- descricao_itens (lista resumida dos itens)

Responda APENAS com JSON válido, sem markdown. Se não conseguir extrair um campo, use string vazia "". NUNCA invente dados.
Exemplo: {"data_compra":"2025-02-20","fornecedor":"Mercado X","cnpj_fornecedor":"12.345.678/0001-90","numero_nota":"123456","valor_total":"150.50","descricao_itens":"Farinha 5kg, Açúcar 2kg, Óleo 900ml"}`,
          },
          {
            role: "user",
            content: [
              { type: "text", text: "Extraia os dados desta nota fiscal." },
              { type: "image_url", image_url: { url: image_base64 } },
            ],
          },
        ],
        max_tokens: 1000,
        temperature: 0.1,
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      console.error("Groq error:", resp.status, errText);
      throw new Error("Erro ao processar imagem");
    }

    const data = await resp.json();
    const content = data.choices?.[0]?.message?.content || "{}";

    // Try to parse JSON from the response
    let extracted: Record<string, string> = {};
    try {
      // Remove possible markdown code fences
      const cleaned = content.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
      extracted = JSON.parse(cleaned);
    } catch {
      console.error("Failed to parse Groq response:", content);
      extracted = {};
    }

    return new Response(JSON.stringify({ extracted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("extrair-nota error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
