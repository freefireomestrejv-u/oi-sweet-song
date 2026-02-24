import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

async function waitForUsuario(
  supabaseAdmin: ReturnType<typeof createClient>,
  authUserId: string,
  maxAttempts = 5,
  intervalMs = 300
): Promise<{ id: string; estabelecimento_id: string } | null> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const { data } = await supabaseAdmin
      .from("usuarios")
      .select("id, estabelecimento_id")
      .eq("auth_user_id", authUserId)
      .single();
    if (data) return data;
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // Validate requesting user is admin
    const { data: { user } } = await supabaseUser.auth.getUser();
    if (!user) {
      return new Response(
        JSON.stringify({ error: "Token inválido" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: adminUser, error: adminError } = await supabaseUser
      .from("usuarios")
      .select("id, estabelecimento_id, tipo")
      .eq("auth_user_id", user.id)
      .eq("tipo", "admin")
      .eq("ativo", true)
      .single();

    if (adminError || !adminUser) {
      return new Response(
        JSON.stringify({ error: "Apenas administradores podem criar funcionários" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { email, senha, nome, cargo_id } = await req.json();
    if (!email || !senha || !nome) {
      return new Response(
        JSON.stringify({ error: "email, senha e nome são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Create auth user
    const { data: newAuthUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome, is_funcionario: true },
    });

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Wait for trigger with retry loop
    const newUsuario = await waitForUsuario(supabaseAdmin, newAuthUser.user.id);

    if (!newUsuario) {
      return new Response(
        JSON.stringify({ error: "Registro do usuário não foi criado pelo trigger após 5 tentativas. Tente novamente." }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const oldEstabId = newUsuario.estabelecimento_id;

    const { error: updateError } = await supabaseAdmin
      .from("usuarios")
      .update({
        estabelecimento_id: adminUser.estabelecimento_id,
        tipo: "atendente",
        tipo_conta: "funcionario",
        cargo_id: cargo_id || null,
      })
      .eq("id", newUsuario.id);

    if (updateError) {
      return new Response(
        JSON.stringify({ error: "Falha ao atualizar registro do funcionário: " + updateError.message }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Remove auto-created assinatura and estabelecimento
    if (oldEstabId !== adminUser.estabelecimento_id) {
      await supabaseAdmin
        .from("assinaturas")
        .delete()
        .eq("estabelecimento_id", oldEstabId);
      await supabaseAdmin
        .from("estabelecimentos")
        .delete()
        .eq("id", oldEstabId);
    }

    return new Response(
      JSON.stringify({ success: true, message: "Funcionário criado com sucesso" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
