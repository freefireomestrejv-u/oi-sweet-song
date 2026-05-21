const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();

    if (!url || typeof url !== 'string') {
      return new Response(
        JSON.stringify({ success: false, error: 'URL é obrigatória' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const trimmed = url.trim();
    if (!trimmed.includes('ifood.com.br')) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL precisa ser do iFood (ifood.com.br)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const apiKey = Deno.env.get('FIRECRAWL_API_KEY');
    if (!apiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl não configurado. Conecte o serviço nas configurações.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let formattedUrl = trimmed;
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    console.log('Scraping iFood URL:', formattedUrl);

    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: formattedUrl,
        formats: ['markdown'],
        onlyMainContent: true,
        waitFor: 8000,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Firecrawl error:', data);
      return new Response(
        JSON.stringify({ success: false, error: data.error || `Erro ao acessar página (${response.status})` }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const markdown = data.data?.markdown || data.markdown || '';
    console.log(`Got markdown length: ${markdown.length}`);

    // Log first 2000 chars for debugging image patterns
    console.log('Markdown sample (first 2000 chars):', markdown.substring(0, 2000));

    // Log all image URLs found in the markdown
    const allImages = [...markdown.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)];
    console.log(`Total image markdown patterns found: ${allImages.length}`);
    if (allImages.length > 0) {
      console.log('First 3 image URLs:', allImages.slice(0, 3).map((m: RegExpMatchArray) => m[2]));
    }

    // Also look for raw image URLs (common iFood CDN patterns)
    const cdnUrls = [...markdown.matchAll(/(https?:\/\/[^\s)]+(?:static-images|images\.ifood|cloudfront)[^\s)]*)/g)];
    console.log(`CDN image URLs found: ${cdnUrls.length}`);
    if (cdnUrls.length > 0) {
      console.log('First 3 CDN URLs:', cdnUrls.slice(0, 3).map((m: RegExpMatchArray) => m[0]));
    }

    const produtos = extractProdutos(markdown);

    const withPhotos = produtos.filter(p => p.foto_url).length;
    console.log(`Extracted ${produtos.length} products, ${withPhotos} with photos`);

    return new Response(
      JSON.stringify({ success: true, produtos, raw_length: markdown.length }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error scraping iFood:', error);
    const msg = error instanceof Error ? error.message : 'Erro desconhecido';
    return new Response(
      JSON.stringify({ success: false, error: msg }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

interface ProdutoExtraido {
  nome: string;
  descricao: string;
  preco: number;
  categoria: string;
  foto_url: string | null;
}

function extractProdutos(markdown: string): ProdutoExtraido[] {
  const produtos: ProdutoExtraido[] = [];
  const seen = new Set<string>();

  // Build a map of ALL image URLs found in the entire markdown, indexed by position
  const allImageMatches: { url: string; pos: number }[] = [];
  const imgRegex = /!\[([^\]]*)\]\((https?:\/\/[^)]+)\)/g;
  let imgMatch;
  while ((imgMatch = imgRegex.exec(markdown)) !== null) {
    allImageMatches.push({ url: imgMatch[2], pos: imgMatch.index });
  }

  // Also find raw CDN URLs not in markdown image syntax
  const cdnRegex = /(?<!\()(https?:\/\/[^\s)"\]]+(?:static-images|images\.ifood|cloudfront|akamaized)[^\s)"\]]*\.(?:jpg|jpeg|png|webp)(?:\?[^\s)"\]]*)?)/gi;
  let cdnMatch;
  while ((cdnMatch = cdnRegex.exec(markdown)) !== null) {
    // Only add if not already captured as markdown image
    const url = cdnMatch[0];
    if (!allImageMatches.some(m => m.url === url)) {
      allImageMatches.push({ url, pos: cdnMatch.index });
    }
  }

  allImageMatches.sort((a, b) => a.pos - b.pos);
  console.log(`Total image URLs indexed: ${allImageMatches.length}`);

  // Find categories (## headings)
  const lines = markdown.split('\n');
  const categoryPositions: { name: string; pos: number }[] = [];
  let charPos = 0;
  for (const line of lines) {
    if (line.startsWith('## ') && !line.startsWith('### ')) {
      const cat = line.replace(/^#+\s*/, '').trim();
      if (cat && cat.length < 80 && !cat.toLowerCase().includes('avali') && !cat.toLowerCase().includes('info')) {
        categoryPositions.push({ name: cat, pos: charPos });
      }
    }
    charPos += line.length + 1;
  }

  function getCategoryAtPos(pos: number): string {
    let cat = 'Importado iFood';
    for (const cp of categoryPositions) {
      if (cp.pos <= pos) cat = cp.name;
      else break;
    }
    return cat;
  }

  // Find the closest image to a position within a range
  function findNearestImage(pos: number, rangeChars: number = 500): string | null {
    let best: { url: string; dist: number } | null = null;
    for (const img of allImageMatches) {
      const dist = Math.abs(img.pos - pos);
      if (dist <= rangeChars) {
        // Prefer images that come BEFORE the product name (typical in iFood layout)
        const adjustedDist = img.pos <= pos ? dist : dist * 1.5;
        if (!best || adjustedDist < best.dist) {
          best = { url: img.url, dist: adjustedDist };
        }
      }
    }
    return best?.url || null;
  }

  // ── Strategy 1: iFood list-item format ──
  const listItemPattern = /- \[\*\*(.+?)\*\*\s*([\s\S]*?)R\$\s*(\d{1,6}[.,]\d{2})([\s\S]*?)\]\(/g;
  let match;

  while ((match = listItemPattern.exec(markdown)) !== null) {
    const nome = match[1].trim();
    const rawDesc = match[2].trim().replace(/\\\n/g, ' ').replace(/\n/g, ' ').trim();
    const precoStr = match[3].replace('.', '').replace(',', '.');
    const preco = parseFloat(precoStr);
    const afterPrice = match[4] || '';
    const fullBlock = match[0];

    // Try multiple strategies to find the image
    let foto_url: string | null = null;
    
    // 1. Image in afterPrice section
    const imgAfter = afterPrice.match(/!\[.*?\]\((https?:\/\/[^)]+)\)/);
    if (imgAfter) foto_url = imgAfter[1];

    // 2. Image anywhere in the full match block
    if (!foto_url) {
      const imgFull = fullBlock.match(/!\[.*?\]\((https?:\/\/[^)]+)\)/);
      if (imgFull) foto_url = imgFull[1];
    }

    // 3. Raw CDN URL in the block
    if (!foto_url) {
      const cdnInBlock = fullBlock.match(/(https?:\/\/[^\s)"\]]+(?:static-images|images\.ifood|cloudfront|akamaized)[^\s)"\]]*)/i);
      if (cdnInBlock) foto_url = cdnInBlock[1];
    }

    // 4. Nearest image by position proximity
    if (!foto_url) {
      foto_url = findNearestImage(match.index, 300);
    }

    // Clean description
    const descricao = rawDesc
      .replace(/!\[.*?\]\(.*?\)/g, '')
      .replace(/\\/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 300);

    const key = nome.toLowerCase();
    if (preco > 0 && preco < 10000 && !seen.has(key) && nome.length >= 2) {
      seen.add(key);
      const categoria = getCategoryAtPos(match.index);
      produtos.push({ nome, descricao, preco, categoria, foto_url });
    }
  }

  if (produtos.length > 0) {
    console.log(`Strategy 1 (list items) found ${produtos.length} products`);
    return produtos;
  }

  // ── Strategy 2: Heading-based format (### Name + R$ price) ──
  let currentCategory = 'Importado iFood';
  let currentName = '';
  let currentDesc = '';
  let currentNamePos = 0;

  charPos = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const linePos = charPos;
    charPos += lines[i].length + 1;

    if (line.startsWith('## ') && !line.startsWith('### ')) {
      const cat = line.replace(/^#+\s*/, '').trim();
      if (cat && cat.length < 80 && !cat.toLowerCase().includes('avali') && !cat.toLowerCase().includes('info')) {
        currentCategory = cat;
      }
      continue;
    }

    if (line.startsWith('### ') || (line.startsWith('**') && line.endsWith('**') && line.length > 4 && line.length < 120)) {
      currentName = line.replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
      currentDesc = '';
      currentNamePos = linePos;
      continue;
    }

    const priceMatch = line.match(/R\$\s*(\d{1,6}[.,]\d{2})/);
    if (priceMatch && currentName) {
      const precoStr = priceMatch[1].replace('.', '').replace(',', '.');
      const preco = parseFloat(precoStr);
      if (preco > 0 && preco < 10000) {
        const key = currentName.toLowerCase().trim();
        if (!seen.has(key)) {
          seen.add(key);
          // Find image near this product
          const foto_url = findNearestImage(currentNamePos, 500);
          produtos.push({
            nome: currentName,
            descricao: currentDesc,
            preco,
            categoria: currentCategory,
            foto_url,
          });
        }
      }
      currentName = '';
      currentDesc = '';
      continue;
    }

    if (currentName && line && !line.startsWith('#') && !line.startsWith('*') && line.length > 3 && line.length < 300) {
      if (!currentDesc && !line.match(/^!\[/)) {
        currentDesc = line;
      }
    }
  }

  console.log(`Strategy 2 (headings) found ${produtos.length} products`);
  return produtos;
}