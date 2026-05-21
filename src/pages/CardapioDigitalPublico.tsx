import { useParams, useSearchParams } from "react-router-dom";
import { getDataBrasilia, getHojeBrasilia } from "@/utils/dataBrasilia";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { Phone, MapPin, ShoppingBag, Minus, Plus, ArrowLeft, ChevronRight, ChevronDown, MapPinned, Store, Bike, CreditCard, Banknote, Smartphone, X, Clock, Star, Search, Share2, Info, MessageCircle, Trash2, SlidersHorizontal } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";

function getContrastColor(hex: string): string {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) { r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16); }
  else if (hex.length === 7) { r = parseInt(hex.slice(1, 3), 16); g = parseInt(hex.slice(3, 5), 16); b = parseInt(hex.slice(5, 7), 16); }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.5 ? "#000000" : "#ffffff";
}

function hexToHSL(hex: string) {
  let r = 0, g = 0, b = 0;
  if (hex.length === 4) { r = parseInt(hex[1] + hex[1], 16); g = parseInt(hex[2] + hex[2], 16); b = parseInt(hex[3] + hex[3], 16); }
  else if (hex.length === 7) { r = parseInt(hex.slice(1, 3), 16); g = parseInt(hex.slice(3, 5), 16); b = parseInt(hex.slice(5, 7), 16); }
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) { const d = max - min; s = l > 0.5 ? d / (2 - max - min) : d / (max + min); if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6; else if (max === g) h = ((b - r) / d + 2) / 6; else h = ((r - g) / d + 4) / 6; }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

type SelectedAdicional = { opcaoId: string; nome: string; preco: number; grupoNome?: string };
type Variacao = { id: string; produto_id: string; nome: string; preco: number; ordem: number };
type CartItem = { id: string; nome: string; preco: number; quantidade: number; foto_url?: string | null; adicionais?: SelectedAdicional[]; variacao?: string; observacao?: string };
type Step = "menu" | "resumo" | "tipo" | "pagamento";
type TipoPedido = "local" | "retirada" | "entrega";
type HorarioItem = { dia: number; aberto: boolean; hora_abre: string; hora_fecha: string };

const FORMAS_LABEL: Record<string, { label: string; icon: any }> = {
  dinheiro: { label: "Dinheiro", icon: Banknote },
  pix: { label: "PIX", icon: Smartphone },
  credito: { label: "Crédito", icon: CreditCard },
  debito: { label: "Débito", icon: CreditCard },
};

const BADGE_LABELS: Record<string, { label: string; color: string }> = {
  novidade: { label: "Novidade", color: "#3b82f6" },
  recomendado: { label: "Recomendado", color: "#f59e0b" },
  mais_pedido: { label: "Mais Pedido", color: "#ef4444" },
  promocao: { label: "Promoção", color: "#22c55e" },
};

function formatBRL(v: number) { return `R$ ${v.toFixed(2).replace(".", ",")}`; }

function getOpenStatus(horarios: HorarioItem[]): { aberto: boolean; mensagem: string } {
  if (!horarios || horarios.length === 0) return { aberto: true, mensagem: "" };
  const now = getDataBrasilia();
  const dia = now.getDay();
  const hora = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const hoje = horarios.find(h => h.dia === dia);
  if (!hoje || !hoje.aberto) {
    const proximo = horarios.find(h => h.dia > dia && h.aberto) || horarios.find(h => h.aberto);
    const msg = proximo ? `Abrimos ${["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][proximo.dia]} às ${proximo.hora_abre}` : "";
    return { aberto: false, mensagem: `Fechado${msg ? ` • ${msg}` : ""}` };
  }
  if (hora < hoje.hora_abre) return { aberto: false, mensagem: `Fechado • Abrimos às ${hoje.hora_abre}` };
  if (hora >= hoje.hora_fecha) return { aberto: false, mensagem: "Fechado • Voltamos amanhã" };
  return { aberto: true, mensagem: `Aberto até ${hoje.hora_fecha}` };
}

