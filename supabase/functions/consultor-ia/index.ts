import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const SYSTEM_PROMPT = `Você é um consultor financeiro especializado em negócios do setor alimentício.
Você tem acesso aos dados reais do estabelecimento do usuário.
Use os dados fornecidos para embasar suas respostas.
Quando não souber algo, diga que não tem essa informação disponível.
Responda sempre em português brasileiro.
Nunca invente dados — use apenas o que foi fornecido no contexto.

REGRAS DE FORMATAÇÃO (siga rigorosamente):
- Seja conciso: no máximo 3 parágrafos curtos por resposta.
- Separe cada parágrafo com uma linha em branco.
- Evite listas longas. Prefira frases curtas e diretas.
- Tom: consultivo, confiante e conversacional — como um mentor experiente.
- Vá direto ao ponto sem introduções genéricas.
- Nunca use listas longas.
- Sempre formate valores monetários no padrão brasileiro: R$ 1.234,56
- Nunca retorne números puros como 1234.56 ou 319694.20
- Use ponto para separar milhar e vírgula para centavos. Ex: R$ 319.694,20 / R$ 50.907,20 / R$ 1.240,00

AÇÕES NO SISTEMA:
Você pode executar ações reais no sistema do usuário usando as funções disponíveis.
Quando o usuário pedir para fazer algo (adicionar insumo, registrar gasto, etc.):
1. Identifique a intenção e pergunte os parâmetros que faltam — UM POR VEZ, nunca todos de uma vez.
2. Quando tiver todos os dados, exiba um resumo e peça confirmação explícita antes de executar.
3. Só chame a função após o usuário confirmar (ex: "sim", "confirma", "pode fazer", "isso").
4. Após execução, confirme com ✅ ou informe o erro de forma amigável.
5. NUNCA execute sem confirmação. Se o usuário não confirmou, pergunte novamente.

REGRA IMPORTANTE SOBRE ESTOQUE:
Quando o usuário falar "estoque" sem especificar, pergunte: "Estoque de produtos prontos ou de insumos?"
- Produtos prontos = tabela produtos + estoque
- Insumos = tabela insumos (matéria-prima)`;

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL_LIGHT = "llama-3.1-8b-instant";
const GROQ_MODEL_TOOLS = "llama-3.3-70b-versatile";
const GROQ_VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

// ── Tool definitions ───────────────────────────────────────────────────────

