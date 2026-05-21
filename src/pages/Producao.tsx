import { useState, useEffect, useCallback, useRef } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, ChefHat, CheckCircle, Clock, Minus, Plus, Send } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ─── Types ────────────────────────────────────────────────────────────────────
type ItemProducao = {
  id: string;
  comanda_id: string;
  produto_id: string;
  nome_produto: string;
  quantidade: number;
  quantidade_pedida: number;
  quantidade_enviada: number;
  status_item: "pendente" | "em_preparo" | "parcial" | "concluido";
  ordem_chegada: string;
  observacao_item: string | null;
  modo: string;
};

type ComandaProducao = {
  id: string;
  numero: number;
  numero_diario: number;
  nome_cliente: string | null;
  numero_mesa: string | null;
  status_producao: "pendente" | "em_preparo" | "parcial" | "concluido";
  created_at: string;
  itens: ItemProducao[];
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function comandaLabel(c: ComandaProducao) {
  if (c.nome_cliente) return `Cliente: ${c.nome_cliente}`;
  if (c.numero_mesa) return `Mesa ${c.numero_mesa}`;
  return `Comanda #${c.numero}`;
}

function formatarTempo(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  if (h > 0) return `${h}h${m.toString().padStart(2, "0")}m`;
  if (m > 0) return `${m}m${s.toString().padStart(2, "0")}s`;
  return `${s}s`;
}

function useElapsedTime(startDate: string) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = new Date(startDate).getTime();
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [startDate]);
  return elapsed;
}

function quantidadePendente(item: ItemProducao) {
  return item.quantidade_pedida - item.quantidade_enviada;
}

// Fetch all active production comandas (not fully concluded)
async function fetchComandasProducao(estabelecimentoId: string): Promise<ComandaProducao[]> {
  const { data: comandas, error } = await supabase
    .from("comandas")
    .select("id, numero, numero_diario, nome_cliente, numero_mesa, status_producao, created_at")
    .eq("estabelecimento_id", estabelecimentoId)
    .eq("status", "aberta")
    .neq("status_producao", "concluido")
    .order("created_at", { ascending: true });

  if (error || !comandas || comandas.length === 0) return [];

  const comandaIds = (comandas as any[]).map((c) => c.id);

  // Single batch query for all items instead of N+1
  const { data: todosItens } = await supabase
    .from("comanda_itens")
    .select("id, comanda_id, produto_id, nome_produto, quantidade, quantidade_pedida, quantidade_enviada, status_item, ordem_chegada, observacao_item, modo")
    .in("comanda_id", comandaIds)
    .neq("status_item", "concluido")
    .order("ordem_chegada", { ascending: true });

  const itensPorComanda: Record<string, ItemProducao[]> = {};
  for (const item of (todosItens ?? []) as ItemProducao[]) {
    if (!itensPorComanda[item.comanda_id]) itensPorComanda[item.comanda_id] = [];
    itensPorComanda[item.comanda_id].push(item);
  }

  const result: ComandaProducao[] = [];
  for (const c of comandas as any[]) {
    const itens = itensPorComanda[c.id] ?? [];
    if (itens.length > 0) {
      result.push({ ...c, itens });
    }
  }

  return result;
}



// ─── Modal de envio parcial ────────────────────────────────────────────────────
type EnvioParcialModalProps = {
  comanda: ComandaProducao | null;
  onClose: () => void;
  onConfirm: (envios: Record<string, number>) => Promise<void>;
};

