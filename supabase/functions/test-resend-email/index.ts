import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { Resend } from "npm:resend@4.0.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();
    if (!email) throw new Error("Email is required");

    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) throw new Error("RESEND_API_KEY not configured");

    const resend = new Resend(RESEND_API_KEY);

    const recoveryUrl = "https://oi-sweet-song.lovable.app/reset-password?test=true";

    const { data, error } = await resend.emails.send({
      from: "Vaibly <suporte@vaibly.com.br>",
      to: [email],
      subject: "Defina sua senha — Vaibly (TESTE)",
      html: `
        <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 40px 24px; background: #ffffff;">
          <div style="text-align: center; margin-bottom: 32px;">
            <h1 style="color: #0a0a0a; font-size: 24px; font-weight: 800; margin: 0;">Bem-vindo ao Vaibly! 🎉</h1>
          </div>
          <p style="color: #3a3a3a; font-size: 15px; line-height: 1.6; margin-bottom: 8px;">
            Seu pagamento foi confirmado e sua conta já está ativa.
          </p>
          <p style="color: #3a3a3a; font-size: 15px; line-height: 1.6; margin-bottom: 24px;">
            Clique no botão abaixo para definir sua senha e começar a usar o sistema:
          </p>
          <div style="text-align: center; margin-bottom: 32px;">
            <a href="${recoveryUrl}" style="display: inline-block; background: #a3e635; color: #0a0a0a; font-weight: 700; font-size: 15px; text-decoration: none; padding: 14px 32px; border-radius: 10px;">
              Definir minha senha
            </a>
          </div>
          <p style="color: #888; font-size: 13px; line-height: 1.5;">
            Este link expira em 24 horas. Se você não solicitou isso, ignore este e-mail.
          </p>
          <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
          <p style="color: #aaa; font-size: 12px; text-align: center;">
            Vaibly — Gestão inteligente para seu negócio
          </p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      throw error;
    }

    console.log("Test email sent:", data);
    return new Response(JSON.stringify({ success: true, data }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", msg);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
