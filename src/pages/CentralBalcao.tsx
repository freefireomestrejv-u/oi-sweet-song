import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Printer, Eye, CheckCircle, Clock, Bell } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ─── Types ───────────────────────────────────────────────────────────────────
type PedidoBalcao = {
  id: string;
  comanda_id: string;
  estabelecimento_id: string;
  criado_por: string;
  status: "novo" | "visualizado" | "impresso";
  criado_em: string;
  visualizado_em: string | null;
  impresso_em: string | null;
  // joined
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

// ─── Helpers ─────────────────────────────────────────────────────────────────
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

  if (error || !pedidos) return [];

  return await Promise.all(
    (pedidos as PedidoBalcao[]).map(async (p) => {
      const [{ data: comanda }, { data: itens }, { data: usuario }] = await Promise.all([
        supabase
          .from("comandas")
          .select("numero, nome_cliente, numero_mesa, observacoes, adicionais")
          .eq("id", p.comanda_id)
          .single(),
        (supabase as any)
          .from("pedidos_balcao_itens")
          .select("id, nome_produto, quantidade, modo, observacao_item")
          .eq("pedido_balcao_id", p.id),
        supabase
          .from("usuarios")
          .select("nome")
          .eq("id", p.criado_por)
          .single(),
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
  if (p.comanda_nome_cliente) return `Cliente: ${p.comanda_nome_cliente}`;
  if (p.comanda_numero_mesa) return `Mesa ${p.comanda_numero_mesa}`;
  return `Comanda #${p.comanda_numero}`;
}

// ─── Componente principal ─────────────────────────────────────────────────────
export default function CentralBalcao() {
  const { usuario, loading } = useAuth();
  const [pedidos, setPedidos] = useState<PedidoBalcao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filtro, setFiltro] = useState<FiltroStatus>("todos");
  const [pedidoModal, setPedidoModal] = useState<PedidoBalcao | null>(null);
  const [imprimindo, setImprimindo] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const prevNovosRef = useRef<Set<string>>(new Set());

  // ── Carregar pedidos ───────────────────────────────────────────────────────
  const loadPedidos = useCallback(async () => {
    if (!usuario?.estabelecimento_id) return;
    const data = await fetchPedidosCompletos(usuario.estabelecimento_id);
    setPedidos(data);
    setIsLoading(false);
  }, [usuario?.estabelecimento_id]);

  useEffect(() => {
    loadPedidos();
  }, [loadPedidos]);

  // ── Realtime subscription ─────────────────────────────────────────────────
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;

    const channel = supabase
      .channel(`central-balcao-${usuario.estabelecimento_id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "pedidos_balcao",
          filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}`,
        },
        async (payload) => {
          const novo = payload.new as PedidoBalcao;
          // Aguarda um breve momento para os itens serem inseridos
          await new Promise((r) => setTimeout(r, 300));
          // Enrich e adiciona sem recarregar tudo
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
            // Evitar duplicatas
            if (prev.some((p) => p.id === pedidoEnriquecido.id)) return prev;
            return [pedidoEnriquecido, ...prev];
          });
          tocarSom();
          toast.info(`🔔 Novo pedido: ${comandaLabel(pedidoEnriquecido)}`);
          highlightTitle();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "pedidos_balcao",
          filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}`,
        },
        (payload) => {
          const updated = payload.new as PedidoBalcao;
          setPedidos((prev) =>
            prev.map((p) =>
              p.id === updated.id ? { ...p, ...updated } : p
            )
          );
          setPedidoModal((prev) =>
            prev?.id === updated.id ? { ...prev, ...updated } : prev
          );
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, loadPedidos]);

  // ── Som de notificação ────────────────────────────────────────────────────
  const tocarSom = useCallback(() => {
    try {
      if (!audioRef.current) {
        audioRef.current = new AudioContext();
      }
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
    } catch {
      // AudioContext pode falhar silenciosamente
    }
  }, []);

  // ── Highlight do título da aba ────────────────────────────────────────────
  const highlightTitle = useCallback(() => {
    const original = document.title;
    let count = 0;
    const interval = setInterval(() => {
      document.title = count % 2 === 0 ? "🔔 NOVO PEDIDO!" : original;
      count++;
      if (count > 10) {
        clearInterval(interval);
        document.title = original;
      }
    }, 600);
    return () => clearInterval(interval);
  }, []);

  // ── Atualizar título com badge de novos ───────────────────────────────────
  const novosCount = pedidos.filter((p) => p.status === "novo").length;
  useEffect(() => {
    if (novosCount > 0) {
      document.title = `(${novosCount}) Central do Balcão`;
    } else {
      document.title = "Central do Balcão";
    }
    return () => { document.title = "Painel"; };
  }, [novosCount]);

  // ── Abrir modal e marcar como visualizado ─────────────────────────────────
  const abrirPedido = useCallback(async (pedido: PedidoBalcao) => {
    setPedidoModal(pedido);
    if (pedido.status === "novo") {
      const { error } = await (supabase as any)
        .from("pedidos_balcao")
        .update({ status: "visualizado", visualizado_em: new Date().toISOString() })
        .eq("id", pedido.id);
      if (!error) {
        setPedidos((prev) =>
          prev.map((p) =>
            p.id === pedido.id
              ? { ...p, status: "visualizado", visualizado_em: new Date().toISOString() }
              : p
          )
        );
        setPedidoModal((prev) =>
          prev?.id === pedido.id
            ? { ...prev, status: "visualizado", visualizado_em: new Date().toISOString() }
            : prev
        );
      }
    }
  }, []);

  // ── Impressão ─────────────────────────────────────────────────────────────
  const imprimirPedido = useCallback(async (pedido: PedidoBalcao) => {
    if (!pedido.itens?.length) return;
    setImprimindo(true);

    const label = comandaLabel(pedido);
    const itensPorModo = {
      aqui: pedido.itens.filter((i) => i.modo === "aqui"),
      viagem: pedido.itens.filter((i) => i.modo === "viagem"),
    };

    const renderItens = (itens: ItemPedido[]) =>
      itens
        .map(
          (i) => `
      <div class="item">
        <span class="qty">${i.quantidade}x</span>
        <span class="nome">${i.nome_produto}</span>
        ${i.observacao_item ? `<div class="obs">Obs: ${i.observacao_item}</div>` : ""}
      </div>`
        )
        .join("");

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
<script>
window.onload = function() {
  window.print();
  setTimeout(function() { window.close(); }, 500);
};
<\/script>
</body>
</html>`;

    try {
      // Abre em nova janela para evitar bugos na página atual
      const printWin = window.open("", "_blank", "width=400,height=600");
      if (!printWin) {
        toast.error("Permita pop-ups para imprimir.");
        setImprimindo(false);
        return;
      }
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();

      // Aguarda um tempo para o print acontecer
      await new Promise<void>((resolve) => setTimeout(resolve, 1500));

      // Marcar como impresso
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

  // ── Guards ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Carregando...</p>
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (!["admin", "balconista"].includes(usuario.tipo)) {
    return <Navigate to="/" replace />;
  }

  // ── Filtro e ordenação ─────────────────────────────────────────────────────
  const pedidosFiltrados = ordenarPedidos(
    filtro === "todos" ? pedidos : pedidos.filter((p) => p.status === filtro)
  );

  const contadores = {
    novo: pedidos.filter((p) => p.status === "novo").length,
    visualizado: pedidos.filter((p) => p.status === "visualizado").length,
    impresso: pedidos.filter((p) => p.status === "impresso").length,
  };

  // ── Badge de status ────────────────────────────────────────────────────────
  const statusBadge = (status: string) => {
    if (status === "novo") return (
      <Badge className="gap-1 bg-primary text-primary-foreground border-0 animate-pulse">
        <Bell className="h-3 w-3" />Novo
      </Badge>
    );
    if (status === "visualizado") return (
      <Badge variant="outline" className="gap-1 border-ring text-foreground">
        <Eye className="h-3 w-3" />Visualizado
      </Badge>
    );
    return (
      <Badge variant="secondary" className="gap-1">
        <CheckCircle className="h-3 w-3" />Impresso
      </Badge>
    );
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3 bg-card">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Central do Balcão</h1>
        {novosCount > 0 && (
          <Badge className="bg-primary text-primary-foreground border-0 text-base px-3 py-1 gap-1 animate-pulse">
            <Bell className="h-4 w-4" />{novosCount} novo(s)
          </Badge>
        )}
      </header>

      {/* Filtros — scroll horizontal sem quebrar linha */}
      <div className="border-b bg-muted/30">
        <div className="flex items-center gap-2 px-4 py-3 overflow-x-auto scrollbar-none">
          {(["todos", "novo", "visualizado", "impresso"] as const).map((f) => (
            <Button
              key={f}
              size="sm"
              variant={filtro === f ? "default" : "outline"}
              onClick={() => setFiltro(f)}
              className="capitalize shrink-0"
            >
              {f === "todos" ? "Todos" : f.charAt(0).toUpperCase() + f.slice(1)}
              {f !== "todos" && contadores[f] > 0 && (
                <span className="ml-1 text-xs font-bold">({contadores[f]})</span>
              )}
            </Button>
          ))}
        </div>
        <div className="px-4 pb-2 text-xs text-muted-foreground">
          {pedidosFiltrados.length} pedido(s)
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-auto p-4 max-w-3xl mx-auto w-full space-y-2">
        {isLoading && (
          <p className="text-muted-foreground text-sm text-center py-8">Carregando...</p>
        )}
        {!isLoading && pedidosFiltrados.length === 0 && (
          <div className="text-center py-16">
            <CheckCircle className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-30" />
            <p className="text-muted-foreground">Nenhum pedido encontrado.</p>
          </div>
        )}
        {pedidosFiltrados.map((pedido) => (
          <Card
            key={pedido.id}
            className={`cursor-pointer transition-all hover:shadow-md ${
              pedido.status === "novo"
                ? "border-amber-400 bg-amber-50 dark:bg-amber-900/10"
                : pedido.status === "visualizado"
                ? "border-blue-300/60"
                : ""
            }`}
            onClick={() => abrirPedido(pedido)}
          >
            <CardContent className="flex items-center justify-between py-3 px-4 gap-3">
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-foreground">
                    {comandaLabel(pedido)}
                  </span>
                  {statusBadge(pedido.status)}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                  <Clock className="h-3 w-3" />
                  <span>{format(new Date(pedido.criado_em), "HH:mm:ss dd/MM", { locale: ptBR })}</span>
                  <span>·</span>
                  <span>Garçom: {pedido.criado_por_nome}</span>
                  {pedido.itens && pedido.itens.length > 0 && (
                    <>
                      <span>·</span>
                      <span>{pedido.itens.length} item(ns)</span>
                    </>
                  )}
                </div>
              </div>
              <Eye className="h-4 w-4 text-muted-foreground shrink-0" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Modal do pedido */}
      <Dialog open={!!pedidoModal} onOpenChange={(open) => !open && setPedidoModal(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-auto">
          {pedidoModal && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  {comandaLabel(pedidoModal)}
                  {statusBadge(pedidoModal.status)}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-4 mt-2">
                {/* Info */}
                <div className="text-sm text-muted-foreground space-y-1">
                  <p>
                    <span className="font-medium text-foreground">Recebido em:</span>{" "}
                    {format(new Date(pedidoModal.criado_em), "HH:mm:ss — dd/MM/yyyy", { locale: ptBR })}
                  </p>
                  <p>
                    <span className="font-medium text-foreground">Garçom:</span> {pedidoModal.criado_por_nome}
                  </p>
                </div>

                {/* Itens por modo */}
                {["aqui", "viagem"].map((modo) => {
                  const itensModo = pedidoModal.itens?.filter((i) => i.modo === modo) ?? [];
                  if (!itensModo.length) return null;
                  return (
                    <div key={modo}>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1">
                        {modo === "aqui" ? "🍽 Comer Aqui" : "🛍 Viagem"}
                      </p>
                      <div className="space-y-2">
                        {itensModo.map((item) => (
                          <div key={item.id} className="flex gap-3 p-2 rounded-md bg-muted/40">
                            <span className="font-bold text-foreground min-w-[2rem]">{item.quantidade}x</span>
                            <div>
                              <p className="font-medium text-foreground text-sm">{item.nome_produto}</p>
                              {item.observacao_item && (
                                <p className="text-xs text-muted-foreground">Obs: {item.observacao_item}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}

                {/* Observações gerais */}
                {pedidoModal.comanda_observacoes && (
                  <div className="border rounded-md p-3 bg-muted/30">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">Observações</p>
                    <p className="text-sm text-foreground">{pedidoModal.comanda_observacoes}</p>
                  </div>
                )}

                {/* Adicionais */}
                {pedidoModal.comanda_adicionais && Object.keys(pedidoModal.comanda_adicionais).length > 0 && (
                  <div className="border rounded-md p-3 bg-muted/30">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Adicionais</p>
                    {Object.entries(pedidoModal.comanda_adicionais).map(([k, v]) => (
                      <p key={k} className="text-sm text-foreground">
                        <span className="font-medium">{k}:</span>{" "}
                        {Array.isArray(v) ? v.join(", ") : String(v)}
                      </p>
                    ))}
                  </div>
                )}

                {/* Botão imprimir */}
                <Button
                  className="w-full gap-2"
                  onClick={() => imprimirPedido(pedidoModal)}
                  disabled={imprimindo}
                >
                  <Printer className="h-4 w-4" />
                  {imprimindo ? "Imprimindo..." : pedidoModal.status === "impresso" ? "Reimprimir" : "Imprimir Pedido"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