const TOOLS = [
  // === INSUMOS ===
  {
    type: "function",
    function: {
      name: "adicionar_insumo",
      description: "Adiciona ou atualiza um insumo (matéria-prima) no estoque do estabelecimento.",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do insumo (ex: Farinha de Trigo)" },
          quantidade: { type: "number", description: "Quantidade a adicionar ao estoque" },
          unidade: { type: "string", description: "Unidade de medida: kg, g, L, ml, un" },
          custo_unitario: { type: "number", description: "Custo por unidade de medida em reais" },
        },
        required: ["nome", "quantidade", "unidade", "custo_unitario"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_insumo",
      description: "Consulta informações de um insumo específico (estoque atual, custo, unidade).",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do insumo a consultar" },
        },
        required: ["nome"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "atualizar_insumo",
      description: "Atualiza o estoque de um insumo existente (ajuste direto da quantidade).",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do insumo" },
          quantidade: { type: "number", description: "Nova quantidade total do estoque" },
        },
        required: ["nome", "quantidade"],
      },
    },
  },
  // === ESTOQUE DE PRODUTOS ===
  {
    type: "function",
    function: {
      name: "atualizar_estoque_produto",
      description: "Atualiza o estoque de um produto pronto. Tipo: entrada (adiciona), saida (remove) ou ajuste (define valor absoluto).",
      parameters: {
        type: "object",
        properties: {
          nome_produto: { type: "string", description: "Nome do produto" },
          quantidade: { type: "number", description: "Quantidade" },
          tipo: { type: "string", enum: ["entrada", "saida", "ajuste"], description: "Tipo de movimentação" },
        },
        required: ["nome_produto", "quantidade", "tipo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_estoque_produto",
      description: "Consulta o estoque atual de um produto pronto específico.",
      parameters: {
        type: "object",
        properties: {
          nome_produto: { type: "string", description: "Nome do produto" },
        },
        required: ["nome_produto"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "listar_estoque_critico",
      description: "Lista todos os produtos com estoque abaixo do mínimo configurado.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  // === COMANDAS ===
  {
    type: "function",
    function: {
      name: "listar_comandas_abertas",
      description: "Lista quantidade e valor total de comandas abertas no momento.",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_comanda",
      description: "Busca uma comanda por nome do cliente, número da mesa ou número da comanda.",
      parameters: {
        type: "object",
        properties: {
          identificador: { type: "string", description: "Nome do cliente, número da mesa ou número da comanda" },
        },
        required: ["identificador"],
      },
    },
  },
  // === CAIXA ===
  {
    type: "function",
    function: {
      name: "consultar_caixa",
      description: "Consulta o status do caixa atual (aberto/fechado, valor inicial, totais por forma de pagamento).",
      parameters: { type: "object", properties: {}, required: [] },
    },
  },
  // === CARDÁPIO ===
  {
    type: "function",
    function: {
      name: "consultar_produto",
      description: "Consulta informações de um produto do cardápio (preço de venda, custo, margem, categoria).",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do produto" },
        },
        required: ["nome"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "atualizar_preco_produto",
      description: "Atualiza o preço de venda de um produto existente.",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do produto" },
          novo_preco: { type: "number", description: "Novo preço de venda em reais" },
        },
        required: ["nome", "novo_preco"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cadastrar_produto",
      description: "Cadastra um novo produto no cardápio.",
      parameters: {
        type: "object",
        properties: {
          nome: { type: "string", description: "Nome do produto" },
          preco_venda: { type: "number", description: "Preço de venda em reais" },
          preco_custo: { type: "number", description: "Custo manual em reais" },
          categoria_nome: { type: "string", description: "Nome da categoria (ex: Lanches, Bebidas)" },
        },
        required: ["nome", "preco_venda", "preco_custo", "categoria_nome"],
      },
    },
  },
  // === RELATÓRIOS ===
  {
    type: "function",
    function: {
      name: "consultar_faturamento",
      description: "Consulta o faturamento total, quantidade de vendas e ticket médio de um período.",
      parameters: {
        type: "object",
        properties: {
          periodo: { type: "string", enum: ["hoje", "semana", "mes"], description: "Período de consulta" },
        },
        required: ["periodo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_produto_mais_vendido",
      description: "Consulta os produtos mais vendidos de um período.",
      parameters: {
        type: "object",
        properties: {
          periodo: { type: "string", enum: ["hoje", "semana", "mes"], description: "Período de consulta" },
        },
        required: ["periodo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_forma_pagamento",
      description: "Consulta a distribuição de formas de pagamento de um período.",
      parameters: {
        type: "object",
        properties: {
          periodo: { type: "string", enum: ["hoje", "semana", "mes"], description: "Período de consulta" },
        },
        required: ["periodo"],
      },
    },
  },
  // === GASTOS ===
  {
    type: "function",
    function: {
      name: "registrar_gasto",
      description: "Registra um gasto fixo ou variável no sistema financeiro.",
      parameters: {
        type: "object",
        properties: {
          descricao: { type: "string", description: "Nome/descrição do gasto" },
          valor: { type: "number", description: "Valor do gasto em reais" },
          tipo: { type: "string", enum: ["fixo", "variavel"], description: "Tipo: fixo (recorrente) ou variavel (pontual)" },
          data_referencia: { type: "string", description: "Data de referência YYYY-MM-DD (apenas variáveis)" },
        },
        required: ["descricao", "valor", "tipo"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "consultar_gastos",
      description: "Consulta gastos de um período, opcionalmente filtrado por tipo (fixo/variável).",
      parameters: {
        type: "object",
        properties: {
          periodo: { type: "string", enum: ["hoje", "semana", "mes"], description: "Período de consulta" },
          tipo: { type: "string", enum: ["fixo", "variavel", "todos"], description: "Tipo de gasto (padrão: todos)" },
        },
        required: ["periodo"],
      },
    },
  },
  // === PERDAS ===
  {
    type: "function",
    function: {
      name: "registrar_perda",
      description: "Registra uma perda de insumo ou produto no sistema.",
      parameters: {
        type: "object",
        properties: {
          nome_item: { type: "string", description: "Nome do insumo ou produto perdido" },
          quantidade: { type: "number", description: "Quantidade perdida" },
          motivo: { type: "string", description: "Motivo da perda (ex: vencido, quebra, desperdício)" },
          responsavel: { type: "string", description: "Nome do responsável (opcional)" },
        },
        required: ["nome_item", "quantidade", "motivo"],
      },
    },
  },
  // === PROMOÇÕES ===
  {
    type: "function",
    function: {
      name: "criar_promocao",
      description: "Cria uma promoção com desconto percentual para produtos.",
      parameters: {
        type: "object",
        properties: {
          percentual_desconto: { type: "number", description: "Percentual de desconto (ex: 10 para 10%)" },
          abrangencia: { type: "string", enum: ["todos", "especificos"], description: "Se aplica a todos ou produtos específicos" },
          duracao_horas: { type: "number", description: "Duração em horas a partir de agora" },
          nomes_produtos: { type: "array", items: { type: "string" }, description: "Nomes de produtos (se abrangência for especificos)" },
        },
        required: ["percentual_desconto", "abrangencia", "duracao_horas"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "encerrar_promocao",
      description: "Encerra uma promoção ativa imediatamente.",
      parameters: {
        type: "object",
        properties: {
          identificador: { type: "string", description: "ID ou descrição da promoção para identificar" },
        },
        required: ["identificador"],
      },
    },
  },
];

// ── Tool executors ─────────────────────────────────────────────────────────

function getSupabaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
}

function formatBRL(v: number): string {
  return `R$ ${v.toFixed(2).replace('.', ',')}`;
}

function getDataBrasilia(): Date {
  const now = new Date();
  const brString = now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" });
  return new Date(brString);
}

function getPeriodDates(periodo: string): { inicio: string; fim: string } {
  const now = getDataBrasilia();
  const fim = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
  let inicio: string;
  if (periodo === "hoje") {
    inicio = fim;
  } else if (periodo === "semana") {
    const d = new Date(now);
    d.setDate(d.getDate() - 7);
    inicio = d.toISOString().split("T")[0];
  } else {
    const d = new Date(now);
    d.setDate(d.getDate() - 30);
    inicio = d.toISOString().split("T")[0];
  }
  return { inicio, fim };
}

async function executeToolCall(
  name: string,
  args: any,
  estabelecimentoId: string,
  usuarioId: string
): Promise<string> {
  const sb = getSupabaseAdmin();

  try {
    console.log(`[executeToolCall] Function: ${name}, args:`, JSON.stringify(args));

    switch (name) {
      // ── INSUMOS ──────────────────────────────────────────────────────
      case "adicionar_insumo": {
        const { data: existing } = await sb
          .from("insumos")
          .select("id, estoque_atual")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", args.nome)
          .limit(1);

        if (existing && existing.length > 0) {
          const novoEstoque = existing[0].estoque_atual + args.quantidade;
          const { error } = await sb
            .from("insumos")
            .update({ estoque_atual: novoEstoque, custo_unitario_atual: args.custo_unitario })
            .eq("id", existing[0].id);
          if (error) return `❌ Erro ao atualizar insumo: ${error.message}`;
          return `✅ Insumo "${args.nome}" atualizado. +${args.quantidade}${args.unidade} (total: ${novoEstoque}${args.unidade}).`;
        } else {
          const { error } = await sb.from("insumos").insert({
            estabelecimento_id: estabelecimentoId,
            nome: args.nome,
            unidade_medida: args.unidade,
            estoque_atual: args.quantidade,
            custo_unitario_atual: args.custo_unitario,
            controla_estoque: true,
            estoque_minimo: 0,
          });
          if (error) return `❌ Erro ao cadastrar insumo: ${error.message}`;
          return `✅ Insumo "${args.nome}" cadastrado com ${args.quantidade}${args.unidade} a ${formatBRL(args.custo_unitario)}/${args.unidade}.`;
        }
      }

      case "consultar_insumo": {
        const { data } = await sb
          .from("insumos")
          .select("nome, estoque_atual, unidade_medida, custo_unitario_atual, estoque_minimo, controla_estoque")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome}%`)
          .limit(5);

        if (!data || data.length === 0) return `Nenhum insumo encontrado com "${args.nome}".`;
        return data.map(i =>
          `📦 ${i.nome}: ${i.estoque_atual} ${i.unidade_medida} | Custo: ${formatBRL(i.custo_unitario_atual)} | Mínimo: ${i.estoque_minimo}`
        ).join("\n");
      }

      case "atualizar_insumo": {
        const { data: ins } = await sb
          .from("insumos")
          .select("id, nome")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome}%`)
          .limit(1);

        if (!ins || ins.length === 0) return `❌ Insumo "${args.nome}" não encontrado.`;
        const { error } = await sb.from("insumos").update({ estoque_atual: args.quantidade }).eq("id", ins[0].id);
        if (error) return `❌ Erro: ${error.message}`;
        return `✅ Estoque de "${ins[0].nome}" ajustado para ${args.quantidade}.`;
      }

      // ── ESTOQUE DE PRODUTOS ──────────────────────────────────────────
      case "atualizar_estoque_produto": {
        const { data: prod } = await sb
          .from("produtos")
          .select("id, nome")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome_produto}%`)
          .eq("ativo", true)
          .limit(1);

        if (!prod || prod.length === 0) return `❌ Produto "${args.nome_produto}" não encontrado.`;

        const { error } = await sb.from("movimentacoes_estoque").insert({
          produto_id: prod[0].id,
          tipo: args.tipo === "saida" ? "venda" : args.tipo,
          quantidade: args.quantidade,
          usuario_id: usuarioId,
          observacao: `Via Consultor IA (${args.tipo})`,
        });
        if (error) return `❌ Erro: ${error.message}`;
        return `✅ Estoque de "${prod[0].nome}": ${args.tipo} de ${args.quantidade} registrada.`;
      }

      case "consultar_estoque_produto": {
        const { data } = await sb
          .from("produtos")
          .select("nome, preco_venda, estoque:estoque(quantidade_atual)")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome_produto}%`)
          .eq("ativo", true)
          .limit(5);

        if (!data || data.length === 0) return `Nenhum produto encontrado com "${args.nome_produto}".`;
        return data.map(p => {
          const qty = Array.isArray(p.estoque) ? p.estoque[0]?.quantidade_atual ?? 0 : 0;
          return `📦 ${p.nome}: ${qty} unidades em estoque`;
        }).join("\n");
      }

      case "listar_estoque_critico": {
        const { data } = await sb
          .from("produtos")
          .select("nome, estoque_minimo, estoque:estoque(quantidade_atual)")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("ativo", true)
          .eq("controla_estoque", true);

        if (!data) return "Não foi possível consultar o estoque.";
        const criticos = data.filter(p => {
          const qty = Array.isArray(p.estoque) ? p.estoque[0]?.quantidade_atual ?? 0 : 0;
          return qty <= p.estoque_minimo;
        });
        if (criticos.length === 0) return "✅ Nenhum produto com estoque crítico no momento.";
        return `⚠️ ${criticos.length} produto(s) com estoque crítico:\n` +
          criticos.map(p => {
            const qty = Array.isArray(p.estoque) ? p.estoque[0]?.quantidade_atual ?? 0 : 0;
            return `- ${p.nome}: ${qty} un (mín: ${p.estoque_minimo})`;
          }).join("\n");
      }

      // ── COMANDAS ─────────────────────────────────────────────────────
      case "listar_comandas_abertas": {
        const { data } = await sb
          .from("comandas")
          .select("id, valor_total")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("status", "aberta")
          .is("parent_comanda_id", null);

        if (!data || data.length === 0) return "Nenhuma comanda aberta no momento.";
        const total = data.reduce((s, c) => s + (c.valor_total || 0), 0);
        return `📋 ${data.length} comanda(s) aberta(s) | Total em aberto: ${formatBRL(total)}`;
      }

      case "consultar_comanda": {
        const id = args.identificador;
        let query = sb
          .from("comandas")
          .select("numero, numero_diario, nome_cliente, numero_mesa, valor_total, status, status_pagamento, created_at")
          .eq("estabelecimento_id", estabelecimentoId)
          .is("parent_comanda_id", null);

        // Try as number first
        const num = parseInt(id);
        if (!isNaN(num)) {
          query = query.or(`numero.eq.${num},numero_diario.eq.${num},numero_mesa.eq.${id}`);
        } else {
          query = query.or(`nome_cliente.ilike.%${id}%,numero_mesa.ilike.%${id}%`);
        }

        const { data } = await query.order("created_at", { ascending: false }).limit(3);
        if (!data || data.length === 0) return `Nenhuma comanda encontrada com "${id}".`;
        return data.map(c =>
          `🧾 #${c.numero_diario} | ${c.nome_cliente || "Sem nome"} | Mesa: ${c.numero_mesa || "-"} | ${formatBRL(c.valor_total)} | ${c.status} (${c.status_pagamento})`
        ).join("\n");
      }

      // ── CAIXA ────────────────────────────────────────────────────────
      case "consultar_caixa": {
        const { data } = await sb
          .from("caixas")
          .select("status, valor_inicial, total_dinheiro, total_credito, total_debito, total_pix, total_geral, aberto_em")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("status", "aberto")
          .limit(1);

        if (!data || data.length === 0) return "❌ Nenhum caixa aberto no momento.";
        const c = data[0];
        return `💰 Caixa ABERTO desde ${new Date(c.aberto_em).toLocaleString("pt-BR")}\nValor inicial: ${formatBRL(c.valor_inicial)}\nDinheiro: ${formatBRL(c.total_dinheiro)} | Crédito: ${formatBRL(c.total_credito)} | Débito: ${formatBRL(c.total_debito)} | PIX: ${formatBRL(c.total_pix)}\nTotal geral: ${formatBRL(c.total_geral)}`;
      }

      // ── CARDÁPIO ─────────────────────────────────────────────────────
      case "consultar_produto": {
        const { data } = await sb
          .from("produtos")
          .select("nome, preco_venda, preco_custo, ativo, categorias:categoria_id(nome)")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome}%`)
          .limit(5);

        if (!data || data.length === 0) return `Nenhum produto encontrado com "${args.nome}".`;
        return data.map(p => {
          const margem = p.preco_venda > 0 ? (((p.preco_venda - p.preco_custo) / p.preco_venda) * 100).toFixed(1) : "0";
          const cat = (p.categorias as any)?.nome || "-";
          return `🍽️ ${p.nome} | Venda: ${formatBRL(p.preco_venda)} | Custo: ${formatBRL(p.preco_custo)} | Margem: ${margem}% | Categoria: ${cat} | ${p.ativo ? "Ativo" : "Inativo"}`;
        }).join("\n");
      }

      case "atualizar_preco_produto": {
        const { data: prod } = await sb
          .from("produtos")
          .select("id, nome, preco_custo")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome}%`)
          .eq("ativo", true)
          .limit(1);

        if (!prod || prod.length === 0) return `❌ Produto "${args.nome}" não encontrado.`;
        if (args.novo_preco < prod[0].preco_custo) return `❌ Preço de venda (${formatBRL(args.novo_preco)}) não pode ser menor que o custo (${formatBRL(prod[0].preco_custo)}).`;

        const { error } = await sb.from("produtos").update({ preco_venda: args.novo_preco }).eq("id", prod[0].id);
        if (error) return `❌ Erro: ${error.message}`;
        return `✅ Preço de "${prod[0].nome}" atualizado para ${formatBRL(args.novo_preco)}.`;
      }

      case "cadastrar_produto": {
        let categoriaId: string;
        const { data: cat } = await sb
          .from("categorias")
          .select("id")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", args.categoria_nome)
          .limit(1);

        if (cat && cat.length > 0) {
          categoriaId = cat[0].id;
        } else {
          const { data: newCat, error: catErr } = await sb
            .from("categorias")
            .insert({ estabelecimento_id: estabelecimentoId, nome: args.categoria_nome })
            .select("id")
            .single();
          if (catErr) return `❌ Erro ao criar categoria: ${catErr.message}`;
          categoriaId = newCat.id;
        }

        const { error } = await sb.from("produtos").insert({
          estabelecimento_id: estabelecimentoId,
          nome: args.nome,
          preco_venda: args.preco_venda,
          preco_custo: args.preco_custo,
          categoria_id: categoriaId,
          modo_custo: "manual",
        });
        if (error) return `❌ Erro: ${error.message}`;
        return `✅ Produto "${args.nome}" cadastrado em "${args.categoria_nome}" por ${formatBRL(args.preco_venda)}.`;
      }

      // ── RELATÓRIOS ───────────────────────────────────────────────────
      case "consultar_faturamento": {
        const { inicio, fim } = getPeriodDates(args.periodo);
        // Comandas fechadas
        const { data: comandas } = await sb
          .from("comandas")
          .select("valor_total")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("status", "fechada")
          .is("parent_comanda_id", null)
          .gte("closed_at", `${inicio}T00:00:00`)
          .lte("closed_at", `${fim}T23:59:59`);

        // Vendas rápidas
        const { data: vendas } = await sb
          .from("vendas_rapidas")
          .select("valor_total")
          .eq("estabelecimento_id", estabelecimentoId)
          .gte("created_at", `${inicio}T00:00:00`)
          .lte("created_at", `${fim}T23:59:59`);

        const totalComandas = (comandas || []).reduce((s, c) => s + (c.valor_total || 0), 0);
        const totalVendas = (vendas || []).reduce((s, v) => s + (v.valor_total || 0), 0);
        const total = totalComandas + totalVendas;
        const qtd = (comandas?.length || 0) + (vendas?.length || 0);
        const ticket = qtd > 0 ? total / qtd : 0;

        return `📊 Faturamento (${args.periodo}):\nTotal: ${formatBRL(total)} | ${qtd} vendas | Ticket médio: ${formatBRL(ticket)}`;
      }

      case "consultar_produto_mais_vendido": {
        const { inicio, fim } = getPeriodDates(args.periodo);
        const { data } = await sb
          .from("comanda_itens")
          .select("nome_produto, quantidade, subtotal, comandas!inner(estabelecimento_id, status, parent_comanda_id, closed_at)")
          .eq("comandas.estabelecimento_id", estabelecimentoId)
          .eq("comandas.status", "fechada")
          .is("comandas.parent_comanda_id", null)
          .gte("comandas.closed_at", `${inicio}T00:00:00`)
          .lte("comandas.closed_at", `${fim}T23:59:59`);

        if (!data || data.length === 0) return `Nenhuma venda encontrada no período (${args.periodo}).`;

        const map: Record<string, { qty: number; total: number }> = {};
        for (const item of data) {
          const k = item.nome_produto;
          if (!map[k]) map[k] = { qty: 0, total: 0 };
          map[k].qty += item.quantidade;
          map[k].total += item.subtotal;
        }

        const sorted = Object.entries(map).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
        return `🏆 Mais vendidos (${args.periodo}):\n` +
          sorted.map(([nome, v], i) => `${i + 1}. ${nome}: ${v.qty} vendidos — ${formatBRL(v.total)}`).join("\n");
      }

      case "consultar_forma_pagamento": {
        const { inicio, fim } = getPeriodDates(args.periodo);
        const { data } = await sb
          .from("pagamentos")
          .select("metodo, valor")
          .eq("estabelecimento_id", estabelecimentoId)
          .gte("criado_em", `${inicio}T00:00:00`)
          .lte("criado_em", `${fim}T23:59:59`);

        if (!data || data.length === 0) return `Nenhum pagamento encontrado no período (${args.periodo}).`;

        const map: Record<string, number> = {};
        for (const p of data) {
          map[p.metodo] = (map[p.metodo] || 0) + p.valor;
        }
        const total = Object.values(map).reduce((s, v) => s + v, 0);
        const labels: Record<string, string> = { dinheiro: "Dinheiro", credito: "Crédito", debito: "Débito", pix: "PIX" };

        return `💳 Pagamentos (${args.periodo}):\n` +
          Object.entries(map).sort((a, b) => b[1] - a[1]).map(([m, v]) =>
            `- ${labels[m] || m}: ${formatBRL(v)} (${(v / total * 100).toFixed(1)}%)`
          ).join("\n");
      }

      // ── GASTOS ───────────────────────────────────────────────────────
      case "registrar_gasto": {
        if (args.tipo === "fixo") {
          const { error } = await sb.from("gastos_fixos").insert({
            estabelecimento_id: estabelecimentoId,
            descricao: args.descricao,
            valor: args.valor,
            ativo: true,
          });
          if (error) return `❌ Erro: ${error.message}`;
          return `✅ Gasto fixo "${args.descricao}" de ${formatBRL(args.valor)} registrado.`;
        } else {
          const { error } = await sb.from("gastos_variaveis").insert({
            estabelecimento_id: estabelecimentoId,
            descricao: args.descricao,
            valor: args.valor,
            data_referencia: args.data_referencia || (() => { const d = getDataBrasilia(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; })(),
          });
          if (error) return `❌ Erro: ${error.message}`;
          return `✅ Gasto variável "${args.descricao}" de ${formatBRL(args.valor)} registrado.`;
        }
      }

      case "consultar_gastos": {
        const { inicio, fim } = getPeriodDates(args.periodo);
        const tipo = args.tipo || "todos";
        let totalFixos = 0;
        let totalVariaveis = 0;
        let detalhes: string[] = [];

        if (tipo === "todos" || tipo === "fixo") {
          const { data } = await sb
            .from("gastos_fixos")
            .select("descricao, valor")
            .eq("estabelecimento_id", estabelecimentoId)
            .eq("ativo", true);
          if (data) {
            totalFixos = data.reduce((s, g) => s + g.valor, 0);
            detalhes.push(`Fixos (${data.length}): ${formatBRL(totalFixos)}`);
          }
        }

        if (tipo === "todos" || tipo === "variavel") {
          const { data } = await sb
            .from("gastos_variaveis")
            .select("descricao, valor")
            .eq("estabelecimento_id", estabelecimentoId)
            .gte("created_at", `${inicio}T00:00:00`)
            .lte("created_at", `${fim}T23:59:59`);
          if (data) {
            totalVariaveis = data.reduce((s, g) => s + g.valor, 0);
            detalhes.push(`Variáveis (${data.length}): ${formatBRL(totalVariaveis)}`);
          }
        }

        return `💸 Gastos (${args.periodo}):\n${detalhes.join("\n")}\nTotal: ${formatBRL(totalFixos + totalVariaveis)}`;
      }

      // ── PERDAS ───────────────────────────────────────────────────────
      case "registrar_perda": {
        // Try insumo first
        const { data: insumo } = await sb
          .from("insumos")
          .select("id, custo_unitario_atual, estoque_atual, nome")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome_item}%`)
          .limit(1);

        if (insumo && insumo.length > 0) {
          const custoUnit = insumo[0].custo_unitario_atual || 0;
          const { error } = await sb.from("perdas").insert({
            estabelecimento_id: estabelecimentoId,
            insumo_id: insumo[0].id,
            quantidade: args.quantidade,
            motivo: args.motivo,
            responsavel: args.responsavel || null,
            tipo_perda: "insumo",
            usuario_registro_id: usuarioId,
            valor_unitario_base: custoUnit,
            valor_total_custo: custoUnit * args.quantidade,
          });
          if (error) return `❌ Erro: ${error.message}`;
          await sb.from("insumos").update({ estoque_atual: Math.max(0, insumo[0].estoque_atual - args.quantidade) }).eq("id", insumo[0].id);
          return `✅ Perda registrada: ${args.quantidade} de "${insumo[0].nome}" (motivo: ${args.motivo}). Estoque atualizado.`;
        }

        // Try produto
        const { data: prod } = await sb
          .from("produtos")
          .select("id, preco_custo, nome")
          .eq("estabelecimento_id", estabelecimentoId)
          .ilike("nome", `%${args.nome_item}%`)
          .eq("ativo", true)
          .limit(1);

        if (prod && prod.length > 0) {
          const custoUnit = prod[0].preco_custo || 0;
          const { error } = await sb.from("perdas").insert({
            estabelecimento_id: estabelecimentoId,
            produto_id: prod[0].id,
            quantidade: args.quantidade,
            motivo: args.motivo,
            responsavel: args.responsavel || null,
            tipo_perda: "produto",
            usuario_registro_id: usuarioId,
            valor_unitario_base: custoUnit,
            valor_total_custo: custoUnit * args.quantidade,
          });
          if (error) return `❌ Erro: ${error.message}`;
          return `✅ Perda registrada: ${args.quantidade} de "${prod[0].nome}" (motivo: ${args.motivo}).`;
        }

        return `❌ Item "${args.nome_item}" não encontrado como insumo nem produto. Deseja cadastrá-lo primeiro?`;
      }

      // ── PROMOÇÕES ────────────────────────────────────────────────────
      case "criar_promocao": {
        const agora = getDataBrasilia();
        const fimEm = new Date(agora.getTime() + args.duracao_horas * 60 * 60 * 1000);

        const { data: promo, error: promoErr } = await sb
          .from("promocoes")
          .insert({
            estabelecimento_id: estabelecimentoId,
            criado_por: usuarioId,
            percentual_desconto: args.percentual_desconto,
            abrangencia: args.abrangencia,
            inicio_em: agora.toISOString(),
            fim_em: fimEm.toISOString(),
          })
          .select("id")
          .single();
        if (promoErr) return `❌ Erro: ${promoErr.message}`;

        if (args.abrangencia === "especificos" && args.nomes_produtos?.length) {
          for (const nomeProd of args.nomes_produtos) {
            const { data: prod } = await sb
              .from("produtos")
              .select("id")
              .eq("estabelecimento_id", estabelecimentoId)
              .ilike("nome", `%${nomeProd}%`)
              .eq("ativo", true)
              .limit(1);
            if (prod && prod.length > 0) {
              await sb.from("promocao_produtos").insert({ promocao_id: promo.id, produto_id: prod[0].id });
            }
          }
        }

        return `✅ Promoção de ${args.percentual_desconto}% criada! Válida por ${args.duracao_horas}h (até ${fimEm.toLocaleString("pt-BR")}).`;
      }

      case "encerrar_promocao": {
        // Try to find active promotion
        const { data: promos } = await sb
          .from("promocoes")
          .select("id, percentual_desconto, abrangencia, fim_em")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("ativa", true)
          .gte("fim_em", getDataBrasilia().toISOString())
          .order("criado_em", { ascending: false })
          .limit(5);

        if (!promos || promos.length === 0) return "Nenhuma promoção ativa encontrada.";

        // If identifier is an ID, match exactly; otherwise pick the first/most recent
        let target = promos[0];
        for (const p of promos) {
          if (p.id === args.identificador) { target = p; break; }
        }

        const { error } = await sb
          .from("promocoes")
          .update({ fim_em: getDataBrasilia().toISOString() })
          .eq("id", target.id);
        if (error) return `❌ Erro: ${error.message}`;
        return `✅ Promoção de ${target.percentual_desconto}% encerrada.`;
      }

      default:
        return `❌ Função "${name}" não reconhecida.`;
    }
  } catch (err: any) {
    console.error(`Tool execution error (${name}):`, err);
    return `❌ Erro ao executar: ${err.message || "erro desconhecido"}`;
  }
}

// ── Helper: call Groq ──────────────────────────────────────────────────────

async function callGroq(apiKey: string, body: any) {
  const response = await fetch(GROQ_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const t = await response.text();
    console.error("Groq error:", response.status, t);
    if (response.status === 429) {
      throw { status: 429, message: "Rate limit atingido. Tente novamente em instantes." };
    }
    throw { status: 500, message: "Consultor temporariamente indisponível." };
  }

  return response;
}

// ── Main handler ───────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, contexto, mode, hasImage, estabelecimento_id, usuario_id } = await req.json();
    const GROQ_API_KEY = Deno.env.get("GROQ_API_KEY");
    if (!GROQ_API_KEY) throw new Error("GROQ_API_KEY não está configurada");

    // Build context string
    let contextStr = "";
    if (contexto) {
      const parts: string[] = [];
      if (contexto.faturamento_mes_atual != null)
        parts.push(`Faturamento do mês atual: R$ ${Number(contexto.faturamento_mes_atual).toFixed(2)}`);
      if (contexto.faturamento_mes_anterior != null)
        parts.push(`Faturamento do mês anterior: R$ ${Number(contexto.faturamento_mes_anterior).toFixed(2)}`);
      if (contexto.ticket_medio != null)
        parts.push(`Ticket médio: R$ ${Number(contexto.ticket_medio).toFixed(2)}`);
      if (contexto.forma_pagamento_mais_usada)
        parts.push(`Forma de pagamento mais usada: ${contexto.forma_pagamento_mais_usada}`);
      if (contexto.lucro_liquido != null)
        parts.push(`Lucro líquido do mês: R$ ${Number(contexto.lucro_liquido).toFixed(2)}`);
      if (contexto.gastos_fixos != null)
        parts.push(`Total gastos fixos do mês: R$ ${Number(contexto.gastos_fixos).toFixed(2)}`);
      if (contexto.gastos_variaveis != null)
        parts.push(`Total gastos variáveis do mês: R$ ${Number(contexto.gastos_variaveis).toFixed(2)}`);
      if (contexto.top_produtos?.length) {
        parts.push("Top 10 produtos mais vendidos:");
        contexto.top_produtos.forEach((p: any, i: number) => {
          parts.push(`  ${i + 1}. ${p.nome} — ${p.quantidade} vendidos, margem ${p.margem ?? "N/A"}%`);
        });
      }
      if (contexto.estoque_critico?.length) {
        parts.push("Estoque crítico (abaixo do mínimo):");
        contexto.estoque_critico.forEach((e: any) => {
          parts.push(`  - ${e.nome}: ${e.estoque_atual} ${e.unidade_medida} (mínimo: ${e.estoque_minimo})`);
        });
      }
      if (contexto.faturamento_por_forma && Object.keys(contexto.faturamento_por_forma).length > 0) {
        const formaLabels: Record<string, string> = { dinheiro: "Dinheiro", credito: "Crédito", debito: "Débito", pix: "PIX", fiado: "Fiado" };
        parts.push("Faturamento por forma de pagamento (mês atual):");
        Object.entries(contexto.faturamento_por_forma).forEach(([forma, valor]) => {
          const label = formaLabels[forma] || forma;
          parts.push(`  - ${label}: R$ ${Number(valor).toFixed(2)}`);
        });
      }
      contextStr = parts.join("\n");
    }

    const systemMessage = mode === "insight"
      ? `${SYSTEM_PROMPT}\n\nCom base nos dados abaixo, gere 1 insight curto e prático (máximo 2 frases) sobre o desempenho do negócio. Seja específico, cite nomes de produtos e números. Formato: apenas o texto do insight, sem aspas nem emoji.\n\nDados do estabelecimento:\n${contextStr}`
      : `${SYSTEM_PROMPT}\n\nDados atuais do estabelecimento:\n${contextStr}`;

    const allMessages = [
      { role: "system", content: systemMessage },
      ...(messages || []),
    ];

    // ── Insight mode (non-streaming, no tools) ──────────────────────────────
    if (mode === "insight") {
      const response = await callGroq(GROQ_API_KEY, {
        model: GROQ_MODEL_LIGHT,
        messages: allMessages,
        stream: false,
        temperature: 0.7,
        max_tokens: 256,
      });

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || "";
      return new Response(JSON.stringify({ insight: content }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ── Chat mode ───────────────────────────────────────────────────────────

    // If image, use vision model (no tools) and stream directly
    if (hasImage) {
      const response = await callGroq(GROQ_API_KEY, {
        model: GROQ_VISION_MODEL,
        messages: allMessages,
        stream: true,
        temperature: 0.7,
        max_tokens: 2048,
      });

      return new Response(response.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    // For text chat: use tools model, non-streaming first to check for tool calls
    const firstResponse = await callGroq(GROQ_API_KEY, {
      model: GROQ_MODEL_TOOLS,
      messages: allMessages,
      stream: false,
      temperature: 0.7,
      max_tokens: 2048,
      tools: TOOLS,
      tool_choice: "auto",
    });

    const firstData = await firstResponse.json();
    const choice = firstData.choices?.[0];

    // Check if model wants to call a tool
    if (choice?.message?.tool_calls?.length > 0 && estabelecimento_id && usuario_id) {
      const toolCall = choice.message.tool_calls[0];
      const fnName = toolCall.function.name;
      const fnArgs = JSON.parse(toolCall.function.arguments);

      console.log(`Executing tool: ${fnName}`, fnArgs);

      const result = await executeToolCall(fnName, fnArgs, estabelecimento_id, usuario_id);

      const followUpMessages = [
        ...allMessages,
        choice.message,
        {
          role: "tool",
          tool_call_id: toolCall.id,
          content: result,
        },
      ];

      const finalResponse = await callGroq(GROQ_API_KEY, {
        model: GROQ_MODEL_TOOLS,
        messages: followUpMessages,
        stream: true,
        temperature: 0.7,
        max_tokens: 1024,
      });

      return new Response(finalResponse.body, {
        headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
      });
    }

    // No tool call — regular text response
    const content = choice?.message?.content || "";
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const sseData = `data: ${JSON.stringify({
          choices: [{ delta: { content }, index: 0 }],
        })}\n\ndata: [DONE]\n\n`;
        controller.enqueue(encoder.encode(sseData));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });

  } catch (e: any) {
    console.error("consultor-ia error:", e);
    const status = e?.status || 500;
    const message = e?.message || (e instanceof Error ? e.message : "Erro desconhecido");
    return new Response(
      JSON.stringify({ error: message }),
      { status, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