function EnvioParcialModal({ comanda, onClose, onConfirm }: EnvioParcialModalProps) {
  const itensPendentes = comanda?.itens.filter((i) => quantidadePendente(i) > 0) ?? [];
  const [envios, setEnvios] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Initialize all to 0
    const init: Record<string, number> = {};
    itensPendentes.forEach((i) => { init[i.id] = 0; });
    setEnvios(init);
  }, [comanda?.id]);

  const ajustar = (itemId: string, delta: number) => {
    const item = itensPendentes.find((i) => i.id === itemId);
    if (!item) return;
    const max = quantidadePendente(item);
    setEnvios((prev) => ({
      ...prev,
      [itemId]: Math.max(0, Math.min(max, (prev[itemId] ?? 0) + delta)),
    }));
  };

  const totalEnvio = Object.values(envios).reduce((s, v) => s + v, 0);

  const handleConfirmar = async () => {
    if (totalEnvio === 0) {
      toast.warning("Selecione ao menos um item para enviar.");
      return;
    }
    setLoading(true);
    try {
      await onConfirm(envios);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!comanda} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-4 w-4" />
            Envio Parcial — {comanda ? comandaLabel(comanda) : ""}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 max-h-[50vh] overflow-y-auto pr-1">
          {itensPendentes.map((item) => {
            const pendente = quantidadePendente(item);
            const valorEnvio = envios[item.id] ?? 0;
            return (
              <div key={item.id} className="border rounded-lg p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-sm text-foreground">{item.nome_produto}</span>
                  <div className="flex gap-2 text-xs text-muted-foreground shrink-0">
                    <span>Pedido: {item.quantidade_pedida}</span>
                    <span>·</span>
                    <span>Enviado: {item.quantidade_enviada}</span>
                    <span>·</span>
                    <span className="font-semibold text-foreground">Restante: {pendente}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 justify-between">
                  <span className="text-sm text-muted-foreground">Enviar agora:</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => ajustar(item.id, -1)}
                      disabled={valorEnvio <= 0}
                    >
                      <Minus className="h-3 w-3" />
                    </Button>
                    <span className="w-8 text-center font-bold text-foreground">{valorEnvio}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => ajustar(item.id, 1)}
                      disabled={valorEnvio >= pendente}
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancelar</Button>
          <Button onClick={handleConfirmar} disabled={loading || totalEnvio === 0}>
            <Send className="h-3.5 w-3.5 mr-1" />
            Confirmar Envio ({totalEnvio} item{totalEnvio !== 1 ? "s" : ""})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Card de Comanda ──────────────────────────────────────────────────────────
type ComandaCardProps = {
  comanda: ComandaProducao;
  onEmPreparo: (c: ComandaProducao) => void;
  onEnviadoCompleto: (c: ComandaProducao) => void;
  onEnviadoParcial: (c: ComandaProducao) => void;
  isUpdating: boolean;
};

function ComandaCard({ comanda, onEmPreparo, onEnviadoCompleto, onEnviadoParcial, isUpdating }: ComandaCardProps) {
  const { status_producao, itens } = comanda;
  const isPendente = status_producao === "pendente";
  const isEmPreparo = status_producao === "em_preparo" || status_producao === "parcial";
  const elapsed = useElapsedTime(comanda.created_at);

  const tempoColor = elapsed >= 900 ? "text-destructive" : elapsed >= 300 ? "text-[hsl(var(--warning))]" : "text-muted-foreground";

  return (
    <Card className={`transition-all rounded-2xl border-border bg-card`}>
      <CardHeader className="pb-2 pt-3 px-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground text-base">{comandaLabel(comanda)}</span>
            {comanda.numero_diario > 0 && (
              <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                #{comanda.numero_diario}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isPendente && (
              <Badge variant="outline" className="gap-1 border-primary/50 text-primary bg-primary/10">
                <Clock className="h-3 w-3" />Pendente
              </Badge>
            )}
            {isEmPreparo && (
              <Badge variant="outline" className="gap-1 border-primary/50 text-primary bg-primary/10">
                <ChefHat className="h-3 w-3" />Em preparo
              </Badge>
            )}
            <span className={`text-xs font-mono font-semibold ${tempoColor}`}>
              {formatarTempo(elapsed)}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 space-y-3">
        <div className="space-y-1.5">
          {itens.map((item) => {
            const pendente = quantidadePendente(item);
            return (
              <div key={item.id} className="flex items-start gap-2 text-sm">
                <span className="font-bold text-primary shrink-0 w-6 text-right">{pendente}x</span>
                <div className="min-w-0">
                  <span className="text-foreground">{item.nome_produto}</span>
                  {item.observacao_item && (
                    <span className="text-xs text-muted-foreground italic ml-1">({item.observacao_item})</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ações */}
        <div className="flex items-center gap-2 pt-1 flex-wrap">
          {isPendente && (
            <Button
              size="sm"
              onClick={() => onEmPreparo(comanda)}
              disabled={isUpdating}
              className="gap-1"
            >
              <ChefHat className="h-3.5 w-3.5" />
              Em preparo
            </Button>
          )}

          {isEmPreparo && (
            <>
              <Button
                size="sm"
                variant="default"
                onClick={() => onEnviadoCompleto(comanda)}
                disabled={isUpdating}
                className="gap-1 bg-[hsl(var(--success))] hover:bg-[hsl(var(--success)/.85)] text-[hsl(var(--success-foreground))]"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Enviado completo
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onEnviadoParcial(comanda)}
                disabled={isUpdating}
                className="gap-1"
              >
                <Send className="h-3.5 w-3.5" />
                Enviado parcial
              </Button>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Página Principal ─────────────────────────────────────────────────────────
export default function Producao() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const [comandas, setComandas] = useState<ComandaProducao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [parcialComanda, setParcialComanda] = useState<ComandaProducao | null>(null);
  const [confirmCompletoComanda, setConfirmCompletoComanda] = useState<ComandaProducao | null>(null);
  const audioRef = useRef<AudioContext | null>(null);
  const [abaProducao, setAbaProducao] = useState<"pendentes" | "em_preparo">("pendentes");
  const [kdsAtivo, setKdsAtivo] = useState<boolean | null>(null);

  // Check if KDS is enabled
  useEffect(() => {
    if (!estabelecimentoAtivoId) return;
    supabase
      .from("estabelecimentos")
      .select("usa_kds")
      .eq("id", estabelecimentoAtivoId)
      .single()
      .then(({ data }) => {
        setKdsAtivo((data as any)?.usa_kds ?? true);
      });
  }, [estabelecimentoAtivoId]);

  const loadComandas = useCallback(async () => {
    if (!estabelecimentoAtivoId) return;
    const data = await fetchComandasProducao(estabelecimentoAtivoId);
    setComandas(data);
    setIsLoading(false);
  }, [estabelecimentoAtivoId]);

  useEffect(() => {
    loadComandas();
  }, [loadComandas]);

  // ── Realtime ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!estabelecimentoAtivoId) return;

    const tocarSom = () => {
      try {
        if (!audioRef.current) audioRef.current = new AudioContext();
        const ctx = audioRef.current;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = "sine";
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.4);
      } catch { /* ignore */ }
    };

    const channel = supabase
      .channel(`producao-${estabelecimentoAtivoId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comanda_itens",
        },
        async () => {
          await new Promise((r) => setTimeout(r, 200));
          loadComandas();
          tocarSom();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "comanda_itens",
        },
        () => {
          loadComandas();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "comandas",
        },
        () => {
          loadComandas();
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [estabelecimentoAtivoId, loadComandas]);

  // ── Marcar em preparo ──────────────────────────────────────────────────────
  const handleEmPreparo = useCallback(async (comanda: ComandaProducao) => {
    setUpdatingId(comanda.id);
    try {
      // Update all non-concluded items to em_preparo
      const { error: itemsError } = await supabase
        .from("comanda_itens")
        .update({ status_item: "em_preparo" } as any)
        .eq("comanda_id", comanda.id)
        .neq("status_item", "concluido");

      if (itemsError) throw itemsError;

      const { error: cmdError } = await supabase
        .from("comandas")
        .update({ status_producao: "em_preparo" } as any)
        .eq("id", comanda.id);

      if (cmdError) throw cmdError;

      // Optimistic update
      setComandas((prev) =>
        prev.map((c) =>
          c.id === comanda.id
            ? {
                ...c,
                status_producao: "em_preparo",
                itens: c.itens.map((i) =>
                  i.status_item !== "concluido" ? { ...i, status_item: "em_preparo" } : i
                ),
              }
            : c
        )
      );
      toast.success(`Em preparo: ${comandaLabel(comanda)}`);
    } catch {
      toast.error("Erro ao atualizar status");
    } finally {
      setUpdatingId(null);
    }
  }, []);

  // ── Enviado completo ───────────────────────────────────────────────────────
  const handleEnviadoCompleto = useCallback(async (comanda: ComandaProducao) => {
    setUpdatingId(comanda.id);
    try {
      // Mark all items as fully sent
      for (const item of comanda.itens) {
        const { error } = await supabase
          .from("comanda_itens")
          .update({
            quantidade_enviada: item.quantidade_pedida,
            status_item: "concluido",
          } as any)
          .eq("id", item.id);
        if (error) throw error;
      }

      // Save production time
      const tempoProducao = Math.floor((Date.now() - new Date(comanda.created_at).getTime()) / 1000);

      const { error: cmdError } = await supabase
        .from("comandas")
        .update({ status_producao: "concluido", tempo_producao_segundos: tempoProducao } as any)
        .eq("id", comanda.id);

      if (cmdError) throw cmdError;

      // Remove from panel
      setComandas((prev) => prev.filter((c) => c.id !== comanda.id));
      toast.success(`Enviado: ${comandaLabel(comanda)}`);
    } catch {
      toast.error("Erro ao concluir pedido");
    } finally {
      setUpdatingId(null);
    }
  }, []);

  // ── Envio parcial confirmado ───────────────────────────────────────────────
  const handleConfirmarParcial = useCallback(async (envios: Record<string, number>) => {
    if (!parcialComanda) return;
    setUpdatingId(parcialComanda.id);

    try {
      let todosConluidos = true;

      for (const item of parcialComanda.itens) {
        const qtdEnviar = envios[item.id] ?? 0;
        if (qtdEnviar === 0) {
          if (quantidadePendente(item) > 0) todosConluidos = false;
          continue;
        }

        const novoEnviado = item.quantidade_enviada + qtdEnviar;
        const pendente = item.quantidade_pedida - novoEnviado;
        const novoStatus = pendente <= 0 ? "concluido" : "parcial";

        if (pendente > 0) todosConluidos = false;

        const { error } = await supabase
          .from("comanda_itens")
          .update({
            quantidade_enviada: novoEnviado,
            status_item: novoStatus,
          } as any)
          .eq("id", item.id);

        if (error) throw error;
      }

      // Update comanda status + save production time if concluded
      const novoStatusCmd = todosConluidos ? "concluido" : "parcial";
      const updateData: any = { status_producao: novoStatusCmd };
      if (todosConluidos) {
        updateData.tempo_producao_segundos = Math.floor((Date.now() - new Date(parcialComanda.created_at).getTime()) / 1000);
      }
      const { error: cmdError } = await supabase
        .from("comandas")
        .update(updateData)
        .eq("id", parcialComanda.id);

      if (cmdError) throw cmdError;

      if (todosConluidos) {
        setComandas((prev) => prev.filter((c) => c.id !== parcialComanda.id));
        toast.success(`Concluído: ${comandaLabel(parcialComanda)}`);
      } else {
        await loadComandas();
        toast.success(`Envio parcial registrado`);
      }
    } catch {
      toast.error("Erro ao registrar envio parcial");
    } finally {
      setUpdatingId(null);
      setParcialComanda(null);
    }
  }, [parcialComanda, loadComandas]);

  // ── Guards ────────────────────────────────────────────────────────────────
  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-full bg-background flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3 bg-card sticky top-0 z-10">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <ChefHat className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold text-foreground flex-1 whitespace-nowrap">Painel de Produção</h1>
      </header>

      {/* KDS Disabled state */}
      {kdsAtivo === false && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md text-center space-y-6">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-muted">
              <ChefHat className="h-10 w-10 text-muted-foreground" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Painel de Produção desativado</h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                O painel de produção está desativado para este estabelecimento. Quando desativado, os pedidos não aparecem aqui e o tempo de produção não é registrado nas comandas.
              </p>
            </div>
            <div className="rounded-2xl bg-muted/50 border border-border p-4 text-left space-y-2">
              <p className="text-sm font-semibold text-foreground">Ao ativar, você terá:</p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                <li>✓ Pedidos em tempo real na tela da cozinha</li>
                <li>✓ Controle de tempo de produção por pedido</li>
                <li>✓ Informação de tempo de preparo nas comandas fechadas</li>
              </ul>
            </div>
            <Button
              onClick={async () => {
                await supabase
                  .from("estabelecimentos")
                  .update({ usa_kds: true } as any)
                  .eq("id", estabelecimentoAtivoId!);
                setKdsAtivo(true);
                toast.success("Painel de produção ativado!");
                loadComandas();
              }}
              className="w-full"
              size="lg"
            >
              <ChefHat className="h-4 w-4 mr-2" /> Ativar Painel de Produção
            </Button>
          </div>
        </div>
      )}

      {/* Sub-tabs */}
      {kdsAtivo !== false && !isLoading && comandas.length > 0 && (() => {
        const pendentes = comandas.filter(c => c.status_producao === "pendente");
        const emPreparo = comandas.filter(c => c.status_producao === "em_preparo" || c.status_producao === "parcial");
        return (
          <div className="border-b bg-muted/30 px-4 py-2 flex items-center gap-2 sticky top-[57px] z-[9]">
            <button
              onClick={() => setAbaProducao("pendentes")}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                abaProducao === "pendentes"
                  ? "bg-[hsl(var(--warning)/.15)] text-[hsl(var(--warning))] border border-[hsl(var(--warning)/.4)]"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              Pendentes
              {pendentes.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${abaProducao === "pendentes" ? "bg-[hsl(var(--warning)/.2)]" : "bg-muted"}`}>
                  {pendentes.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setAbaProducao("em_preparo")}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 ${
                abaProducao === "em_preparo"
                  ? "bg-primary/10 text-primary border border-primary/40"
                  : "text-muted-foreground hover:text-foreground hover:bg-muted border border-transparent"
              }`}
            >
              <ChefHat className="h-3.5 w-3.5" />
              Em Produção
              {emPreparo.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${abaProducao === "em_preparo" ? "bg-primary/20" : "bg-muted"}`}>
                  {emPreparo.length}
                </span>
              )}
            </button>
          </div>
        );
      })()}

      {/* Content */}
      {kdsAtivo !== false && <div className="flex-1 overflow-auto p-4 md:p-6 w-full max-w-7xl mx-auto">
        {comandas.length === 0 && !isLoading && (
          <div className="text-center py-16">
            <CheckCircle className="h-16 w-16 text-[hsl(var(--success))] mx-auto mb-4 opacity-40" />
            <p className="text-muted-foreground text-lg font-medium">Tudo em dia!</p>
            <p className="text-muted-foreground text-sm mt-1">Nenhum pedido pendente no momento.</p>
          </div>
        )}

        {comandas.length > 0 && (() => {
          const pendentes = comandas.filter(c => c.status_producao === "pendente");
          const emPreparo = comandas.filter(c => c.status_producao === "em_preparo" || c.status_producao === "parcial");
          const listaAtiva = abaProducao === "pendentes" ? pendentes : emPreparo;

          return (
            <div className="space-y-6">
              {/* Hero stats row */}
              <div className="grid grid-cols-3 gap-3">
                <Card className="rounded-2xl bg-[hsl(var(--warning)/.08)] border-[hsl(var(--warning)/.3)]">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl md:text-3xl font-bold text-[hsl(var(--warning))]">{pendentes.length}</p>
                    <p className="text-xs text-muted-foreground mt-1">Pendentes</p>
                  </CardContent>
                </Card>
                <Card className="rounded-2xl bg-primary/5 border-primary/30">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl md:text-3xl font-bold text-primary">{emPreparo.length}</p>
                    <p className="text-xs text-muted-foreground mt-1">Em preparo</p>
                  </CardContent>
                </Card>
                <Card className="rounded-2xl bg-muted/50 border-border">
                  <CardContent className="p-4 text-center">
                    <p className="text-2xl md:text-3xl font-bold text-foreground">{comandas.reduce((s, c) => s + c.itens.length, 0)}</p>
                    <p className="text-xs text-muted-foreground mt-1">Itens ativos</p>
                  </CardContent>
                </Card>
              </div>

              {/* Filtered list */}
              {listaAtiva.length === 0 ? (
                <div className="text-center py-12 bg-muted/20 border border-dashed border-border rounded-2xl">
                  <p className="text-muted-foreground text-sm">
                    Nenhum pedido {abaProducao === "pendentes" ? "pendente" : "em produção"} no momento.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {listaAtiva.map((comanda) => (
                    <ComandaCard
                      key={comanda.id}
                      comanda={comanda}
                      onEmPreparo={handleEmPreparo}
                      onEnviadoCompleto={(c) => setConfirmCompletoComanda(c)}
                      onEnviadoParcial={setParcialComanda}
                      isUpdating={updatingId === comanda.id}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </div>}

      {/* Modal de envio parcial */}
      <EnvioParcialModal
        comanda={parcialComanda}
        onClose={() => setParcialComanda(null)}
        onConfirm={handleConfirmarParcial}
      />
    </div>
  );
}
