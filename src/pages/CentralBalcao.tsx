import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { toast } from "sonner";
import {
  ArrowLeft, Printer, Eye, CheckCircle, Clock, Bell,
  X, Utensils, ShoppingBag, FileText, CheckSquare, AlertTriangle, XCircle
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CardOS, ButtonOS, BadgeOS, ModalOS } from "@/utils/themeDesignSystem";

// ─── Types ────────────────────────────────────────────────────────────────────

type PedidoBalcao = {
  id: string;
  comanda_id: string;
  estabelecimento_id: string;
  criado_por: string;
  status: "novo" | "visualizado" | "impresso" | "dispensado";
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

type FiltroStatus = "todos" | "novo" | "visualizado" | "impresso" | "dispensado";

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
  if (!pedidos || pedidos.length === 0) return [];

  const pedidosList = pedidos as PedidoBalcao[];

  const comandaIds = [...new Set(pedidosList.map((p) => p.comanda_id))];
  const usuarioIds = [...new Set(pedidosList.map((p) => p.criado_por))];
  const pedidoIds = pedidosList.map((p) => p.id);

  const [{ data: comandas }, { data: allItens }, { data: usuarios }] = await Promise.all([
    supabase.from("comandas").select("id, numero, nome_cliente, numero_mesa, observacoes, adicionais").in("id", comandaIds),
    (supabase as any).from("pedidos_balcao_itens").select("id, pedido_balcao_id, nome_produto, quantidade, modo, observacao_item").in("pedido_balcao_id", pedidoIds),
    supabase.from("usuarios").select("id, nome").in("id", usuarioIds),
  ]);

  const comandaMap = new Map((comandas as any[] ?? []).map((c: any) => [c.id, c]));
  const usuarioMap = new Map((usuarios as any[] ?? []).map((u: any) => [u.id, u.nome]));
  const itensMap = new Map<string, ItemPedido[]>();
  for (const item of (allItens as any[] ?? [])) {
    const list = itensMap.get(item.pedido_balcao_id) ?? [];
    list.push(item);
    itensMap.set(item.pedido_balcao_id, list);
  }

  return pedidosList.map((p) => {
    const comanda = comandaMap.get(p.comanda_id) as any;
    return {
      ...p,
      comanda_numero: comanda?.numero,
      comanda_nome_cliente: comanda?.nome_cliente,
      comanda_numero_mesa: comanda?.numero_mesa,
      comanda_observacoes: comanda?.observacoes,
      comanda_adicionais: comanda?.adicionais,
      criado_por_nome: usuarioMap.get(p.criado_por) ?? "—",
      itens: itensMap.get(p.id) ?? [],
    };
  });
}

