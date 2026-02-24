import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function waitForUsuario(supabaseAdmin: any, authUserId: string, maxRetries = 8, delayMs = 400): Promise<any> {
  for (let i = 0; i < maxRetries; i++) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select("id, estabelecimento_id")
      .eq("auth_user_id", authUserId)
      .maybeSingle();
    if (data) return data;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const MP_ACCESS_TOKEN = Deno.env.get("MERCADOPAGO_ACCESS_TOKEN");
    if (!MP_ACCESS_TOKEN) throw new Error("MERCADOPAGO_ACCESS_TOKEN not configured");

    const body = await req.json();
    console.log("Webhook received:", JSON.stringify(body));

    // Filter for payment events only
    if (body.type !== "payment" && body.action !== "payment.created" && body.action !== "payment.updated") {
      if (body.topic !== "payment") {
        return new Response(JSON.stringify({ received: true }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const paymentId = body.data?.id || body.resource?.split("/").pop();
    if (!paymentId) {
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

    if (payment.status !== "approved") {
      console.log(`Payment ${paymentId} status: ${payment.status} — skipping`);
      return new Response(JSON.stringify({ received: true, status: payment.status }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Parse external reference
    let ref: { email: string; plano_id: string; periodo: string; estabelecimento_id?: string };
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

    const email = ref.email || payment.payer?.email;
    if (!email) {
      console.error("No email found in reference or payment");
      return new Response(JSON.stringify({ error: "No email" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── FLOW: Check if user already exists or create new one ──
    let authUserId: string;
    let estabelecimentoId: string;
    let isNewUser = false;

    // Check existing user by email
    const { data: existingUsers } = await supabaseAdmin.auth.admin.listUsers();
    const existingUser = existingUsers?.users?.find((u: any) => u.email === email);

    if (existingUser) {
      // Existing user — just update subscription
      authUserId = existingUser.id;
      const usuario = await waitForUsuario(supabaseAdmin, authUserId);
      if (!usuario) {
        console.error("Usuario record not found for existing auth user:", authUserId);
        return new Response(JSON.stringify({ error: "User record not found" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      estabelecimentoId = usuario.estabelecimento_id;
      console.log(`Existing user found: ${authUserId}, estabelecimento: ${estabelecimentoId}`);
    } else {
      // New user — create via admin
      isNewUser = true;
      const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true, // Auto-confirm email since they paid
      });

      if (createError || !newUser?.user) {
        console.error("Error creating user:", createError);
        return new Response(JSON.stringify({ error: "Failed to create user" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      authUserId = newUser.user.id;
      console.log(`New user created: ${authUserId}`);

      // Wait for handle_new_user trigger to create usuario + estabelecimento
      const usuario = await waitForUsuario(supabaseAdmin, authUserId);
      if (!usuario) {
        console.error("Trigger did not create usuario record in time for:", authUserId);
        return new Response(JSON.stringify({ error: "User provisioning timeout" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      estabelecimentoId = usuario.estabelecimento_id;
      console.log(`Estabelecimento created by trigger: ${estabelecimentoId}`);
    }

    // ── Update/create subscription ──
    const now = new Date();
    const expiraEm = new Date(now);
    if (ref.periodo === "anual") {
      expiraEm.setFullYear(expiraEm.getFullYear() + 1);
    } else {
      expiraEm.setMonth(expiraEm.getMonth() + 1);
    }

    const subscriptionData = {
      plano_id: ref.plano_id,
      status: "ativa",
      inicio_em: now.toISOString(),
      expira_em: expiraEm.toISOString(),
      mp_subscription_id: String(paymentId),
      mp_payer_email: email,
      periodo: ref.periodo,
    };

    const { data: existing } = await supabaseAdmin
      .from("assinaturas")
      .select("id")
      .eq("estabelecimento_id", estabelecimentoId)
      .maybeSingle();

    if (existing) {
      const { error } = await supabaseAdmin
        .from("assinaturas")
        .update(subscriptionData)
        .eq("id", existing.id);
      if (error) {
        console.error("Error updating subscription:", error);
        throw error;
      }
      console.log(`Subscription updated for ${estabelecimentoId}`);
    } else {
      const { error } = await supabaseAdmin
        .from("assinaturas")
        .insert({ estabelecimento_id: estabelecimentoId, ...subscriptionData });
      if (error) {
        console.error("Error creating subscription:", error);
        throw error;
      }
      console.log(`Subscription created for ${estabelecimentoId}`);
    }

    // ── Send password reset link for new users ──
    if (isNewUser) {
      const { error: resetError } = await supabaseAdmin.auth.admin.generateLink({
        type: "recovery",
        email,
        options: {
          redirectTo: "https://oi-sweet-song.lovable.app/reset-password",
        },
      });

      if (resetError) {
        console.error("Error generating recovery link:", resetError);
        // Don't fail the webhook — subscription is already created
      } else {
        console.log(`Recovery link sent to ${email}`);
      }
    }

    return new Response(JSON.stringify({ success: true, new_user: isNewUser }), {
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
