import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft, Printer, Eye, CheckCircle, Clock, Bell,
  X, Utensils, ShoppingBag, FileText, CheckSquare, AlertTriangle
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ─── Types ────────────────────────────────────────────────────────────────────

type PedidoBalcao = {
  id: string;
  comanda_id: string;
  estabelecimento_id: string;
  criado_por: string;
  status: "novo" | "visualizado" | "impresso";
  criado_em: string;
  visualizado_em: string | null;
  impresso_em: string | null;
  comanda_numero?: number;
  comanda_nome_cliente?: string | null;
  comanda_numero_mesa?: string | null;
  comanda_observacoes?: string | null;
  comanda_adicionais?: Record<string, unknown> | null;
  criado_por_nome?: string;
  itens?: ItemPedido[];
};

type ItemPedido = {
  id: string;
  nome_produto: string;
  quantidade: number;
  modo: string;
  observacao_item: string | null;
};

type FiltroStatus = "todos" | "novo" | "visualizado" | "impresso";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function statusPriority(s: string) {
  if (s === "novo") return 0;
  if (s === "visualizado") return 1;
  return 2;
}

function ordenarPedidos(pedidos: PedidoBalcao[]) {
  return [...pedidos].sort((a, b) => {
    const p = statusPriority(a.status) - statusPriority(b.status);
    if (p !== 0) return p;
    return new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime();
  });
}

async function fetchPedidosCompletos(estabelecimentoId: string): Promise<PedidoBalcao[]> {
  const { data: pedidos, error } = await (supabase as any)
    .from("pedidos_balcao")
    .select("*")
    .eq("estabelecimento_id", estabelecimentoId)
    .order("criado_em", { ascending: false })
    .limit(200);

  if (error) throw error;
  if (!pedidos) return [];

  return await Promise.all(
    (pedidos as PedidoBalcao[]).map(async (p) => {
      const [{ data: comanda }, { data: itens }, { data: usuario }] = await Promise.all([
        supabase.from("comandas").select("numero, nome_cliente, numero_mesa, observacoes, adicionais").eq("id", p.comanda_id).single(),
        (supabase as any).from("pedidos_balcao_itens").select("id, nome_produto, quantidade, modo, observacao_item").eq("pedido_balcao_id", p.id),
        supabase.from("usuarios").select("nome").eq("id", p.criado_por).single(),
      ]);
      return {
        ...p,
        comanda_numero: (comanda as any)?.numero,
        comanda_nome_cliente: (comanda as any)?.nome_cliente,
        comanda_numero_mesa: (comanda as any)?.numero_mesa,
        comanda_observacoes: (comanda as any)?.observacoes,
        comanda_adicionais: (comanda as any)?.adicionais,
        criado_por_nome: (usuario as any)?.nome ?? "—",
        itens: (itens as ItemPedido[]) ?? [],
      };
    })
  );
}

function comandaLabel(p: PedidoBalcao) {
  if (p.comanda_nome_cliente) return p.comanda_nome_cliente;
  if (p.comanda_numero_mesa) return `Mesa ${p.comanda_numero_mesa}`;
  return `Comanda #${p.comanda_numero}`;
}

