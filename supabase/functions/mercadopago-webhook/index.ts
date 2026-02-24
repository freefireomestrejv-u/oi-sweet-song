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

    const body = await req.json();
    console.log("Webhook received:", JSON.stringify(body));

    // Mercado Pago sends different notification types
    // We care about "payment" type
    if (body.type !== "payment" && body.action !== "payment.created" && body.action !== "payment.updated") {
      // Also handle the IPN format
      if (body.topic !== "payment") {
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Get payment ID from different webhook formats
    const paymentId = body.data?.id || body.resource?.split("/").pop();
    if (!paymentId) {
      console.log("No payment ID found in webhook");
      return new Response(JSON.stringify({ received: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch payment details from Mercado Pago
    const mpResponse = await fetch(`https://api.mercadopago.com/v1/payments/${paymentId}`, {
      headers: { Authorization: `Bearer ${MP_ACCESS_TOKEN}` },
    });

    const payment = await mpResponse.json();
    console.log("Payment details:", JSON.stringify({
      status: payment.status,
      external_reference: payment.external_reference,
      payer_email: payment.payer?.email,
    }));

    if (!mpResponse.ok) {
      console.error("Failed to fetch payment:", payment);
      return new Response(JSON.stringify({ error: "Failed to fetch payment" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Only process approved payments
    if (payment.status !== "approved") {
      console.log(`Payment ${paymentId} status: ${payment.status} — skipping`);
      return new Response(JSON.stringify({ received: true, status: payment.status }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse external reference
    let ref: { estabelecimento_id: string; plano_id: string; periodo: string };
    try {
      ref = JSON.parse(payment.external_reference);
    } catch {
      console.error("Invalid external_reference:", payment.external_reference);
      return new Response(JSON.stringify({ error: "Invalid reference" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Calculate expiration
    const now = new Date();
    const expiraEm = new Date(now);
    if (ref.periodo === "anual") {
      expiraEm.setFullYear(expiraEm.getFullYear() + 1);
    } else {
      expiraEm.setMonth(expiraEm.getMonth() + 1);
    }

    // Upsert subscription — update if exists, create if not
    const { data: existing } = await supabaseAdmin
      .from("assinaturas")
      .select("id")
      .eq("estabelecimento_id", ref.estabelecimento_id)
      .maybeSingle();

    if (existing) {
      const { error } = await supabaseAdmin
        .from("assinaturas")
        .update({
          plano_id: ref.plano_id,
          status: "ativa",
          inicio_em: now.toISOString(),
          expira_em: expiraEm.toISOString(),
          mp_subscription_id: String(paymentId),
          mp_payer_email: payment.payer?.email || null,
          periodo: ref.periodo,
        })
        .eq("id", existing.id);

      if (error) {
        console.error("Error updating subscription:", error);
        throw error;
      }
      console.log(`Subscription updated for ${ref.estabelecimento_id}`);
    } else {
      const { error } = await supabaseAdmin
        .from("assinaturas")
        .insert({
          estabelecimento_id: ref.estabelecimento_id,
          plano_id: ref.plano_id,
          status: "ativa",
          inicio_em: now.toISOString(),
          expira_em: expiraEm.toISOString(),
          mp_subscription_id: String(paymentId),
          mp_payer_email: payment.payer?.email || null,
          periodo: ref.periodo,
        });

      if (error) {
        console.error("Error creating subscription:", error);
        throw error;
      }
      console.log(`Subscription created for ${ref.estabelecimento_id}`);
    }

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    console.error("Webhook error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