function comandaLabel(p: PedidoBalcao) {
  if (p.comanda_nome_cliente) return p.comanda_nome_cliente;
  if (p.comanda_numero_mesa) return `Mesa ${p.comanda_numero_mesa}`;
  return `Comanda #${p.comanda_numero}`;
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function CentralBalcao() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const [pedidos, setPedidos] = useState<PedidoBalcao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filtro, setFiltro] = useState<FiltroStatus>("novo");
  const [pedidoModal, setPedidoModal] = useState<PedidoBalcao | null>(null);
  const [imprimindo, setImprimindo] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);

  // ── Carregar pedidos
  const loadPedidos = useCallback(async () => {
    if (!estabelecimentoAtivoId) return;
    try {
      const data = await fetchPedidosCompletos(estabelecimentoAtivoId);
      setPedidos(data);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao carregar pedidos do balcão");
    } finally {
      setIsLoading(false);
    }
  }, [estabelecimentoAtivoId]);

  useEffect(() => { loadPedidos(); }, [loadPedidos]);

  // ── Realtime subscription
  useEffect(() => {
    if (!estabelecimentoAtivoId) return;
    const channel = supabase
      .channel(`central-balcao-${estabelecimentoAtivoId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "pedidos_balcao", filter: `estabelecimento_id=eq.${estabelecimentoAtivoId}` },
        async (payload) => {
          const novo = payload.new as PedidoBalcao;
          await new Promise((r) => setTimeout(r, 150));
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
          toast.info(`Novo pedido: ${comandaLabel(pedidoEnriquecido)}`);
          highlightTitle();
        }
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "pedidos_balcao", filter: `estabelecimento_id=eq.${estabelecimentoAtivoId}` },
        (payload) => {
          const updated = payload.new as PedidoBalcao;
          setPedidos((prev) => prev.map((p) => p.id === updated.id ? { ...p, ...updated } : p));
          setPedidoModal((prev) => prev?.id === updated.id ? { ...prev, ...updated } : prev);
        }
      )
      .subscribe();

    const comandaChannel = supabase
      .channel(`central-balcao-comandas-${estabelecimentoAtivoId}`)
      .on("postgres_changes", {
        event: "UPDATE", schema: "public", table: "comandas",
        filter: `estabelecimento_id=eq.${estabelecimentoAtivoId}`,
      }, (payload) => {
        const updated = payload.new as any;
        if (updated.status === "fechada") {
          setPedidos((prev) => prev.map((p) => {
            if (p.comanda_id === updated.id && p.status !== "impresso" && p.status !== "dispensado") {
              (supabase as any).from("pedidos_balcao")
                .update({ status: "impresso", impresso_em: new Date().toISOString() })
                .eq("id", p.id).then(() => {});
              return { ...p, status: "impresso" as const, impresso_em: new Date().toISOString() };
            }
            return p;
          }));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      supabase.removeChannel(comandaChannel);
    };
  }, [estabelecimentoAtivoId, loadPedidos]);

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

  const highlightTitle = useCallback(() => {
    const original = document.title;
    let count = 0;
    const interval = setInterval(() => {
      document.title = count % 2 === 0 ? "NOVO PEDIDO!" : original;
      count++;
      if (count > 10) { clearInterval(interval); document.title = original; }
    }, 600);
    return () => clearInterval(interval);
  }, []);

  const novosCount = pedidos.filter((p) => p.status === "novo").length;
  useEffect(() => {
    document.title = novosCount > 0 ? `(${novosCount}) Central do Balcão` : "Central do Balcão";
    return () => { document.title = "Painel"; };
  }, [novosCount]);

  const abrirPedido = useCallback(async (pedido: PedidoBalcao) => {
    setPedidoModal(pedido);
  }, []);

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
${itensPorModo.aqui.length > 0 ? `<div class="secao">Comer Aqui</div>${renderItens(itensPorModo.aqui)}` : ""}
${itensPorModo.viagem.length > 0 ? `<div class="secao">Viagem</div>${renderItens(itensPorModo.viagem)}` : ""}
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

  const dispensarPedido = useCallback(async (pedido: PedidoBalcao) => {
    const { error } = await (supabase as any)
      .from("pedidos_balcao")
      .update({ status: "dispensado" })
      .eq("id", pedido.id);
    if (!error) {
      setPedidos((prev) => prev.map((p) => p.id === pedido.id ? { ...p, status: "dispensado" as const } : p));
      toast.success("Pedido dispensado.");
    } else {
      toast.error("Erro ao dispensar pedido.");
    }
  }, []);

  if (!usuario) return <Navigate to="/login" replace />;
  if (!["admin", "balconista"].includes(usuario.tipo)) return <Navigate to="/" replace />;

  const pedidosFiltrados = ordenarPedidos(
    filtro === "todos" ? pedidos.filter((p) => p.status !== "dispensado") : pedidos.filter((p) => p.status === filtro)
  );
  const contadores = {
    novo: pedidos.filter((p) => p.status === "novo").length,
    visualizado: pedidos.filter((p) => p.status === "visualizado").length,
    impresso: pedidos.filter((p) => p.status === "impresso").length,
    dispensado: pedidos.filter((p) => p.status === "dispensado").length,
  };

  const statusBadge = (status: string) => {
    if (status === "novo") return <BadgeOS variant="success"><Bell className="h-3 w-3" /> NOVO</BadgeOS>;
    if (status === "visualizado") return <BadgeOS variant="warning"><Eye className="h-3 w-3" /> VISTO</BadgeOS>;
    if (status === "dispensado") return <BadgeOS><XCircle className="h-3 w-3" /> DISPENSADO</BadgeOS>;
    return <BadgeOS><CheckCircle className="h-3 w-3" /> FEITO</BadgeOS>;
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary flex flex-col">

      {/* ── Header ── */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-20 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight flex items-center gap-2 flex-nowrap whitespace-nowrap">
            Central de Preparação
          </h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Monitorização de Pedidos em Tempo Real</p>
        </div>
      </header>

      {/* ── Filtros ── */}
      <div className="bg-card border-b border-border py-6 px-6 sticky top-[73px] z-10">
        <div className="max-w-4xl mx-auto flex items-center gap-3 overflow-x-auto pb-3 scrollbar-none">
          {([
            { id: "novo" as const, label: "Novos Pedidos" },
            { id: "impresso" as const, label: "Impressos" },
          ] as { id: FiltroStatus; label: string }[]).map((f) => (
            <button
              key={f.id}
              onClick={() => setFiltro(f.id)}
              className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all whitespace-nowrap flex items-center gap-2 ${
                filtro === f.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border border-border"
              }`}
            >
              {f.label}
              {f.id !== "todos" && contadores[f.id] > 0 && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] ${filtro === f.id ? "bg-black/20 text-primary-foreground" : "bg-muted text-foreground"}`}>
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
            <h2 className="text-sm font-bold text-foreground uppercase tracking-widest">Fila de Pedidos</h2>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold bg-muted px-3 py-1 rounded-full">
              {pedidosFiltrados.length} Resultados
            </span>
          </div>

          {!isLoading && pedidosFiltrados.length === 0 && (
            <div className="text-center py-20 bg-card/30 border border-dashed border-border rounded-[2rem]">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckSquare className="h-8 w-8 text-muted-foreground/50" />
              </div>
              <p className="text-lg font-extrabold text-foreground">Nenhum Pedido na Fila</p>
              <p className="text-xs font-medium text-muted-foreground mt-2">A aguardar a entrada de novas comandas do salão.</p>
            </div>
          )}

          {pedidosFiltrados.map((pedido) => (
            <CardOS
              key={pedido.id}
              variant="dark"
              className="hover:border-border hover:-translate-y-0.5 cursor-pointer"
              onClick={() => abrirPedido(pedido)}
            >
              {/* Header row */}
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                  pedido.status === "novo" ? "bg-primary/15 text-primary border-primary/30" :
                  pedido.status === "visualizado" ? "bg-primary/10 text-primary border-primary/20" :
                  "bg-muted text-muted-foreground border-border"
                }`}>
                  {pedido.status === "novo" ? <Bell className="h-5 w-5" /> : pedido.status === "visualizado" ? <Utensils className="h-5 w-5" /> : <CheckCircle className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1.5">
                    <span className="font-extrabold text-lg truncate text-foreground">{comandaLabel(pedido)}</span>
                    {pedido.status !== "novo" && statusBadge(pedido.status)}
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-widest flex-wrap text-muted-foreground">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {format(new Date(pedido.criado_em), "HH:mm")}</span>
                    <span className="w-1 h-1 rounded-full bg-muted-foreground/40" />
                    <span>{pedido.criado_por_nome}</span>
                  </div>
                </div>
              </div>

              {/* Inline items */}
              {pedido.itens && pedido.itens.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border space-y-1">
                  {pedido.itens.map((item) => (
                    <div key={item.id} className="flex items-center gap-2 text-sm">
                      <span className="font-bold w-6 text-right shrink-0 text-foreground">{item.quantidade}x</span>
                      <span className="truncate text-muted-foreground">{item.nome_produto}</span>
                      {item.modo === "viagem" && <span className="text-[9px] bg-amber-500/20 text-amber-500 px-1.5 py-0.5 rounded font-bold uppercase shrink-0">Viagem</span>}
                      {item.observacao_item && <span className="text-[9px] text-red-400 truncate">Obs: {item.observacao_item}</span>}
                    </div>
                  ))}
                </div>
              )}

              {/* Action buttons */}
              {pedido.status !== "dispensado" && (
                <div className="mt-3 pt-3 border-t border-border flex gap-2">
                  <ButtonOS
                    size="sm"
                    className="gap-1.5 flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
                    onClick={(e: React.MouseEvent) => { e.stopPropagation(); imprimirPedido(pedido); }}
                    disabled={imprimindo}
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {pedido.status === "impresso" ? "Reimprimir" : "Imprimir"}
                  </ButtonOS>
                  {pedido.status !== "impresso" && (
                    <ButtonOS
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={(e: React.MouseEvent) => { e.stopPropagation(); dispensarPedido(pedido); }}
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Dispensar
                    </ButtonOS>
                  )}
                </div>
              )}
            </CardOS>
          ))}
        </div>
      </main>

      {/* ── Modal ── */}
      <ModalOS
        open={!!pedidoModal}
        onClose={() => setPedidoModal(null)}
        title={pedidoModal ? comandaLabel(pedidoModal) : ""}
        footer={
          pedidoModal && (
            <ButtonOS
              className="w-full sm:w-auto gap-2"
              variant={pedidoModal.status === "impresso" ? "outline" : "default"}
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
            <div className="flex items-center justify-between p-4 bg-muted/30 rounded-2xl border border-border">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Hora de Chegada</p>
                <p className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-primary" />
                  {format(new Date(pedidoModal.criado_em), "HH:mm:ss")}
                </p>
              </div>
              <div className="text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Responsável</p>
                <p className="text-sm font-bold text-foreground">{pedidoModal.criado_por_nome}</p>
              </div>
            </div>

            {/* Itens agrupados */}
            <div className="space-y-6">
              {(["aqui", "viagem"] as const).map((modo) => {
                const itensModo = pedidoModal.itens?.filter((i) => i.modo === modo) ?? [];
                if (!itensModo.length) return null;
                return (
                  <div key={modo}>
                    <p className="text-[10px] font-extrabold uppercase tracking-widest text-primary mb-3 flex items-center gap-2">
                      {modo === "aqui" ? <Utensils className="h-3.5 w-3.5" /> : <ShoppingBag className="h-3.5 w-3.5" />}
                      {modo === "aqui" ? "Consumo no Local" : "Embalar para Viagem"}
                    </p>
                    <div className="space-y-2">
                      {itensModo.map((item) => (
                        <div key={item.id} className="flex items-start gap-4 p-4 rounded-2xl bg-card border border-border">
                          <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            <span className="font-extrabold text-foreground">{item.quantidade}x</span>
                          </div>
                          <div className="flex-1 min-w-0 pt-1">
                            <p className="font-bold text-foreground text-base leading-tight">{item.nome_produto}</p>
                            {item.observacao_item && (
                              <div className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded-lg inline-block">
                                <p className="text-xs font-bold text-red-400">Obs: {item.observacao_item}</p>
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
                <p className="text-sm font-medium text-foreground/90">{pedidoModal.comanda_observacoes}</p>
              </div>
            )}

            {/* Adicionais */}
            {pedidoModal.comanda_adicionais && Object.keys(pedidoModal.comanda_adicionais).length > 0 && (
              <div className="border border-border bg-muted/20 rounded-2xl p-4">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-3 flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Extras Solicitados
                </p>
                <div className="space-y-2">
                  {Object.entries(pedidoModal.comanda_adicionais).map(([k, v]) => (
                    <div key={k} className="flex justify-between items-center text-sm border-b border-border pb-2 last:border-0 last:pb-0">
                      <span className="font-medium text-muted-foreground">{k}</span>
                      <span className="font-bold text-foreground text-right max-w-[60%]">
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
