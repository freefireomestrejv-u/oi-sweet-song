const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || "";
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SITE_URL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : process.env.SITE_URL || "https://oi-sweet-song.lovable.app";

async function supabaseQuery(table: string, query: Record<string, string>) {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    params.set(k, v);
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${params}`, {
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) return null;
  return res.json();
}

function buildHtml(og: { title: string; description: string; image: string; url: string }) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${esc(og.title)}" />
  <meta property="og:description" content="${esc(og.description)}" />
  <meta property="og:image" content="${esc(og.image)}" />
  <meta property="og:url" content="${esc(og.url)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(og.title)}" />
  <meta name="twitter:description" content="${esc(og.description)}" />
  <meta name="twitter:image" content="${esc(og.image)}" />
  <title>${esc(og.title)}</title>
</head>
<body></body>
</html>`;
}

function formatPrice(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default async function handler(req: Request): Promise<Response> {
  try {
    const url = new URL(req.url);
    const pathname = url.searchParams.get("path") || "";
    const produtoParam = url.searchParams.get("produto") || "";

    const slugMatch = pathname.match(/\/cardapio-digital\/([^/?#]+)/);
    if (!slugMatch) {
      return new Response("Not found", { status: 404 });
    }
    const slug = slugMatch[1];

    const cardapios = await supabaseQuery("cardapio_digital", {
      slug: `eq.${slug}`,
      select: "id,nome_estabelecimento,logo_url,slug",
      limit: "1",
    });

    if (!cardapios || cardapios.length === 0) {
      return new Response("Cardápio não encontrado", { status: 404 });
    }

    const cardapio = cardapios[0];
    const cardapioUrl = `${SITE_URL}/cardapio-digital/${slug}`;

    if (produtoParam) {
      const produtos = await supabaseQuery("cardapio_digital_produtos", {
        id: `eq.${produtoParam}`,
        cardapio_id: `eq.${cardapio.id}`,
        select: "id,nome,descricao,preco,foto_url,tem_variacoes",
        limit: "1",
      });

      if (produtos && produtos.length > 0) {
        const produto = produtos[0];
        let precoLabel = formatPrice(produto.preco);

        if (produto.tem_variacoes) {
          const variacoes = await supabaseQuery("cardapio_digital_produto_variacoes", {
            produto_id: `eq.${produto.id}`,
            select: "preco",
            order: "preco.asc",
            limit: "1",
          });
          if (variacoes && variacoes.length > 0) {
            precoLabel = `A partir de ${formatPrice(variacoes[0].preco)}`;
          }
        }

        const descParts = [produto.descricao || "", precoLabel].filter(Boolean);
        const html = buildHtml({
          title: `${produto.nome} — ${cardapio.nome_estabelecimento}`,
          description: descParts.join(" · "),
          image: produto.foto_url || cardapio.logo_url || "",
          url: `${cardapioUrl}?produto=${produto.id}`,
        });

        return new Response(html, {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "s-maxage=300, stale-while-revalidate=600",
          },
        });
      }
    }

    const html = buildHtml({
      title: cardapio.nome_estabelecimento,
      description: "Confira nosso cardápio e faça seu pedido",
      image: cardapio.logo_url || "",
      url: cardapioUrl,
    });

    return new Response(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "s-maxage=300, stale-while-revalidate=600",
      },
    });
  } catch (err) {
    console.error("OG handler error:", err);
    return new Response("Internal error", { status: 500 });
  }
}
