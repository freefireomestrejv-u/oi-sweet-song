import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const MP_ACCESS_TOKEN = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!MP_ACCESS_TOKEN) throw new Error("MERCADOPAGO_ACCESS_TOKEN not configured");

    // Authenticate user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { novo_plano_id, assinatura_id, valor_diferenca, periodo } = await req.json();

    if (!novo_plano_id || !assinatura_id || !valor_diferenca || valor_diferenca <= 0) {
      return new Response(JSON.stringify({ error: "Dados inválidos" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch new plan name
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: novoPlano } = await supabaseAdmin
      .from("planos")
      .select("nome")
      .eq("id", novo_plano_id)
      .single();

    const planName = novoPlano?.nome || "Upgrade";
    const isAnual = periodo === "anual";
    const descricao = isAnual
      ? `Vaibly Upgrade → ${planName} (Anual)`
      : `Vaibly Upgrade → ${planName} (Mensal)`;

    // Create Mercado Pago preference
    const mpResponse = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${MP_ACCESS_TOKEN}`,
      },
      body: JSON.stringify({
        items: [
          {
            title: descricao,
            quantity: 1,
            unit_price: valor_diferenca,
            currency_id: "BRL",
          },
        ],
        payer: { email: userData.user.email },
        back_urls: {
          success: "https://oi-sweet-song.lovable.app/pagamento-sucesso",
          failure: "https://oi-sweet-song.lovable.app/upgrade",
          pending: "https://oi-sweet-song.lovable.app/pagamento-sucesso",
        },
        auto_return: "approved",
        external_reference: JSON.stringify({
          type: "upgrade",
          email: userData.user.email,
          novo_plano_id,
          assinatura_id,
          periodo: isAnual ? "anual" : "mensal",
        }),
        notification_url: `https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/mercadopago-webhook`,
        statement_descriptor: "VAIBLY",
      }),
    });

    const mpData = await mpResponse.json();

    if (!mpResponse.ok) {
      console.error("MP error:", mpData);
      throw new Error(`Mercado Pago error: ${JSON.stringify(mpData)}`);
    }

    return new Response(
      JSON.stringify({
        checkout_url: mpData.init_point,
        preference_id: mpData.id,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: unknown) {
    console.error("Upgrade checkout error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
