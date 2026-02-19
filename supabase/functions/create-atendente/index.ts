import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
    // Validate auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(
        JSON.stringify({ error: "Não autorizado" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Create client with user's token to check permissions
    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabaseUser.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: "Token inválido" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const adminAuthId = claimsData.claims.sub;

    // Check if requesting user is admin
    const { data: adminUser, error: adminError } = await supabaseUser
      .from("usuarios")
      .select("id, estabelecimento_id, tipo")
      .eq("auth_user_id", adminAuthId)
      .eq("tipo", "admin")
      .eq("ativo", true)
      .single();

    if (adminError || !adminUser) {
      return new Response(
        JSON.stringify({ error: "Apenas admins podem criar atendentes" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Parse request body
    const { email, senha, nome } = await req.json();
    if (!email || !senha || !nome) {
      return new Response(
        JSON.stringify({ error: "email, senha e nome são obrigatórios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Use service role client to create the auth user
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Create auth user (this will NOT trigger handle_new_user since we'll handle it manually)
    const { data: newAuthUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome, is_atendente: true },
    });

    if (createError) {
      return new Response(
        JSON.stringify({ error: createError.message }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // The trigger handle_new_user will fire and create an estabelecimento for this user.
    // We need to fix that: delete the auto-created estabelecimento and update the usuario record.
    // Instead, let's update the usuario to point to the admin's estabelecimento.
    
    // Wait a moment for the trigger to complete
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Find the auto-created usuario record and update it
    const { data: newUsuario, error: findError } = await supabaseAdmin
      .from("usuarios")
      .select("id, estabelecimento_id")
      .eq("auth_user_id", newAuthUser.user.id)
      .single();

    if (newUsuario) {
      const oldEstabId = newUsuario.estabelecimento_id;

      // Update usuario to be atendente in admin's estabelecimento
      await supabaseAdmin
        .from("usuarios")
        .update({
          estabelecimento_id: adminUser.estabelecimento_id,
          tipo: "atendente",
        })
        .eq("id", newUsuario.id);

      // Delete the auto-created estabelecimento
      if (oldEstabId !== adminUser.estabelecimento_id) {
        await supabaseAdmin
          .from("estabelecimentos")
          .delete()
          .eq("id", oldEstabId);
      }
    }

    return new Response(
      JSON.stringify({ success: true, message: "Atendente criado com sucesso" }),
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
