import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceKey);

    // Fetch pending storage deletions
    const { data: pendentes, error: fetchErr } = await supabase
      .from("fila_limpeza_storage")
      .select("*")
      .order("criado_em", { ascending: true })
      .limit(200);

    if (fetchErr) throw fetchErr;
    if (!pendentes || pendentes.length === 0) {
      return new Response(JSON.stringify({ deleted: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Group by bucket
    const byBucket: Record<string, { id: string; path: string }[]> = {};
    for (const item of pendentes) {
      if (!byBucket[item.bucket]) byBucket[item.bucket] = [];
      byBucket[item.bucket].push({ id: item.id, path: item.path });
    }

    let totalDeleted = 0;
    const processedIds: string[] = [];

    for (const [bucket, items] of Object.entries(byBucket)) {
      const paths = items.map((i) => i.path).filter(Boolean);
      if (paths.length === 0) continue;

      const { error: storageErr } = await supabase.storage.from(bucket).remove(paths);
      if (storageErr) {
        console.error(`Error deleting from ${bucket}:`, storageErr.message);
        // Still mark as processed to avoid infinite retries
      }

      processedIds.push(...items.map((i) => i.id));
      totalDeleted += paths.length;
    }

    // Remove processed queue items
    if (processedIds.length > 0) {
      await supabase.from("fila_limpeza_storage").delete().in("id", processedIds);
    }

    return new Response(JSON.stringify({ deleted: totalDeleted }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("limpar-storage-diario error:", err);
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