export default function CardapioDigitalPublico() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [catAtiva, setCatAtiva] = useState<string | null>(null);
  const [cart, setCart] = useState<Record<string, CartItem>>({});
  const [step, setStep] = useState<Step>("menu");
  const [tipoPedido, setTipoPedido] = useState<TipoPedido | null>(null);
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);
  const [endereco, setEndereco] = useState({ rua: "", numero: "", bairro: "", complemento: "", referencia: "" });
  const [promoModalShown, setPromoModalShown] = useState(false);
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [produtoModal, setProdutoModal] = useState<any>(null);
  const [adicionaisSelecionados, setAdicionaisSelecionados] = useState<Record<string, SelectedAdicional>>({});
  const [adicionaisUnicos, setAdicionaisUnicos] = useState<Record<string, string>>({});
  const [modalQuantidade, setModalQuantidade] = useState(1);
  const [variacaoSelecionada, setVariacaoSelecionada] = useState<Variacao | null>(null);
  const [observacaoModal, setObservacaoModal] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [filtroAtivo, setFiltroAtivo] = useState<string | null>(null);
  const [filtroDropdownOpen, setFiltroDropdownOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [formaPagDropdownOpen, setFormaPagDropdownOpen] = useState(false);
  const [sugestaoVariacaoProduto, setSugestaoVariacaoProduto] = useState<any>(null);
  const navRef = useRef<HTMLElement | null>(null);

  const { data: cardapio, isLoading } = useQuery({
    queryKey: ["cd-publico", slug],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital").select("*").eq("slug", slug!).eq("ativo", true).maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const { data: categorias = [] } = useQuery({
    queryKey: ["cd-pub-cats", cardapio?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_categorias").select("*").eq("cardapio_id", cardapio!.id).eq("ativo", true).order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!cardapio?.id,
  });

  const { data: todosOsProdutos = [] } = useQuery({
    queryKey: ["cd-pub-prods", cardapio?.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_produtos").select("*, cardapio_digital_categorias(fixa)").eq("cardapio_id", cardapio!.id).eq("ativo", true).order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!cardapio?.id,
  });

  // Daily items for "diario" mode
  const isDiario = cardapio?.modo_cardapio === "diario";
  const hoje = getHojeBrasilia();
  const { data: itensDiarios = [] } = useQuery({
    queryKey: ["cd-pub-itens-diarios", cardapio?.id, hoje],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_itens_diarios")
        .select("*")
        .eq("cardapio_id", cardapio!.id)
        .eq("data_referencia", hoje)
        .eq("arquivado", false)
        .order("criado_em");
      if (error) throw error;
      return data;
    },
    enabled: !!cardapio?.id && isDiario,
  });

  // Fetch ALL adicionais groups for this cardápio (with vinculacao support)
  const { data: todosGruposAdicionais = [] } = useQuery({
    queryKey: ["cd-pub-adicionais-all", cardapio?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_adicionais_grupos")
        .select("*, cardapio_digital_adicionais_opcoes(*)")
        .eq("cardapio_id", cardapio!.id)
        .order("ordem");
      if (error) throw error;
      return data;
    },
    enabled: !!cardapio?.id,
  });

  // Fetch all product variations
  const { data: todasVariacoes = [] } = useQuery({
    queryKey: ["cd-pub-variacoes", cardapio?.id],
    queryFn: async () => {
      const prodIds = todosOsProdutos.filter((p: any) => p.tem_variacoes).map((p: any) => p.id);
      if (prodIds.length === 0) return [];
      const { data, error } = await supabase
        .from("cardapio_digital_produto_variacoes")
        .select("*")
        .in("produto_id", prodIds)
        .order("ordem");
      if (error) throw error;
      return data as Variacao[];
    },
    enabled: !!cardapio?.id && todosOsProdutos.length > 0,
  });

  const getVariacoesProduto = useCallback((produtoId: string): Variacao[] => {
    return todasVariacoes.filter(v => v.produto_id === produtoId);
  }, [todasVariacoes]);

  // Filter adicionais for a specific product based on vinculacao_tipo
  const getGruposForProduto = useCallback((produto: any) => {
    if (!produto) return [];
    return todosGruposAdicionais.filter((g: any) => {
      if (g.vinculacao_tipo === "todos") return true;
      if (g.vinculacao_tipo === "categoria") {
        const ids = (g.categoria_ids && g.categoria_ids.length > 0) ? g.categoria_ids : (g.categoria_id ? [g.categoria_id] : []);
        return ids.includes(produto.categoria_id);
      }
      if (g.vinculacao_tipo === "produto") {
        const ids = (g.produto_ids && g.produto_ids.length > 0) ? g.produto_ids : (g.produto_id ? [g.produto_id] : []);
        return ids.includes(produto.id);
      }
      return false;
    });
  }, [todosGruposAdicionais]);

  const gruposDoModal = useMemo(() => getGruposForProduto(produtoModal), [produtoModal, getGruposForProduto]);
  const variacoesDoModal = useMemo(() => produtoModal ? getVariacoesProduto(produtoModal.id) : [], [produtoModal, getVariacoesProduto]);

  // Cart adicionais groups (exibicao = 'carrinho')
  const gruposCarrinho = useMemo(() => {
    return todosGruposAdicionais.filter((g: any) => g.exibicao === "carrinho" && (g.cardapio_digital_adicionais_opcoes?.length > 0));
  }, [todosGruposAdicionais]);

  const produtos = useMemo(() => {
    if (cardapio?.modo_cardapio === "diario") {
      const fixos = todosOsProdutos.filter((p: any) => (p as any).cardapio_digital_categorias?.fixa);
      const diariosMapped = itensDiarios.map((item: any) => ({
        id: item.id,
        nome: item.nome,
        descricao: item.descricao,
        preco: item.preco,
        foto_url: item.foto_url,
        categoria_id: item.categoria_id,
        ativo: true,
        ordem: 0,
        badge: null,
        destaque: false,
        preco_original: null,
        dias_semana: [],
        esgotado: false,
        _isDiario: true,
      }));
      return [...fixos, ...diariosMapped];
    }
    if (cardapio?.modo_cardapio !== "semanal") return todosOsProdutos;
    const hojeDay = getDataBrasilia().getDay();
    return todosOsProdutos.filter((p: any) => {
      const catFixa = (p as any).cardapio_digital_categorias?.fixa;
      if (catFixa) return true;
      return ((p.dias_semana as number[]) || []).includes(hojeDay);
    });
  }, [todosOsProdutos, cardapio?.modo_cardapio, itensDiarios]);

  const produtosPromo = useMemo(() => [] as any[], []);
  const produtosDestaque = useMemo(() => produtos.filter((p: any) => p.destaque), [produtos]);

  useEffect(() => {
    if (produtosDestaque.length > 0 && !promoModalShown) {
      setShowPromoModal(true);
      setPromoModalShown(true);
    }
  }, [produtosDestaque, promoModalShown]);

  // Open product modal from URL param
  const productIdFromUrl = searchParams.get("produto");
  useEffect(() => {
    if (productIdFromUrl && produtos.length > 0 && !produtoModal) {
      const found = produtos.find((p: any) => p.id === productIdFromUrl);
      if (found) {
        openProdutoModal(found);
        // Clean URL param after opening
        setSearchParams({}, { replace: true });
      }
    }
  }, [productIdFromUrl, produtos]);

  // Badge priority for sorting: mais_pedido=0, promocao=1, recomendado=2, novidade=3, none=4
  const BADGE_PRIORITY: Record<string, number> = { mais_pedido: 0, promocao: 1, recomendado: 2, novidade: 3 };
  const getBadgePriority = (p: any) => BADGE_PRIORITY[p.badge as string] ?? 4;

  // Search-filtered products
  const produtosFiltradosBusca = useMemo(() => {
    let result = produtos;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter((p: any) =>
        p.nome?.toLowerCase().includes(term) || p.descricao?.toLowerCase().includes(term)
      );
    }
    if (filtroAtivo) {
      result = result.filter((p: any) => p.badge === filtroAtivo);
    }
    // Sort by badge priority
    return [...result].sort((a: any, b: any) => getBadgePriority(a) - getBadgePriority(b));
  }, [produtos, searchTerm, filtroAtivo]);

  const produtosFiltrados = useMemo(() => {
    if (!catAtiva) return produtosFiltradosBusca;
    return produtosFiltradosBusca.filter((p: any) => p.categoria_id === catAtiva);
  }, [produtosFiltradosBusca, catAtiva]);

  const categoriasFiltradas = useMemo(() => {
    if (catAtiva) return categorias.filter((c: any) => c.id === catAtiva);
    const catsComProdutos = new Set(produtosFiltrados.map((p: any) => p.categoria_id));
    return categorias.filter((c: any) => catsComProdutos.has(c.id));
  }, [categorias, catAtiva, produtosFiltrados]);

  const cartItems = useMemo(() => Object.values(cart).filter(i => i.quantidade > 0), [cart]);
  const cartTotal = useMemo(() => cartItems.reduce((s, i) => s + i.preco * i.quantidade, 0), [cartItems]);
  const cartCount = useMemo(() => cartItems.reduce((s, i) => s + i.quantidade, 0), [cartItems]);

  // Suggestion products from configured categories
  const categoriasSugestaoIds = useMemo(() => (cardapio?.categorias_sugestao as string[]) ?? [], [cardapio]);
  const produtosSugestao = useMemo(() => {
    if (categoriasSugestaoIds.length === 0) return [];
    const cartProductBaseIds = new Set(cartItems.map(i => i.id.split("-")[0]));
    return todosOsProdutos.filter((p: any) => categoriasSugestaoIds.includes(p.categoria_id) && !cartProductBaseIds.has(p.id) && !p.esgotado);
  }, [categoriasSugestaoIds, todosOsProdutos, cartItems]);

  const horarios = (cardapio?.horario_funcionamento as HorarioItem[] | null) || [];
  const status = getOpenStatus(horarios);

  const pedidoMinimo = cardapio?.pedido_minimo_entrega ? Number(cardapio.pedido_minimo_entrega) : 0;

  const addToCart = useCallback((p: any, delta: number, adicionais?: SelectedAdicional[]) => {
    setCart(prev => {
      const key = adicionais && adicionais.length > 0 ? `${p.id}-${adicionais.map(a => a.opcaoId).sort().join(",")}` : p.id;
      const existing = prev[key];
      const adicionaisPreco = adicionais ? adicionais.reduce((s, a) => s + a.preco, 0) : 0;
      const newQty = Math.max(0, (existing?.quantidade ?? 0) + delta);
      if (newQty === 0) { const { [key]: _, ...rest } = prev; return rest; }
      return { ...prev, [key]: { id: key, nome: p.nome, preco: Number(p.preco) + adicionaisPreco, quantidade: newQty, foto_url: p.foto_url, adicionais } };
    });
  }, []);

  const addToCartSimple = useCallback((p: any, delta: number) => {
    setCart(prev => {
      const existing = prev[p.id];
      const newQty = Math.max(0, (existing?.quantidade ?? 0) + delta);
      if (newQty === 0) { const { [p.id]: _, ...rest } = prev; return rest; }
      return { ...prev, [p.id]: { id: p.id, nome: p.nome, preco: Number(p.preco), quantidade: newQty, foto_url: p.foto_url } };
    });
  }, []);

  const openProdutoModal = (p: any) => {
    setProdutoModal(p);
    setAdicionaisSelecionados({});
    setAdicionaisUnicos({});
    setModalQuantidade(1);
    setVariacaoSelecionada(null);
    setObservacaoModal("");
  };

  const shareProduct = (p: any) => {
    const url = `${window.location.origin}/cardapio-digital/${slug}?produto=${p.id}`;
    navigator.clipboard.writeText(url).then(() => {
      toast.success("Link copiado!");
    }).catch(() => {
      toast.error("Não foi possível copiar o link");
    });
  };

  const toggleAdicional = (grupo: any, opcao: any) => {
    if (grupo.tipo_selecao === "unica") {
      setAdicionaisUnicos(prev => {
        if (prev[grupo.id] === opcao.id && !grupo.obrigatorio) {
          const { [grupo.id]: _, ...rest } = prev;
          setAdicionaisSelecionados(prevAd => {
            const next = { ...prevAd };
            delete next[opcao.id];
            return next;
          });
          return rest;
        }
        return { ...prev, [grupo.id]: opcao.id };
      });
      setAdicionaisSelecionados(prev => {
        const next = { ...prev };
        const existingOpcoes = (grupo.cardapio_digital_adicionais_opcoes || []).map((o: any) => o.id);
        existingOpcoes.forEach((k: string) => delete next[k]);
        next[opcao.id] = { opcaoId: opcao.id, nome: opcao.nome, preco: Number(opcao.preco), grupoNome: grupo.nome_exibido || grupo.nome };
        return next;
      });
    } else {
      setAdicionaisSelecionados(prev => {
        if (prev[opcao.id]) { const { [opcao.id]: _, ...rest } = prev; return rest; }
        if (grupo.max_selecoes) {
          const currentCount = (grupo.cardapio_digital_adicionais_opcoes || []).filter((o: any) => prev[o.id]).length;
          if (currentCount >= grupo.max_selecoes) return prev;
        }
        return { ...prev, [opcao.id]: { opcaoId: opcao.id, nome: opcao.nome, preco: Number(opcao.preco), grupoNome: grupo.nome_exibido || grupo.nome } };
      });
    }
  };

  const obrigatoriosOk = useMemo(() => {
    if (produtoModal?.tem_variacoes && variacoesDoModal.length > 0 && !variacaoSelecionada) return false;
    return gruposDoModal.every((g: any) => {
      if (!g.obrigatorio) return true;
      const opcoes = g.cardapio_digital_adicionais_opcoes || [];
      return opcoes.some((o: any) => adicionaisSelecionados[o.id] || adicionaisUnicos[g.id] === o.id);
    });
  }, [gruposDoModal, adicionaisSelecionados, adicionaisUnicos, produtoModal, variacoesDoModal, variacaoSelecionada]);

  const modalBasePrice = useMemo(() => {
    if (produtoModal?.tem_variacoes && variacaoSelecionada) return variacaoSelecionada.preco;
    return produtoModal ? Number(produtoModal.preco) : 0;
  }, [produtoModal, variacaoSelecionada]);

  const addProdutoComAdicionais = () => {
    if (!produtoModal || !obrigatoriosOk) return;
    const ads = Object.values(adicionaisSelecionados);
    const adicionaisPreco = ads.reduce((s, a) => s + a.preco, 0);
    const basePrice = modalBasePrice;
    const cartKey = produtoModal.tem_variacoes && variacaoSelecionada
      ? `${produtoModal.id}-v${variacaoSelecionada.id}${ads.length > 0 ? `-${ads.map(a => a.opcaoId).sort().join(",")}` : ""}`
      : ads.length > 0 ? `${produtoModal.id}-${ads.map(a => a.opcaoId).sort().join(",")}` : produtoModal.id;
    setCart(prev => {
      const existing = prev[cartKey];
      const newQty = (existing?.quantidade ?? 0) + modalQuantidade;
      return {
        ...prev,
        [cartKey]: {
          id: cartKey,
          nome: produtoModal.nome,
          preco: basePrice + adicionaisPreco,
          quantidade: newQty,
          foto_url: produtoModal.foto_url,
          adicionais: ads.length > 0 ? ads : undefined,
          variacao: variacaoSelecionada?.nome,
          observacao: observacaoModal.trim() || undefined,
        },
      };
    });
    setProdutoModal(null);
  };

  const buildWhatsAppMsg = useCallback(() => {
    let msg = "Olá! Gostaria de fazer um pedido 😊\n\n🛒 *Pedido:*\n";
    cartItems.forEach(i => {
      msg += `\n• ${i.quantidade}x ${i.nome}`;
      if (i.variacao) msg += ` (${i.variacao})`;
      msg += ` — ${formatBRL(i.preco * i.quantidade)}`;
      if (i.adicionais?.length) {
        // Group adicionais by grupoNome
        const grouped: Record<string, SelectedAdicional[]> = {};
        i.adicionais.forEach(a => {
          const key = a.grupoNome || "Extras";
          if (!grouped[key]) grouped[key] = [];
          grouped[key].push(a);
        });
        Object.entries(grouped).forEach(([grupo, opcoes]) => {
          const vals = opcoes.map(a => `${a.nome}${a.preco > 0 ? ` (+${formatBRL(a.preco)})` : ""}`).join(", ");
          msg += `\n  _${grupo}: ${vals}_`;
        });
      }
      if (i.observacao) {
        msg += `\n  _Obs: ${i.observacao}_`;
      }
      msg += "\n";
    });
    msg += `\n\uD83D\uDCB0 *Total:* ${formatBRL(cartTotal)}\n`;
    if (tipoPedido === "local") msg += "\n\uD83D\uDCCD *Tipo:* Comer no local";
    else if (tipoPedido === "retirada") msg += "\n\uD83D\uDCCD *Tipo:* Retirar no balc\u00e3o";
    else if (tipoPedido === "entrega") {
      msg += "\n\uD83D\uDCCD *Tipo:* Entrega";
      msg += `\n\uD83C\uDFE0 *Endere\u00e7o:* ${endereco.rua}, ${endereco.numero} - ${endereco.bairro}`;
      if (endereco.complemento) msg += ` (${endereco.complemento})`;
      if (endereco.referencia) msg += `\nRef: ${endereco.referencia}`;
      if (formaPagamento) msg += `\n\uD83D\uDCB3 *Pagamento:* ${FORMAS_LABEL[formaPagamento]?.label || formaPagamento}`;
    }
    msg += "\n\nAguardo confirma\u00e7\u00e3o! \uD83D\uDE4F";
    return encodeURIComponent(msg);
  }, [cartItems, cartTotal, tipoPedido, endereco, formaPagamento]);

  const sendToWhatsApp = useCallback(() => {
    if (!cardapio?.whatsapp) return;
    const phone = cardapio.whatsapp.replace(/\D/g, "");
    window.open(`https://wa.me/${phone}?text=${buildWhatsAppMsg()}`, "_blank");
  }, [cardapio, buildWhatsAppMsg]);

  const selectCategory = (catId: string | null) => {
    setCatAtiva(catId);
    setSearchTerm("");
    setCatDropdownOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const canProceedFromTipo = tipoPedido === "local" || tipoPedido === "retirada" || (tipoPedido === "entrega" && endereco.rua && endereco.numero && endereco.bairro);

  // Pedido mínimo check for entrega
  const abaixoDoMinimo = tipoPedido === "entrega" && pedidoMinimo > 0 && cartTotal < pedidoMinimo;
  const faltaParaMinimo = pedidoMinimo - cartTotal;

  if (isLoading) return <div className="min-h-screen flex items-center justify-center bg-white"><div className="h-8 w-8 animate-spin rounded-full border-2 border-gray-300 border-t-gray-600" /></div>;
  if (!cardapio) return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="text-center space-y-2"><ShoppingBag className="h-12 w-12 text-gray-300 mx-auto" /><h1 className="text-xl font-bold text-gray-800">Cardápio não encontrado</h1><p className="text-sm text-gray-500">Verifique o endereço e tente novamente.</p></div>
    </div>
  );

  const cor = cardapio.cor_principal || "#84cc16";
  const isDark = cardapio.tema === "escuro";
  const hsl = hexToHSL(cor);
  const contrastColor = getContrastColor(cor);
  const gradientStyle = { background: `linear-gradient(135deg, ${cor}, hsl(${hsl.h + 20}, ${Math.min(hsl.s + 10, 100)}%, ${Math.min(hsl.l + 10, 80)}%))` };
  const corLighter = isDark ? `hsl(${hsl.h}, ${Math.min(hsl.s, 90)}%, 15%)` : `hsl(${hsl.h}, ${Math.min(hsl.s, 90)}%, 96%)`;
  const formasEntrega = (cardapio.formas_pagamento_entrega as string[]) || [];
  const bgPage = isDark ? "bg-zinc-950" : "bg-gray-50";
  const bgCard = isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-100";
  const textMain = isDark ? "text-white" : "text-gray-900";
  const textSub = isDark ? "text-zinc-400" : "text-gray-600";
  const textMuted = isDark ? "text-zinc-500" : "text-gray-500";
  const navBg = isDark ? "bg-zinc-950/95 border-zinc-800" : "bg-white/95 border-gray-200";
  const catInactive = isDark ? "text-zinc-400 hover:bg-zinc-800" : "text-gray-600 hover:bg-gray-100";
  const borderInput = isDark ? "border-zinc-700" : "border-gray-200";
  const footerBg = isDark ? "linear-gradient(to top, rgb(9,9,11) 80%, transparent)" : "linear-gradient(to top, white 80%, transparent)";
  const bottomBarBg = isDark ? "bg-zinc-950 border-zinc-800" : "bg-white border-t";
  const enderecoCardapio = cardapio.endereco as string | null;

  const adicionaisPrecoTotal = Object.values(adicionaisSelecionados).reduce((s, a) => s + a.preco, 0);

  const BadgeTag = ({ badge }: { badge: string }) => {
    const info = BADGE_LABELS[badge];
    if (!info) return null;
    return <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold text-white" style={{ backgroundColor: info.color }}>{info.label}</span>;
  };

  const produtoTemAdicionais = (p: any) => {
    return todosGruposAdicionais.some((g: any) => {
      if (g.exibicao === "carrinho") return false;
      if (g.vinculacao_tipo === "todos") return true;
      if (g.vinculacao_tipo === "categoria") return g.categoria_id === p.categoria_id;
      if (g.vinculacao_tipo === "produto") return g.produto_id === p.id;
      return false;
    });
  };


  // ============ STEP: MENU ============

  // ============ STEP: MENU ============
  if (step === "menu") {
    return (
      <div className={`min-h-screen ${bgPage} pb-28`}>
        {/* Banner + Logo overlap */}
        {cardapio.banner_url ? (
          <div className="relative">
            <div className="w-full aspect-[16/9] max-h-48 overflow-hidden">
              <img src={cardapio.banner_url} alt="Banner" className="w-full h-full object-cover" loading="lazy" />
            </div>
            {cardapio.logo_url && (
              <div className="flex justify-center" style={{ marginTop: "-2.5rem" }}>
                <img
                  src={cardapio.logo_url}
                  alt={cardapio.nome_estabelecimento}
                  className="h-28 w-28 rounded-full object-cover relative z-10"
                  style={{ border: `4px solid ${isDark ? "#000" : "#fff"}` }}
                  loading="lazy"
                />
              </div>
            )}
          </div>
        ) : null}

        {/* Header */}
        <header>
          <div className={`mx-auto max-w-3xl px-4 py-6 text-center`}>
            {cardapio.banner_url ? (
              <div>
                <h1 className={`text-2xl md:text-3xl font-bold ${textMain}`}>{cardapio.nome_estabelecimento}</h1>
              </div>
            ) : (
              <div className={`rounded-b-3xl px-4 py-8 ${isDark ? "bg-zinc-900" : "bg-white"}`}>
                {cardapio.logo_url && <img src={cardapio.logo_url} alt={cardapio.nome_estabelecimento} className="h-28 w-28 rounded-full object-cover mx-auto mb-4" style={{ border: `4px solid ${isDark ? "#000" : "#fff"}` }} loading="lazy" />}
                <h1 className={`text-2xl md:text-3xl font-bold ${textMain}`}>{cardapio.nome_estabelecimento}</h1>
              </div>
            )}
            <div className="flex items-center justify-center gap-3 mt-2">
              {horarios.length > 0 && (
                <span className={`flex items-center gap-1.5 text-xs font-medium ${status.aberto ? "text-green-500" : textMuted}`}>
                  <Clock className="h-3.5 w-3.5" />
                  {status.aberto ? `Aberto${status.mensagem ? ` • ${status.mensagem}` : ""}` : status.mensagem}
                </span>
              )}
              <button onClick={() => setShowInfoModal(true)} className={`flex items-center gap-1 text-xs font-medium ${textSub}`}>
                <Info className="h-3.5 w-3.5" /> Mais informações
              </button>
            </div>
            <div className="flex items-center justify-center mt-1.5">
              <span className={`flex items-center gap-1 text-xs font-medium ${textSub}`}>
                {cardapio.oferece_entrega ? (
                  <><Bike className="h-3.5 w-3.5" /> Entrega disponível</>
                ) : (
                  <><Store className="h-3.5 w-3.5" /> Apenas retirada</>
                )}
              </span>
            </div>
          </div>
        </header>

        {/* Destaques carousel */}
        {produtosDestaque.length > 0 && (
          <section className="mx-auto max-w-3xl px-4 py-4">
            <h2 className={`text-lg font-bold ${textMain} mb-3`}>Destaques</h2>
            <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory scrollbar-none pb-2">
              {produtosDestaque.map((p: any) => {
                const isEsgotado = !!p.esgotado;
                return (
                  <button key={p.id} onClick={() => openProdutoModal(p)} className={`snap-start shrink-0 w-44 rounded-2xl overflow-hidden shadow-sm border ${bgCard} text-left relative`}>
                    {p.foto_url && <img src={p.foto_url} alt={p.nome} className={`w-full h-28 object-cover ${isEsgotado ? "grayscale" : ""}`} loading="lazy" />}
                    {isEsgotado && <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-500 text-white">Esgotado</span>}
                    <div className="p-3">
                      {p.badge && <div className="mb-1"><BadgeTag badge={p.badge} /></div>}
                      <h3 className={`font-extrabold text-sm ${textMain} line-clamp-1 ${isEsgotado ? "line-through opacity-60" : ""}`}>{p.nome}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-bold text-sm whitespace-nowrap text-green-500">
                          {p.tem_variacoes ? (() => {
                            const vars = getVariacoesProduto(p.id);
                            const prices = vars.map((v: any) => v.preco).filter((pr: number) => pr > 0);
                            const minPrice = prices.length > 0 ? Math.min(...prices) : Number(p.preco);
                            return formatBRL(minPrice);
                          })() : formatBRL(Number(p.preco))}
                        </span>
                        {p.badge === "promocao" && p.preco_original && (
                          <span className="text-xs line-through text-gray-400 whitespace-nowrap">{formatBRL(Number(p.preco_original))}</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Sticky category dropdown nav */}
        {categorias.length > 0 && (
          <nav ref={navRef} className="sticky top-0 z-10 shadow-sm" style={{ backgroundColor: cor }}>
            <div className="mx-auto max-w-3xl px-4">
              <button
                onClick={() => setCatDropdownOpen(prev => !prev)}
                className="w-full flex items-center justify-between py-3 text-sm font-bold"
                style={{ color: contrastColor }}
              >
                <span>{catAtiva ? categorias.find((c: any) => c.id === catAtiva)?.nome || "Categorias" : "Todas as categorias"}</span>
                <ChevronDown className={`h-4 w-4 transition-transform ${catDropdownOpen ? "rotate-180" : ""}`} />
              </button>
              {catDropdownOpen && (
                <div className={`pb-3 space-y-1 border-t`} style={{ borderColor: `${contrastColor}20` }}>
                  <button
                    onClick={() => selectCategory(null)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${!catAtiva ? "font-bold" : "opacity-80 hover:opacity-100"}`}
                    style={{ color: contrastColor }}
                  >
                    Todas
                  </button>
                  {categorias.map((cat: any) => (
                    <button
                      key={cat.id}
                      onClick={() => selectCategory(cat.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors ${catAtiva === cat.id ? "font-bold" : "opacity-80 hover:opacity-100"}`}
                      style={{ color: contrastColor, backgroundColor: catAtiva === cat.id ? `${contrastColor}15` : undefined }}
                    >
                      {cat.nome}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>
        )}

        {/* Search bar + Filter */}
        <div className="mx-auto max-w-3xl px-4 pt-4">
          <div className="flex items-center gap-2">
            <div className={`relative flex-1 rounded-xl border ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-200"}`}>
              <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 ${textMuted}`} />
              <input
                type="text"
                placeholder="Buscar..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className={`w-full pl-9 pr-7 py-2 rounded-xl text-sm bg-transparent outline-none ${textMain} placeholder:${textMuted}`}
              />
              {searchTerm && (
                <button onClick={() => setSearchTerm("")} className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${textMuted}`}>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {/* Filter button */}
            <div className="relative">
              <button
                onClick={() => setFiltroDropdownOpen(!filtroDropdownOpen)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${filtroAtivo
                  ? "text-white border-transparent"
                  : isDark ? "bg-zinc-900 border-zinc-800 " + textSub : "bg-white border-gray-200 " + textSub
                }`}
                style={filtroAtivo ? { backgroundColor: cor } : undefined}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {filtroAtivo ? BADGE_LABELS[filtroAtivo]?.label : "Filtro"}
              </button>
              {filtroDropdownOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setFiltroDropdownOpen(false)} />
                  <div className={`absolute right-0 top-full mt-1 z-50 rounded-xl border shadow-lg min-w-[160px] overflow-hidden ${isDark ? "bg-zinc-900 border-zinc-800" : "bg-white border-gray-200"}`}>
                    <button
                      onClick={() => { setFiltroAtivo(null); setFiltroDropdownOpen(false); }}
                      className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${!filtroAtivo ? "font-bold" : ""} ${isDark ? "hover:bg-zinc-800 " + textMain : "hover:bg-gray-50 " + textMain}`}
                    >
                      Todos
                    </button>
                    {Object.entries(BADGE_LABELS).map(([key, { label, color }]) => {
                      const count = produtos.filter((p: any) => p.badge === key).length;
                      if (count === 0) return null;
                      return (
                        <button
                          key={key}
                          onClick={() => { setFiltroAtivo(filtroAtivo === key ? null : key); setFiltroDropdownOpen(false); }}
                          className={`w-full text-left px-4 py-2.5 text-sm flex items-center justify-between transition-colors ${filtroAtivo === key ? "font-bold" : ""} ${isDark ? "hover:bg-zinc-800 " + textMain : "hover:bg-gray-50 " + textMain}`}
                        >
                          <span className="flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: color }} />
                            {label}
                          </span>
                          <span className={`text-xs ${textMuted}`}>{count}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
          {/* Active filter chip */}
          {filtroAtivo && (
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs rounded-full px-3 py-1 text-white font-medium flex items-center gap-1.5" style={{ backgroundColor: BADGE_LABELS[filtroAtivo]?.color }}>
                {BADGE_LABELS[filtroAtivo]?.label}
                <button onClick={() => setFiltroAtivo(null)}><X className="h-3 w-3" /></button>
              </span>
            </div>
          )}
        </div>

        {/* Products by category */}
        <main className="mx-auto max-w-3xl px-4 py-6">
          {isDiario && itensDiarios.length === 0 && (
            <div className={`text-center py-6 mb-6 rounded-2xl border ${bgCard}`}>
              <Clock className={`h-8 w-8 mx-auto mb-2 ${textMuted}`} />
              <p className={`text-sm font-medium ${textSub}`}>Cardápio do dia em breve</p>
              <p className={`text-xs ${textMuted} mt-1`}>Enquanto isso, confira nossos itens fixos</p>
            </div>
          )}

          {/* Back button when category is active */}
          {catAtiva && (
            <button onClick={() => selectCategory(null)} className={`flex items-center gap-2 text-sm font-bold mb-4 ${textMain}`}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </button>
          )}

          {/* Search: no results */}
          {searchTerm.trim() && produtosFiltrados.length === 0 ? (
            <div className={`text-center py-16 ${textMuted}`}>
              <Search className="h-10 w-10 mx-auto mb-2" />
              <p>Nenhum produto encontrado para "{searchTerm}"</p>
            </div>
          ) : categoriasFiltradas.length === 0 && produtosFiltrados.length === 0 ? (
            <div className={`text-center py-16 ${textMuted}`}>
              <ShoppingBag className="h-10 w-10 mx-auto mb-2" />
              <p>Nenhum produto disponível</p>
            </div>
          ) : (
            <div className="space-y-8">
              {categoriasFiltradas.map((cat: any) => {
                const catProdutos = produtosFiltrados.filter((p: any) => p.categoria_id === cat.id);
                if (catProdutos.length === 0) return null;
                return (
                  <div key={cat.id}>
                    <h2 className={`text-lg font-bold ${textMain} mb-3`}>{cat.nome}</h2>
                    <div className="space-y-3">
                      {catProdutos.map((p: any) => {
                        const qty = cart[p.id]?.quantidade ?? 0;
                        const hasAdicionais = produtoTemAdicionais(p);
                        const hasVariacoes = !!p.tem_variacoes;
                        const isEsgotado = !!p.esgotado;
                        return (
                          <div key={p.id} onClick={() => openProdutoModal(p)} className={`flex gap-4 rounded-2xl p-4 shadow-sm border ${bgCard} relative cursor-pointer select-none`}>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                {p.badge && <BadgeTag badge={p.badge} />}
                                {isEsgotado && <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-400 text-white">Esgotado</span>}
                              </div>
                              <h3 className={`font-extrabold ${textMain} ${isEsgotado ? "line-through opacity-60" : ""}`}>{p.nome}</h3>
                              {p.descricao && <p className={`text-sm ${textSub} mt-1 line-clamp-2`}>{p.descricao}</p>}
                              <div className="mt-2 flex items-center gap-2">
                                {p.tem_variacoes ? (() => {
                                  const vars = getVariacoesProduto(p.id);
                                   const prices = vars.map(v => v.preco).filter(pr => pr > 0);
                                   const minPrice = prices.length > 0 ? Math.min(...prices) : Number(p.preco);
                                   return <span className="font-bold text-lg whitespace-nowrap text-green-500">{formatBRL(minPrice)}</span>;
                                 })() : (
                                   <span className="font-bold text-lg whitespace-nowrap text-green-500">{formatBRL(Number(p.preco))}</span>
                                )}
                                {p.badge === "promocao" && p.preco_original && (
                                  <span className="text-sm line-through text-gray-400 whitespace-nowrap">{formatBRL(Number(p.preco_original))}</span>
                                )}
                              </div>
                              {isEsgotado && (
                                <div className="mt-2">
                                  <span className="px-4 py-1.5 rounded-full text-sm font-medium opacity-50 cursor-not-allowed bg-gray-400 text-white inline-block">Esgotado</span>
                                </div>
                              )}
                            </div>
                            {p.foto_url && (
                              <div className="shrink-0">
                                <img src={p.foto_url} alt={p.nome} className={`h-24 w-24 rounded-xl object-cover ${isEsgotado ? "grayscale" : ""}`} loading="lazy" />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>

        {/* Cart bar */}
        {cartCount > 0 && (
          <div className="fixed bottom-0 left-0 right-0 z-50 p-4" style={{ background: footerBg }}>
            <button
              onClick={() => {
                if (!status.aberto && horarios.length > 0) { return; }
                setStep("resumo");
              }}
              disabled={!status.aberto && horarios.length > 0}
              className="w-full max-w-3xl mx-auto flex items-center justify-between rounded-2xl px-6 py-4 font-bold shadow-xl transition-transform hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ ...gradientStyle, color: contrastColor }}
            >
              <div className="flex items-center gap-3">
                <div className="bg-white/20 rounded-full h-8 w-8 flex items-center justify-center text-sm font-bold">{cartCount}</div>
                <span>{!status.aberto && horarios.length > 0 ? "Estamos fechados" : "Continuar"}</span>
              </div>
              <span className="whitespace-nowrap">{formatBRL(cartTotal)}</span>
            </button>
          </div>
        )}

        {/* Info Modal */}
        <Dialog open={showInfoModal} onOpenChange={setShowInfoModal}>
          <DialogContent className={`${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-gray-200 text-gray-900"} sm:rounded-2xl max-w-md max-h-[80vh] overflow-y-auto p-0`}>
            <div className="p-6 space-y-5">
              <h2 className={`text-lg font-bold ${textMain}`}>Informações</h2>

              {/* Horários */}
              {horarios.length > 0 && (
                <div className="space-y-2">
                  <h3 className={`text-sm font-bold ${textMain} flex items-center gap-2`}><Clock className="h-4 w-4" /> Horários de atendimento</h3>
                  <div className="space-y-1">
                    {["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"].map((dia, i) => {
                      const h = horarios.find((hr: HorarioItem) => hr.dia === i);
                      return (
                        <div key={i} className={`flex justify-between text-sm ${textSub}`}>
                          <span>{dia}</span>
                          <span>{h && h.aberto ? `${h.hora_abre} - ${h.hora_fecha}` : "Fechado"}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Formas de pagamento */}
              {cardapio.oferece_entrega && (cardapio.formas_pagamento_entrega as string[] || []).length > 0 && (
                <div className="space-y-2">
                  <h3 className={`text-sm font-bold ${textMain} flex items-center gap-2`}><CreditCard className="h-4 w-4" /> Formas de pagamento</h3>
                  <div className="flex flex-wrap gap-2">
                    {(cardapio.formas_pagamento_entrega as string[]).map((f: string) => {
                      const info = FORMAS_LABEL[f];
                      if (!info) return null;
                      const Icon = info.icon;
                      return (
                        <span key={f} className={`flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border ${isDark ? "border-zinc-700" : "border-gray-200"} ${textSub}`}>
                          <Icon className="h-3.5 w-3.5" /> {info.label}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Entrega */}
              {cardapio.oferece_entrega && (
                <div className={`flex items-center gap-2 text-sm ${textSub}`}>
                  <Bike className="h-4 w-4" /> Entrega disponível
                </div>
              )}

              {/* Endereço */}
              {enderecoCardapio && (
                <div className="space-y-2">
                  <h3 className={`text-sm font-bold ${textMain} flex items-center gap-2`}><MapPin className="h-4 w-4" /> Endereço</h3>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoCardapio)}`} target="_blank" rel="noreferrer" className={`text-sm ${textSub} underline`}>
                    {enderecoCardapio}
                  </a>
                </div>
              )}

              {/* WhatsApp */}
              {cardapio.whatsapp && (
                <a
                  href={`https://wa.me/${cardapio.whatsapp.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-center gap-2 w-full py-3 rounded-xl font-bold text-sm text-white bg-green-500 hover:bg-green-600 transition-colors"
                >
                  <MessageCircle className="h-5 w-5" /> Fale com a gente no WhatsApp
                </a>
              )}
            </div>
          </DialogContent>
        </Dialog>

        <Dialog open={showPromoModal} onOpenChange={setShowPromoModal}>
          <DialogContent className={`${isDark ? "bg-zinc-900 border-zinc-800 text-white" : "bg-white border-gray-200 text-gray-900"} sm:rounded-2xl max-w-md max-h-[80vh] overflow-y-auto p-0`}>
            <div className="p-6 space-y-6">
              {produtosDestaque.length > 0 && (
                <div className="space-y-4">
                  <h2 className="text-lg font-bold">Destaques</h2>
                  <div className="space-y-3">
                    {produtosDestaque.map((p: any) => (
                      <button key={p.id} onClick={() => { setShowPromoModal(false); openProdutoModal(p); }} className={`w-full flex gap-4 rounded-xl p-4 border ${bgCard} text-left select-none`}>
                        {p.foto_url && <img src={p.foto_url} alt={p.nome} className="h-16 w-16 rounded-lg object-cover shrink-0" loading="lazy" />}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-bold text-sm">{p.nome}</h3>
                          {p.descricao && <p className={`text-xs ${textSub} line-clamp-1 mt-1`}>{p.descricao}</p>}
                          <span className="font-bold text-sm mt-1 whitespace-nowrap text-green-500">
                            {p.tem_variacoes ? (() => { const vars = getVariacoesProduto(p.id); const prices = vars.map((v: any) => v.preco).filter((pr: number) => pr > 0); const min = prices.length > 0 ? Math.min(...prices) : Number(p.preco); return formatBRL(min); })() : formatBRL(Number(p.preco))}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>

        {/* Product Detail Full Screen */}
        {produtoModal && (
          <div className={`fixed inset-0 z-50 ${isDark ? "bg-zinc-950 text-white" : "bg-white text-gray-900"} overflow-y-auto`}>
            {/* Back button */}
            <button onClick={() => setProdutoModal(null)} className={`fixed top-4 left-4 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-full ${isDark ? "bg-zinc-800/90 text-white" : "bg-white/90 text-gray-900"} shadow-lg backdrop-blur-sm text-sm font-medium`}>
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>

            {produtoModal.foto_url && <img src={produtoModal.foto_url} alt={produtoModal.nome} className={`block w-full aspect-square object-cover ${produtoModal.esgotado ? "grayscale" : ""}`} style={{ margin: 0, padding: 0, border: "none", borderRadius: 0 }} loading="lazy" />}
            <div className="px-4 pt-4 pb-32 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <div>
                    {produtoModal.badge && <div className="mb-1"><BadgeTag badge={produtoModal.badge} /></div>}
                    {produtoModal.esgotado && <div className="mb-1"><span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-400 text-white">Esgotado</span></div>}
                    <h2 className={`text-xl font-bold ${textMain} ${produtoModal.esgotado ? "line-through opacity-60" : ""}`}>{produtoModal.nome}</h2>
                  </div>
                  <button onClick={() => shareProduct(produtoModal)} className={`shrink-0 h-9 w-9 rounded-full flex items-center justify-center ${isDark ? "bg-zinc-800 text-zinc-400 hover:text-white" : "bg-gray-100 text-gray-500 hover:text-gray-700"} transition-colors`} title="Compartilhar">
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
                {produtoModal.descricao && <p className={`text-sm ${textSub} mt-1`}>{produtoModal.descricao}</p>}
                <div className="mt-2 flex items-center gap-2">
                  {produtoModal.tem_variacoes ? (
                    <span className="font-bold text-xl whitespace-nowrap text-green-500">{variacaoSelecionada ? formatBRL(variacaoSelecionada.preco + adicionaisPrecoTotal) : formatBRL((() => { const prices = variacoesDoModal.map(v => v.preco).filter(pr => pr > 0); return prices.length > 0 ? Math.min(...prices) : Number(produtoModal.preco); })())}</span>
                  ) : (
                    <span className="font-bold text-xl whitespace-nowrap text-green-500">{formatBRL(Number(produtoModal.preco))}</span>
                  )}
                  {produtoModal.badge === "promocao" && produtoModal.preco_original && (
                    <span className="text-sm line-through text-gray-400 whitespace-nowrap">{formatBRL(Number(produtoModal.preco_original))}</span>
                  )}
                </div>
              </div>

              {/* Variations */}
              {produtoModal.tem_variacoes && variacoesDoModal.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold">Escolha uma opção</span>
                    <span className={`text-[10px] uppercase ${textMuted}`}>Obrigatório</span>
                  </div>
                  <div className="space-y-1.5">
                    {variacoesDoModal.map((v) => {
                      const isSelected = variacaoSelecionada?.id === v.id;
                      return (
                        <button key={v.id} onClick={() => setVariacaoSelecionada(v)} className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 border text-sm text-left transition-all ${isSelected ? "shadow-sm" : ""}`} style={isSelected ? { borderColor: cor, backgroundColor: corLighter } : { borderColor: isDark ? "#3f3f46" : "#e5e7eb" }}>
                          <span className={`flex-1 ${isSelected ? "font-medium" : ""}`}>{v.nome}</span>
                          <span className={`text-xs shrink-0 ${isSelected ? "font-bold" : textMuted}`} style={isSelected ? { color: cor } : undefined}>{formatBRL(v.preco)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Adicionais */}
              {gruposDoModal.map((g: any) => {
                const opcoes = g.cardapio_digital_adicionais_opcoes || [];
                if (opcoes.length === 0) return null;
                const currentMultiCount = g.tipo_selecao === "multipla" ? opcoes.filter((o: any) => adicionaisSelecionados[o.id]).length : 0;
                const maxReached = g.tipo_selecao === "multipla" && g.max_selecoes && currentMultiCount >= g.max_selecoes;
                return (
                  <div key={g.id} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">{g.nome_exibido || (g.tipo_acao === "remover" ? "Remover ingredientes" : "Adicionais")}</span>
                      <span className={`text-[10px] uppercase ${textMuted}`}>
                        {g.tipo_acao === "remover" ? "Desmarque para remover" : (g.tipo_selecao === "unica" ? "Escolha 1" : `Múltipla${g.max_selecoes ? ` (máx ${g.max_selecoes})` : ""}`)}{g.obrigatorio ? " • Obrigatório" : ""}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {opcoes.map((op: any) => {
                        const isSelected = g.tipo_selecao === "unica" ? adicionaisUnicos[g.id] === op.id : !!adicionaisSelecionados[op.id];
                        const isDisabled = !isSelected && maxReached;
                        return (
                          <button key={op.id} onClick={() => !isDisabled && toggleAdicional(g, op)} disabled={isDisabled} className={`w-full flex items-center gap-3 rounded-xl px-4 py-3 border text-sm text-left transition-all ${isSelected ? "shadow-sm" : ""} ${isDisabled ? "opacity-40 cursor-not-allowed" : ""}`} style={isSelected ? { borderColor: cor, backgroundColor: corLighter } : { borderColor: isDark ? "#3f3f46" : "#e5e7eb" }}>
                            {op.foto_url && <img src={op.foto_url} alt={op.nome} className="h-10 w-10 rounded-lg object-cover shrink-0" loading="lazy" />}
                            <span className={`flex-1 ${isSelected ? "font-medium" : ""} ${g.tipo_acao === "remover" && isSelected ? "line-through opacity-60" : ""}`}>{g.tipo_acao === "remover" && isSelected ? `Sem ${op.nome.toLowerCase()}` : op.nome}</span>
                            <span className={`text-xs shrink-0 ${isSelected ? "font-bold" : textMuted}`} style={isSelected ? { color: g.tipo_acao === "remover" ? undefined : cor } : undefined}>
                              {g.tipo_acao === "remover" ? (isSelected ? "Removido" : "Incluído") : (Number(op.preco) > 0 ? `+${formatBRL(Number(op.preco))}` : "Grátis")}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Observação */}
            <div className="px-5 pb-4">
              <input
                value={observacaoModal}
                onChange={e => setObservacaoModal(e.target.value)}
                placeholder="Alguma observação? Ex: sem cebola"
                maxLength={200}
                className={`w-full rounded-xl border px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 border-zinc-700 text-white placeholder:text-zinc-500" : "bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400"}`}
                style={{ "--tw-ring-color": cor } as any}
              />
            </div>

            {/* Fixed bottom bar */}
            <div className={`fixed bottom-0 left-0 right-0 p-4 ${isDark ? "bg-zinc-950/95" : "bg-white/95"} backdrop-blur-sm border-t ${isDark ? "border-zinc-800" : "border-gray-200"}`}>
              {!produtoModal.esgotado ? (
                <div className="flex items-center gap-3 max-w-md mx-auto">
                  <div className="flex items-center gap-3">
                    <button onClick={() => setModalQuantidade(q => Math.max(1, q - 1))} className="h-10 w-10 rounded-full flex items-center justify-center border-2 transition-colors" style={{ borderColor: cor, color: cor }}><Minus className="h-5 w-5" /></button>
                    <span className={`font-bold text-xl w-6 text-center ${textMain}`}>{modalQuantidade}</span>
                    <button onClick={() => setModalQuantidade(q => q + 1)} className="h-10 w-10 rounded-full flex items-center justify-center transition-colors" style={{ backgroundColor: cor, color: contrastColor }}><Plus className="h-5 w-5" /></button>
                  </div>
                  <button onClick={addProdutoComAdicionais} disabled={!obrigatoriosOk} className="flex-1 py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-transform hover:scale-[1.01] disabled:opacity-50 disabled:cursor-not-allowed" style={{ ...gradientStyle, color: contrastColor }}>
                    {obrigatoriosOk ? `Adicionar — ${formatBRL((modalBasePrice + adicionaisPrecoTotal) * modalQuantidade)}` : "Selecione as opções"}
                  </button>
                </div>
              ) : (
                <button disabled className="w-full py-3.5 rounded-xl font-bold text-sm opacity-50 cursor-not-allowed bg-gray-400 text-white max-w-md mx-auto block">
                  Produto esgotado
                </button>
              )}
            </div>
          </div>
        )}

        <footer className={`text-center py-4 text-xs ${textMuted}`}>Cardápio digital por <span className="font-bold">Vaibly</span></footer>
      </div>
    );
  }

  // ============ STEP: RESUMO ============
  if (step === "resumo") {
    return (
      <div className={`min-h-screen ${bgPage}`}>
        <header className="px-4 py-5 flex items-center gap-3" style={{ ...gradientStyle, color: contrastColor }}>
          <button onClick={() => setStep("menu")} className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="text-lg font-bold">Resumo do Pedido</h1>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6 space-y-3 pb-32">
          {cartItems.map(item => (
            <div key={item.id} className={`flex items-center gap-3 rounded-2xl p-4 shadow-sm border ${bgCard}`}>
              {item.foto_url && <img src={item.foto_url} alt={item.nome} className="h-14 w-14 rounded-lg object-cover shrink-0" loading="lazy" />}
              <div className="flex-1 min-w-0">
                <h3 className={`font-semibold text-sm ${textMain}`}>{item.nome}{item.variacao ? ` (${item.variacao})` : ""}</h3>
                {item.adicionais?.length ? (() => { const grouped: Record<string, SelectedAdicional[]> = {}; item.adicionais!.forEach(a => { const k = a.grupoNome || "Extras"; if (!grouped[k]) grouped[k] = []; grouped[k].push(a); }); return Object.entries(grouped).map(([g, ops]) => <p key={g} className={`text-[10px] ${textMuted} mt-0.5`}>{g}: {ops.map(a => `${a.nome}${a.preco > 0 ? ` (+${formatBRL(a.preco)})` : ""}`).join(", ")}</p>); })() : null}
                {item.observacao && <p className={`text-[10px] italic ${textMuted} mt-0.5`}>Obs: {item.observacao}</p>}
                <p className="text-xs font-bold mt-1 whitespace-nowrap" style={{ color: cor }}>{formatBRL(item.preco * item.quantidade)}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setCart(prev => {
                    const newQty = item.quantidade - 1;
                    if (newQty <= 0) { const { [item.id]: _, ...rest } = prev; return rest; }
                    return { ...prev, [item.id]: { ...item, quantidade: newQty } };
                  })}
                  className="h-8 w-8 rounded-full flex items-center justify-center border-2 transition-colors"
                  style={{ borderColor: cor, color: cor }}
                >
                  {item.quantidade === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                </button>
                <span className={`font-bold text-sm w-5 text-center ${textMain}`}>{item.quantidade}</span>
                <button
                  onClick={() => setCart(prev => ({ ...prev, [item.id]: { ...item, quantidade: item.quantidade + 1 } }))}
                  className="h-8 w-8 rounded-full flex items-center justify-center transition-colors"
                  style={{ backgroundColor: cor, color: contrastColor }}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
          <div className={`rounded-2xl p-4 shadow-sm border flex items-center justify-between ${bgCard}`}>
            <span className={`font-bold ${textMain}`}>Total</span>
            <span className="text-xl font-bold whitespace-nowrap" style={{ color: cor }}>{formatBRL(cartTotal)}</span>
          </div>

          {/* Cart adicionais - "Você também pode levar" */}
          {gruposCarrinho.length > 0 && (
            <div className="pt-3 space-y-4">
              {gruposCarrinho.map((g: any) => {
                const opcoes = g.cardapio_digital_adicionais_opcoes || [];
                return (
                  <div key={g.id} className="space-y-2">
                    <h3 className={`font-bold text-sm ${textMain}`}>{g.nome_exibido || g.nome}</h3>
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
                      {opcoes.map((op: any) => {
                        const cartKey = `cart-add-${op.id}`;
                        const inCart = cart[cartKey];
                        return (
                          <button
                            key={op.id}
                            onClick={() => {
                              if (inCart) {
                                setCart(prev => { const { [cartKey]: _, ...rest } = prev; return rest; });
                              } else {
                                setCart(prev => ({
                                  ...prev,
                                  [cartKey]: { id: cartKey, nome: op.nome, preco: Number(op.preco), quantidade: 1, foto_url: op.foto_url }
                                }));
                                toast.success(`${op.nome} adicionado!`);
                              }
                            }}
                            className={`shrink-0 w-32 rounded-xl border p-3 text-left transition-all hover:shadow-md ${inCart ? "" : bgCard}`}
                            style={inCart ? { borderColor: cor, backgroundColor: `${cor}10` } : {}}
                          >
                            {op.foto_url && <img src={op.foto_url} alt={op.nome} className="w-full h-20 rounded-lg object-cover mb-2" loading="lazy" />}
                            <p className={`text-xs font-semibold ${textMain} line-clamp-2`}>{op.nome}</p>
                            <p className="text-xs font-bold mt-1 whitespace-nowrap" style={{ color: cor }}>
                              {Number(op.preco) > 0 ? `+ ${formatBRL(op.preco)}` : "Grátis"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sugestões agrupadas por categoria */}
          {produtosSugestao.length > 0 && (() => {
            // Group by categoria_id
            const grouped: Record<string, any[]> = {};
            produtosSugestao.forEach((p: any) => {
              if (!grouped[p.categoria_id]) grouped[p.categoria_id] = [];
              grouped[p.categoria_id].push(p);
            });
            const sugestaoCats = categorias.filter((c: any) => grouped[c.id]);
            if (sugestaoCats.length === 0) return null;
            return (
              <div className="pt-3 space-y-4">
                <h3 className={`font-bold text-sm ${textMain}`}>Que tal adicionar?</h3>
                {sugestaoCats.map((cat: any) => (
                  <div key={cat.id} className="space-y-2">
                    <p className={`text-xs font-bold uppercase tracking-wider ${textSub}`}>{cat.nome}</p>
                    <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1" style={{ scrollbarWidth: "none" }}>
                      {grouped[cat.id].slice(0, 8).map((p: any) => {
                        const hasAdicionais = produtoTemAdicionais(p);
                        const hasVariacoes = !!p.tem_variacoes;
                        return (
                          <button
                            key={p.id}
                            onClick={() => {
                              if (hasVariacoes) {
                                setSugestaoVariacaoProduto(p);
                              } else if (hasAdicionais) {
                                openProdutoModal(p);
                                setStep("menu");
                              } else {
                                addToCartSimple(p, 1);
                                toast.success(`${p.nome} adicionado!`);
                              }
                            }}
                            className={`shrink-0 w-32 rounded-xl border p-3 text-left transition-all hover:shadow-md ${bgCard}`}
                          >
                            {p.foto_url && <img src={p.foto_url} alt={p.nome} className="w-full h-20 rounded-lg object-cover mb-2" loading="lazy" />}
                            <p className={`text-xs font-semibold ${textMain} line-clamp-2`}>{p.nome}</p>
                            <p className="text-xs font-bold mt-1 whitespace-nowrap" style={{ color: cor }}>
                              {p.tem_variacoes ? (() => { const vars = getVariacoesProduto(p.id); const prices = vars.map((v: any) => v.preco).filter((pr: number) => pr > 0); const min = prices.length > 0 ? Math.min(...prices) : Number(p.preco); return formatBRL(min); })() : formatBRL(p.preco)}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </main>

        {/* Variation picker popup for suggestion products */}
        {sugestaoVariacaoProduto && (() => {
          const vars = getVariacoesProduto(sugestaoVariacaoProduto.id);
          return (
            <div className="fixed inset-0 z-[60] flex items-end justify-center" onClick={() => setSugestaoVariacaoProduto(null)}>
              <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" />
              <div className={`relative w-full max-w-lg rounded-t-3xl p-6 pb-8 ${isDark ? "bg-zinc-900" : "bg-white"} shadow-2xl`} onClick={e => e.stopPropagation()}>
                <div className="flex items-center gap-3 mb-4">
                  {sugestaoVariacaoProduto.foto_url && <img src={sugestaoVariacaoProduto.foto_url} alt={sugestaoVariacaoProduto.nome} className="h-14 w-14 rounded-xl object-cover" />}
                  <div>
                    <h3 className={`font-bold text-lg ${textMain}`}>{sugestaoVariacaoProduto.nome}</h3>
                    <p className={`text-xs ${textSub}`}>Escolha uma opção</p>
                  </div>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {vars.map((v: any) => (
                    <button
                      key={v.id}
                      onClick={() => {
                        const cartKey = `${sugestaoVariacaoProduto.id}-v${v.id}`;
                        setCart(prev => {
                          const existing = prev[cartKey];
                          const newQty = (existing?.quantidade ?? 0) + 1;
                          return { ...prev, [cartKey]: { id: cartKey, nome: `${sugestaoVariacaoProduto.nome} (${v.nome})`, preco: Number(v.preco), quantidade: newQty, foto_url: sugestaoVariacaoProduto.foto_url } };
                        });
                        toast.success(`${sugestaoVariacaoProduto.nome} (${v.nome}) adicionado!`);
                        setSugestaoVariacaoProduto(null);
                      }}
                      className={`w-full flex items-center justify-between rounded-xl border p-4 transition-all hover:shadow-md ${bgCard}`}
                    >
                      <span className={`font-semibold text-sm ${textMain}`}>{v.nome}</span>
                      <span className="font-bold text-sm whitespace-nowrap" style={{ color: cor }}>{formatBRL(v.preco)}</span>
                    </button>
                  ))}
                </div>
                <button onClick={() => setSugestaoVariacaoProduto(null)} className={`mt-4 w-full py-3 rounded-xl border-2 font-bold text-sm ${textMain}`} style={{ borderColor: cor, color: cor }}>Cancelar</button>
              </div>
            </div>
          );
        })()}

        <div className={`fixed bottom-0 left-0 right-0 z-50 ${bottomBarBg} p-4`}>
          <div className="max-w-3xl mx-auto flex gap-3">
            <button onClick={() => setStep("menu")} className="flex-1 py-3 rounded-xl border-2 font-bold text-sm" style={{ borderColor: cor, color: cor }}>Editar pedido</button>
            <button onClick={() => { setTipoPedido(null); setFormaPagamento(null); setStep("tipo"); }} className="flex-1 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2" style={{ ...gradientStyle, color: contrastColor }}>
              Prosseguir <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============ STEP: TIPO ============
  if (step === "tipo") {
    const tipoOptions: { key: TipoPedido; label: string; icon: any; desc: string; enabled: boolean }[] = [
      { key: "local", label: "Comer no local", icon: Store, desc: "Peça e consuma aqui", enabled: true },
      { key: "retirada", label: "Retirar no balcão", icon: MapPinned, desc: "Retire quando estiver pronto", enabled: true },
      { key: "entrega", label: "Receber em casa", icon: Bike, desc: "Entrega no seu endereço", enabled: !!cardapio.oferece_entrega },
    ];

    const canFinalize = canProceedFromTipo && !abaixoDoMinimo;

    return (
      <div className={`min-h-screen ${bgPage}`}>
        <header className="px-4 py-5 flex items-center gap-3" style={{ ...gradientStyle, color: contrastColor }}>
          <button onClick={() => setStep("resumo")} className="h-9 w-9 rounded-full bg-white/20 flex items-center justify-center"><ArrowLeft className="h-5 w-5" /></button>
          <h1 className="text-lg font-bold">Como deseja receber?</h1>
        </header>
        <main className="mx-auto max-w-3xl px-4 py-6 space-y-3 pb-32">
          {tipoOptions.filter(o => o.enabled).map(opt => {
            const Icon = opt.icon;
            const selected = tipoPedido === opt.key;
            const unselectedBg = isDark ? "#27272a" : "#f3f4f6";
            const unselectedColor = isDark ? "#71717a" : "#9ca3af";
            return (
              <button key={opt.key} onClick={() => setTipoPedido(opt.key)} className={`w-full flex items-center gap-4 rounded-2xl p-5 border-2 transition-all text-left ${selected ? "shadow-md" : bgCard}`} style={selected ? { borderColor: cor, backgroundColor: corLighter } : undefined}>
                <div className="h-12 w-12 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: selected ? cor : unselectedBg, color: selected ? contrastColor : unselectedColor }}><Icon className="h-6 w-6" /></div>
                <div><span className={`font-bold ${textMain}`}>{opt.label}</span><p className={`text-xs ${textSub}`}>{opt.desc}</p></div>
              </button>
            );
          })}
          {tipoPedido === "entrega" && (
            <div className={`rounded-2xl p-5 border shadow-sm space-y-3 mt-2 ${bgCard}`}>
              <h3 className={`font-bold text-sm ${textMain}`}>Endereço de entrega</h3>
              <input placeholder="Rua *" value={endereco.rua} onChange={e => setEndereco(p => ({ ...p, rua: e.target.value }))} className={`w-full border ${borderInput} rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 text-white placeholder:text-zinc-500" : "bg-white text-gray-900 placeholder:text-gray-400"}`} style={{ "--tw-ring-color": cor } as any} />
              <div className="flex gap-3">
                <input placeholder="Número *" value={endereco.numero} onChange={e => setEndereco(p => ({ ...p, numero: e.target.value }))} className={`w-1/3 border ${borderInput} rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 text-white placeholder:text-zinc-500" : "bg-white text-gray-900 placeholder:text-gray-400"}`} style={{ "--tw-ring-color": cor } as any} />
                <input placeholder="Bairro *" value={endereco.bairro} onChange={e => setEndereco(p => ({ ...p, bairro: e.target.value }))} className={`flex-1 border ${borderInput} rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 text-white placeholder:text-zinc-500" : "bg-white text-gray-900 placeholder:text-gray-400"}`} style={{ "--tw-ring-color": cor } as any} />
              </div>
              <input placeholder="Complemento" value={endereco.complemento} onChange={e => setEndereco(p => ({ ...p, complemento: e.target.value }))} className={`w-full border ${borderInput} rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 text-white placeholder:text-zinc-500" : "bg-white text-gray-900 placeholder:text-gray-400"}`} style={{ "--tw-ring-color": cor } as any} />
              <input placeholder="Referência" value={endereco.referencia} onChange={e => setEndereco(p => ({ ...p, referencia: e.target.value }))} className={`w-full border ${borderInput} rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 ${isDark ? "bg-zinc-800 text-white placeholder:text-zinc-500" : "bg-white text-gray-900 placeholder:text-gray-400"}`} style={{ "--tw-ring-color": cor } as any} />
            </div>
          )}

          {/* Pedido mínimo warning */}
          {abaixoDoMinimo && (
            <div className={`rounded-xl p-3 text-center text-sm font-medium ${isDark ? "bg-amber-900/30 text-amber-300" : "bg-amber-50 text-amber-700"} border ${isDark ? "border-amber-800" : "border-amber-200"}`}>
              Pedido mínimo para entrega: {formatBRL(pedidoMinimo)}. Faltam {formatBRL(faltaParaMinimo)}.
            </div>
          )}
        </main>
        <div className={`fixed bottom-0 left-0 right-0 z-50 ${bottomBarBg} p-4`}>
          <div className="max-w-3xl mx-auto">
            {tipoPedido === "entrega" && formasEntrega.length > 0 ? (
              <div className="space-y-3">
                <div className="relative">
                  <button
                    onClick={() => setFormaPagDropdownOpen(p => !p)}
                    className={`w-full flex items-center justify-between rounded-xl px-4 py-3 border-2 text-sm font-bold transition-all ${bgCard}`}
                    style={{ borderColor: formaPagamento ? cor : isDark ? "#3f3f46" : "#e5e7eb", color: formaPagamento ? (isDark ? "white" : "#111") : (isDark ? "#a1a1aa" : "#6b7280") }}
                  >
                    <span className="flex items-center gap-2">
                      {formaPagamento && FORMAS_LABEL[formaPagamento] ? (
                        <>{(() => { const Icon = FORMAS_LABEL[formaPagamento].icon; return <Icon className="h-4 w-4" />; })()}{FORMAS_LABEL[formaPagamento].label}</>
                      ) : "Forma de pagamento"}
                    </span>
                    <ChevronDown className={`h-4 w-4 transition-transform ${formaPagDropdownOpen ? "rotate-180" : ""}`} />
                  </button>
                  {formaPagDropdownOpen && (
                    <div className={`absolute bottom-full left-0 right-0 mb-1 rounded-xl border shadow-lg z-10 overflow-hidden ${isDark ? "bg-zinc-900 border-zinc-700" : "bg-white border-gray-200"}`}>
                      {formasEntrega.map(f => {
                        const info = FORMAS_LABEL[f];
                        if (!info) return null;
                        const Icon = info.icon;
                        const selected = formaPagamento === f;
                        return (
                          <button key={f} onClick={() => { setFormaPagamento(f); setFormaPagDropdownOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors text-left ${selected ? "" : ""} ${isDark ? "hover:bg-zinc-800" : "hover:bg-gray-50"}`} style={selected ? { backgroundColor: corLighter, color: isDark ? "white" : "#111" } : { color: isDark ? "#d4d4d8" : "#374151" }}>
                            <Icon className="h-4 w-4" />{info.label}
                            {selected && <span className="ml-auto text-xs" style={{ color: cor }}>✓</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <button disabled={!canFinalize || !formaPagamento} onClick={sendToWhatsApp} className="w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" style={{ ...gradientStyle, color: contrastColor }}>
                  <Phone className="h-4 w-4" /> Enviar pelo WhatsApp
                </button>
              </div>
            ) : (
              <button disabled={!canFinalize} onClick={tipoPedido === "entrega" ? () => {} : sendToWhatsApp} className="w-full py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed" style={{ ...gradientStyle, color: contrastColor }}>
                <Phone className="h-4 w-4" /> Enviar pelo WhatsApp
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return null;
}
