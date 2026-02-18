import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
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

// ─── Badge de status do item ──────────────────────────────────────────────────
function ItemStatusBadge({ status, pendente }: { status: string; pendente: number }) {
  if (status === "concluido") return (
    <Badge variant="outline" className="gap-1 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400 text-xs">
      <CheckCircle className="h-3 w-3" />Concluído
    </Badge>
  );
  if (status === "parcial") return (
    <Badge variant="outline" className="gap-1 border-sky-500 text-sky-700 bg-sky-50 dark:bg-sky-900/20 dark:text-sky-400 text-xs">
      <Send className="h-3 w-3" />Parcial ({pendente} restante{pendente !== 1 ? "s" : ""})
    </Badge>
  );
  if (status === "em_preparo") return (
    <Badge variant="outline" className="gap-1 border-orange-500 text-orange-700 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-400 text-xs">
      <ChefHat className="h-3 w-3" />Em preparo
    </Badge>
  );
  return (
    <Badge variant="outline" className="gap-1 border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400 text-xs">
      <Clock className="h-3 w-3" />Pendente
    </Badge>
  );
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

  return (
    <Card className={`transition-all ${isPendente ? "border-yellow-500/50 bg-yellow-50/30 dark:bg-yellow-900/5" : isEmPreparo ? "border-orange-500/50 bg-orange-50/30 dark:bg-orange-900/5" : "border-border"}`}>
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
              <Badge variant="outline" className="gap-1 border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400">
                <Clock className="h-3 w-3" />Pendente
              </Badge>
            )}
            {isEmPreparo && (
              <Badge variant="outline" className="gap-1 border-orange-500 text-orange-700 bg-orange-50 dark:bg-orange-900/20 dark:text-orange-400">
                <ChefHat className="h-3 w-3" />Em preparo
              </Badge>
            )}
            <span className="text-xs text-muted-foreground">
              {format(new Date(comanda.created_at), "HH:mm", { locale: ptBR })}
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 space-y-3">
        {/* Lista de itens */}
        <div className="space-y-1.5">
          {itens.map((item) => {
            const pendente = quantidadePendente(item);
            return (
              <div key={item.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-bold text-foreground shrink-0">{pendente}x</span>
                  <span className="text-foreground truncate">{item.nome_produto}</span>
                  {item.observacao_item && (
                    <span className="text-xs text-muted-foreground italic truncate">({item.observacao_item})</span>
                  )}
                </div>
                <div className="shrink-0">
                  <ItemStatusBadge status={item.status_item} pendente={pendente} />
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
                className="gap-1 bg-green-600 hover:bg-green-700 text-white"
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
  const [comandas, setComandas] = useState<ComandaProducao[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [parcialComanda, setParcialComanda] = useState<ComandaProducao | null>(null);
  const audioRef = useRef<AudioContext | null>(null);

  const loadComandas = useCallback(async () => {
    if (!usuario?.estabelecimento_id) return;
    const data = await fetchComandasProducao(usuario.estabelecimento_id);
    setComandas(data);
    setIsLoading(false);
  }, [usuario?.estabelecimento_id]);

  useEffect(() => {
    loadComandas();
  }, [loadComandas]);

  // ── Realtime ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;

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
      .channel(`producao-${usuario.estabelecimento_id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "comanda_itens",
        },
        async () => {
          // New item added to a comanda — reload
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
  }, [usuario?.estabelecimento_id, loadComandas]);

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

      const { error: cmdError } = await supabase
        .from("comandas")
        .update({ status_producao: "concluido" } as any)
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

      // Update comanda status
      const novoStatusCmd = todosConluidos ? "concluido" : "parcial";
      const { error: cmdError } = await supabase
        .from("comandas")
        .update({ status_producao: novoStatusCmd } as any)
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
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <p className="text-muted-foreground">Carregando...</p>
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3 bg-card sticky top-0 z-10">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <ChefHat className="h-5 w-5 text-primary" />
        <h1 className="text-xl font-bold text-foreground flex-1">Painel de Produção</h1>
        {comandas.length > 0 && (
          <Badge variant="outline" className="gap-1 text-sm border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400">
            <Clock className="h-3.5 w-3.5" />
            {comandas.length} comanda{comandas.length !== 1 ? "s" : ""}
          </Badge>
        )}
      </header>

      {/* Content */}
      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full">
        {isLoading && (
          <div className="flex items-center justify-center py-16">
            <p className="text-muted-foreground">Carregando pedidos...</p>
          </div>
        )}

        {!isLoading && comandas.length === 0 && (
          <div className="text-center py-16">
            <CheckCircle className="h-16 w-16 text-green-500 mx-auto mb-4 opacity-40" />
            <p className="text-muted-foreground text-lg font-medium">Tudo em dia!</p>
            <p className="text-muted-foreground text-sm mt-1">Nenhum pedido pendente no momento.</p>
          </div>
        )}

        <div className="space-y-4">
          {comandas.map((comanda) => (
            <ComandaCard
              key={comanda.id}
              comanda={comanda}
              onEmPreparo={handleEmPreparo}
              onEnviadoCompleto={handleEnviadoCompleto}
              onEnviadoParcial={setParcialComanda}
              isUpdating={updatingId === comanda.id}
            />
          ))}
        </div>
      </div>

      {/* Modal de envio parcial */}
      <EnvioParcialModal
        comanda={parcialComanda}
        onClose={() => setParcialComanda(null)}
        onConfirm={handleConfirmarParcial}
      />
    </div>
  );
}