// ─── Design System ────────────────────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark", onClick }: {
  children: React.ReactNode;
  className?: string;
  variant?: "dark" | "blue" | "neonOutline";
  onClick?: () => void;
}) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    blue: "bg-blue-500/10 border border-blue-500/30 text-white",
    neonOutline: "bg-[#a3e635]/10 border border-[#a3e635] text-white shadow-[0_0_20px_rgba(163,230,53,0.1)]",
  };
  return (
    <div onClick={onClick} className={`rounded-[1.5rem] p-5 flex flex-col relative overflow-hidden transition-all ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "outline" | "ghost" | "secondary";
  size?: "default" | "sm" | "lg" | "icon";
}) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = { default: "h-12 px-6 py-2 text-sm", sm: "h-9 px-4 text-xs", lg: "h-14 px-8 text-base", icon: "h-10 w-10" };
  const variants = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
    secondary: "bg-white/10 text-white hover:bg-white/20",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

const BadgeOS = ({ children, variant = "default", className = "" }: {
  children: React.ReactNode;
  variant?: "default" | "success" | "blue";
  className?: string;
}) => {
  const variants = {
    default: "bg-white/10 text-zinc-300 border border-white/10",
    success: "bg-[#a3e635] text-zinc-950 border-none shadow-[0_0_10px_rgba(163,230,53,0.4)]",
    blue: "bg-blue-500/20 text-blue-400 border border-blue-500/30",
  };
  return (
    <span className={`px-3 py-1.5 text-[10px] uppercase tracking-widest font-bold rounded-md flex items-center justify-center gap-1.5 ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const ModalOS = ({ open, onClose, title, children, footer, headerContent }: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer: React.ReactNode;
  headerContent?: React.ReactNode;
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#141414] border border-white/10 rounded-[2rem] w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
        <div className="p-6 border-b border-white/5 flex items-center justify-between bg-black/20">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-extrabold text-white tracking-tight">{title}</h2>
            {headerContent}
          </div>
          <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full hover:bg-white/5 shrink-0">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 space-y-6 overflow-y-auto">{children}</div>
        <div className="p-6 border-t border-white/5 bg-black/20 flex flex-col sm:flex-row justify-end gap-3">
          {footer}
        </div>
      </div>
    </div>
  );
};

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function CentralBalcao() {
  const { usuario, loading } = useAuth();
  const [pedidos, setPedidos] = useState<PedidoBalcao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filtro, setFiltro] = useState<FiltroStatus>("todos");
  const [pedidoModal, setPedidoModal] = useState<PedidoBalcao | null>(null);
  const [imprimindo, setImprimindo] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);

  // ── Carregar pedidos
  const loadPedidos = useCallback(async () => {
    if (!usuario?.estabelecimento_id) return;
    try {
      const data = await fetchPedidosCompletos(usuario.estabelecimento_id);
      setPedidos(data);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao carregar pedidos do balcão");
    } finally {
      setIsLoading(false);
    }
  }, [usuario?.estabelecimento_id]);

  useEffect(() => { loadPedidos(); }, [loadPedidos]);

  // ── Realtime subscription
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    const channel = supabase
      .channel(`central-balcao-${usuario.estabelecimento_id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pedidos_balcao", filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}` },
        async (payload) => {
          const novo = payload.new as PedidoBalcao;
          await new Promise((r) => setTimeout(r, 300));
          const [{ data: comanda }, { data: itens }, { data: gu }] = await Promise.all([
            supabase.from("comandas").select("numero, nome_cliente, numero_mesa, observacoes, adicionais").eq("id", novo.comanda_id).single(),
            (supabase as any).from("pedidos_balcao_itens").select("id, nome_produto, quantidade, modo, observacao_item").eq("pedido_balcao_id", novo.id),
            supabase.from("usuarios").select("nome").eq("id", novo.criado_por).single(),
          ]);
          const pedidoEnriquecido: PedidoBalcao = {
            ...novo,
            comanda_numero: (comanda as any)?.numero,
            comanda_nome_cliente: (comanda as any)?.nome_cliente,
            comanda_numero_mesa: (comanda as any)?.numero_mesa,
            comanda_observacoes: (comanda as any)?.observacoes,
            comanda_adicionais: (comanda as any)?.adicionais,
            criado_por_nome: (gu as any)?.nome ?? "—",
            itens: (itens as ItemPedido[]) ?? [],
          };
          setPedidos((prev) => {
            if (prev.some((p) => p.id === pedidoEnriquecido.id)) return prev;
            return [pedidoEnriquecido, ...prev];
          });
          tocarSom();
          toast.info(`🔔 Novo pedido: ${comandaLabel(pedidoEnriquecido)}`);
          highlightTitle();
        }
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pedidos_balcao", filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}` },
        (payload) => {
          const updated = payload.new as PedidoBalcao;
          setPedidos((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } : p));
          setPedidoModal((prev) => prev?.id === updated.id ? { ...prev, ...updated } : prev);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, loadPedidos]);

  // ── Som de notificação
  const tocarSom = useCallback(() => {
    try {
      if (!audioRef.current) audioRef.current = new AudioContext();
      const ctx = audioRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
    } catch { /* silence */ }
  }, []);

  // ── Highlight do título da aba
  const highlightTitle = useCallback(() => {
    const original = document.title;
    let count = 0;
    const interval = setInterval(() => {
      document.title = count % 2 === 0 ? "🔔 NOVO PEDIDO!" : original;
      count++;
      if (count > 10) { clearInterval(interval); document.title = original; }
    }, 600);
    return () => clearInterval(interval);
  }, []);

  // ── Título da aba com contador
  const novosCount = pedidos.filter((p) => p.status === "novo").length;
  useEffect(() => {
    document.title = novosCount > 0 ? `(${novosCount}) Central do Balcão` : "Central do Balcão";
    return () => { document.title = "Painel"; };
  }, [novosCount]);

  // ── Abrir pedido e marcar como visualizado
  const abrirPedido = useCallback(async (pedido: PedidoBalcao) => {
    setPedidoModal(pedido);
    if (pedido.status === "novo") {
      const { error } = await (supabase as any)
        .from("pedidos_balcao")
        .update({ status: "visualizado", visualizado_em: new Date().toISOString() })
        .eq("id", pedido.id);
      if (!error) {
        const atualizado = { ...pedido, status: "visualizado" as const, visualizado_em: new Date().toISOString() };
        setPedidos((prev) => prev.map((p) => p.id === pedido.id ? atualizado : p));
        setPedidoModal((prev) => prev?.id === pedido.id ? atualizado : prev);
      }
    }
  }, []);

  // ── Impressão
  const imprimirPedido = useCallback(async (pedido: PedidoBalcao) => {
    if (!pedido.itens?.length) return;
    setImprimindo(true);
    const label = comandaLabel(pedido);
    const itensPorModo = {
      aqui: pedido.itens.filter((i) => i.modo === "aqui"),
      viagem: pedido.itens.filter((i) => i.modo === "viagem"),
    };
    const renderItens = (itens: ItemPedido[]) =>
      itens.map((i) => `
      <div class="item">
        <span class="qty">${i.quantidade}x</span>
        <span class="nome">${i.nome_produto}</span>
        ${i.observacao_item ? `<div class="obs">Obs: ${i.observacao_item}</div>` : ""}
      </div>`).join("");

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: monospace; font-size:13px; padding:8px; width:80mm; }
.header { text-align:center; border-bottom:1px dashed #000; padding-bottom:6px; margin-bottom:8px; }
.titulo { font-size:16px; font-weight:bold; }
.comanda { font-size:12px; }
.garcom { font-size:11px; color:#555; }
.secao { margin:8px 0 4px; font-weight:bold; font-size:12px; border-bottom:1px solid #ccc; padding-bottom:2px; }
.item { margin:4px 0; display:flex; gap:4px; flex-wrap:wrap; }
.qty { font-weight:bold; }
.obs { font-size:11px; color:#555; width:100%; padding-left:16px; }
.obs-geral { margin-top:8px; border-top:1px dashed #000; padding-top:6px; font-size:11px; }
.hora { font-size:10px; text-align:right; margin-top:8px; color:#555; }
</style>
</head>
<body>
<div class="header">
  <div class="titulo">BALCÃO</div>
  <div class="comanda">${label}</div>
  <div class="garcom">Garçom: ${pedido.criado_por_nome}</div>
</div>
${itensPorModo.aqui.length > 0 ? `<div class="secao">🍽 Comer Aqui</div>${renderItens(itensPorModo.aqui)}` : ""}
${itensPorModo.viagem.length > 0 ? `<div class="secao">🛍 Viagem</div>${renderItens(itensPorModo.viagem)}` : ""}
${pedido.comanda_observacoes ? `<div class="obs-geral">Obs: ${pedido.comanda_observacoes}</div>` : ""}
<div class="hora">Recebido: ${format(new Date(pedido.criado_em), "HH:mm:ss dd/MM/yyyy", { locale: ptBR })}</div>
<script>window.onload = function() { window.print(); setTimeout(function() { window.close(); }, 500); };<\/script>
</body>
</html>`;

    try {
      const printWin = window.open("", "_blank", "width=400,height=600");
      if (!printWin) { toast.error("Permita pop-ups para imprimir."); setImprimindo(false); return; }
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));
      const { error } = await (supabase as any)
        .from("pedidos_balcao")
        .update({ status: "impresso", impresso_em: new Date().toISOString() })
        .eq("id", pedido.id);
      if (!error) {
        const atualizado = { ...pedido, status: "impresso" as const, impresso_em: new Date().toISOString() };
        setPedidos((prev) => prev.map((p) => p.id === pedido.id ? atualizado : p));
        setPedidoModal(atualizado);
        toast.success("Pedido impresso com sucesso!");
      }
    } catch {
      toast.error("Erro ao imprimir. Tente novamente.");
    } finally {
      setImprimindo(false);
    }
  }, []);

  // ── Guards
  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">
      A Carregar...
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (!["admin", "balconista"].includes(usuario.tipo)) return <Navigate to="/" replace />;

  const pedidosFiltrados = ordenarPedidos(filtro === "todos" ? pedidos : pedidos.filter((p) => p.status === filtro));
  const contadores = {
    novo: pedidos.filter((p) => p.status === "novo").length,
    visualizado: pedidos.filter((p) => p.status === "visualizado").length,
    impresso: pedidos.filter((p) => p.status === "impresso").length,
  };

  const statusBadge = (status: string) => {
    if (status === "novo") return <BadgeOS variant="success" className="animate-pulse"><Bell className="h-3 w-3" /> NOVO</BadgeOS>;
    if (status === "visualizado") return <BadgeOS variant="blue"><Eye className="h-3 w-3" /> VISTO</BadgeOS>;
    return <BadgeOS variant="default"><CheckCircle className="h-3 w-3" /> FEITO</BadgeOS>;
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] flex flex-col">

      {/* ── Header ── */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-20 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-3">
            Central de Preparação
            {novosCount > 0 && (
              <span className="bg-[#a3e635] text-zinc-950 px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-widest font-extrabold flex items-center gap-1 shadow-[0_0_15px_rgba(163,230,53,0.4)] animate-bounce">
                <Bell className="h-3 w-3" /> {novosCount} Novo(s)
              </span>
            )}
          </h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Monitorização de Pedidos em Tempo Real</p>
        </div>
      </header>

      {/* ── Filtros ── */}
      <div className="bg-[#141414] border-b border-white/5 py-6 px-6 sticky top-[73px] z-10">
        <div className="max-w-4xl mx-auto flex items-center gap-3 overflow-x-auto pb-3 scrollbar-none">
          {([
            { id: "todos" as const, label: "Todas as Comandas" },
            { id: "novo" as const, label: "Novos Pedidos" },
            { id: "visualizado" as const, label: "Em Preparação" },
            { id: "impresso" as const, label: "Concluídos" },
          ]).map((f) => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                filtro === f.id
                  ? "bg-[#a3e635] text-zinc-950"
                  : "bg-black/20 text-zinc-400 hover:text-white hover:bg-white/5 border border-white/5"
              }`}
            >
              {f.label}
              {f.id !== "todos" && contadores[f.id] > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${filtro === f.id ? "bg-black/20 text-zinc-900" : "bg-white/10 text-white"}`}>
                  {contadores[f.id]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ── Lista ── */}
      <main className="flex-1 overflow-auto p-6">
        <div className="max-w-4xl mx-auto space-y-4">

          <div className="flex justify-between items-center mb-6">
            <h2 className="text-sm font-bold text-white uppercase tracking-widest">Fila de Pedidos</h2>
            <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold bg-white/5 px-3 py-1 rounded-full">
              {pedidosFiltrados.length} Resultados
            </span>
          </div>

          {isLoading && (
            <div className="py-20 flex justify-center">
              <p className="text-zinc-500 font-bold uppercase tracking-widest text-xs animate-pulse">A Sincronizar Fila...</p>
            </div>
          )}

          {!isLoading && pedidosFiltrados.length === 0 && (
            <div className="text-center py-20 bg-[#141414]/30 border border-dashed border-white/10 rounded-[2rem]">
              <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckSquare className="h-8 w-8 text-zinc-600" />
              </div>
              <p className="text-lg font-extrabold text-white">Nenhum Pedido na Fila</p>
              <p className="text-xs font-medium text-zinc-500 mt-2">A aguardar a entrada de novas comandas do salão.</p>
            </div>
          )}

          {pedidosFiltrados.map((pedido) => (
            <CardOS
              key={pedido.id}
              variant={pedido.status === "novo" ? "neonOutline" : pedido.status === "visualizado" ? "blue" : "dark"}
              className="cursor-pointer hover:border-white/20 hover:-translate-y-0.5"
              onClick={() => abrirPedido(pedido)}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                    pedido.status === "novo" ? "bg-[#a3e635] text-zinc-950 border-transparent shadow-[0_0_15px_rgba(163,230,53,0.3)]" :
                    pedido.status === "visualizado" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" :
                    "bg-white/5 text-zinc-500 border-white/5"
                  }`}>
                    {pedido.status === "novo" ? <Bell className="h-5 w-5" /> : pedido.status === "visualizado" ? <Utensils className="h-5 w-5" /> : <CheckCircle className="h-5 w-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 mb-1.5">
                      <span className="font-extrabold text-white text-lg truncate">{comandaLabel(pedido)}</span>
                      {statusBadge(pedido.status)}
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex-wrap">
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(pedido.criado_em), "HH:mm")}</span>
                      <span className="w-1 h-1 bg-zinc-700 rounded-full" />
                      <span>{pedido.criado_por_nome}</span>
                      {pedido.itens && pedido.itens.length > 0 && (
                        <>
                          <span className="w-1 h-1 bg-zinc-700 rounded-full" />
                          <span className="text-white">{pedido.itens.length} Items</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center justify-end pl-16 sm:pl-0 text-zinc-500">
                  <Eye className="h-5 w-5 hover:text-white transition-colors" />
                </div>
              </div>
            </CardOS>
          ))}
        </div>
      </main>

      {/* ── Modal ── */}
      <ModalOS
        open={!!pedidoModal}
        onClose={() => setPedidoModal(null)}
        title={pedidoModal ? comandaLabel(pedidoModal) : ""}
        headerContent={pedidoModal ? statusBadge(pedidoModal.status) : null}
        footer={
          pedidoModal && (
            <ButtonOS
              className="w-full sm:w-auto gap-2"
              variant={pedidoModal.status === "impresso" ? "secondary" : "default"}
              onClick={() => imprimirPedido(pedidoModal)}
              disabled={imprimindo}
            >
              <Printer className="h-5 w-5" />
              {imprimindo ? "A Conectar Impressora..." : pedidoModal.status === "impresso" ? "Reimprimir Comprovativo" : "Imprimir Pedido de Preparação"}
            </ButtonOS>
          )
        }
      >
        {pedidoModal && (
          <div className="space-y-6">

            {/* Meta Info */}
            <div className="flex items-center justify-between p-4 bg-white/5 rounded-2xl border border-white/5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Hora de Chegada</p>
                <p className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#a3e635]" />
                  {format(new Date(pedidoModal.criado_em), "HH:mm:ss")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-1">Responsável</p>
                <p className="text-sm font-bold text-white">{pedidoModal.criado_por_nome}</p>
              </div>
            </div>

            {/* Itens agrupados */}
            <div className="space-y-6">
              {(["aqui", "viagem"] as const).map((modo) => {
                const itensModo = pedidoModal.itens?.filter((i) => i.modo === modo) ?? [];
                if (!itensModo.length) return null;
                return (
                  <div key={modo}>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#a3e635] mb-3 flex items-center gap-2">
                      {modo === "aqui" ? <Utensils className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                      {modo === "aqui" ? "Consumo no Local" : "Embalar para Viagem"}
                    </p>
                    <div className="space-y-2">
                      {itensModo.map((item) => (
                        <div key={item.id} className="flex items-start gap-4 p-4 rounded-2xl bg-[#141414] border border-white/5">
                          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                            <span className="font-extrabold text-white">{item.quantidade}x</span>
                          </div>
                          <div className="flex-1 min-w-0 pt-1">
                            <p className="font-bold text-white text-base leading-tight">{item.nome_produto}</p>
                            {item.observacao_item && (
                              <div className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded-lg inline-block">
                                <p className="text-xs font-bold text-red-400">⚠️ {item.observacao_item}</p>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Observações gerais */}
            {pedidoModal.comanda_observacoes && (
              <div className="border border-amber-500/20 bg-amber-500/5 rounded-2xl p-4">
                <p className="text-[10px] font-bold text-amber-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" /> Nota Global da Comanda
                </p>
                <p className="text-sm font-medium text-amber-100/90">{pedidoModal.comanda_observacoes}</p>
              </div>
            )}

            {/* Adicionais */}
            {pedidoModal.comanda_adicionais && Object.keys(pedidoModal.comanda_adicionais).length > 0 && (
              <div className="border border-white/10 bg-black/20 rounded-2xl p-4">
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Extras Solicitados
                </p>
                <div className="space-y-2">
                  {Object.entries(pedidoModal.comanda_adicionais).map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center text-sm border-b border-white/5 pb-2 last:border-0 last:pb-0">
                      <span className="font-medium text-zinc-400">{k}</span>
                      <span className="font-bold text-white text-right max-w-[60%]">
                        {Array.isArray(v) ? v.join(", ") : String(v)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        )}
      </ModalOS>
    </div>
  );
}
