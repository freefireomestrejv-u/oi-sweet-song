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

    const { plano_id, periodo, email } = await req.json();

    if (!plano_id || !email) {
      return new Response(JSON.stringify({ error: "Missing required fields: plano_id, email" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch plan details
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: plano, error: planoError } = await supabaseAdmin
      .from("planos")
      .select("id, nome, preco_mensal")
      .eq("id", plano_id)
      .single();

    if (planoError || !plano) {
      return new Response(JSON.stringify({ error: "Plano não encontrado" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if user already exists
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const userExists = existingUsers?.users?.some((u) => u.email === email);
    if (userExists) {
      return new Response(JSON.stringify({ error: "Este e-mail já possui uma conta. Faça login." }), {
        status: 409,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Calculate price based on period
    const isAnual = periodo === "anual";
    const precoMensal = plano.preco_mensal;
    const valorTotal = isAnual ? Math.round(precoMensal * 12 * 0.8) : precoMensal;
    const descricao = isAnual
      ? `Vaibly ${plano.nome} — Plano Anual`
      : `Vaibly ${plano.nome} — Plano Mensal`;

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
            unit_price: valorTotal,
            currency_id: "BRL",
          },
        ],
        payer: { email },
        back_urls: {
          success: "https://oi-sweet-song.lovable.app/pagamento-sucesso",
          failure: "https://oi-sweet-song.lovable.app/landing#planos",
          pending: "https://oi-sweet-song.lovable.app/pagamento-sucesso",
        },
        auto_return: "approved",
        external_reference: JSON.stringify({
          email,
          plano_id,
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
    console.error("Checkout error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
