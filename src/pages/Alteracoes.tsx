import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { format, differenceInDays } from "date-fns";
import { ArrowLeft, RotateCcw, Check, AlertTriangle, ScrollText, Banknote, Trash2, Clock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle,
  AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel,
} from "@/components/ui/alert-dialog";

const TIPO_LABELS: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  fechar_comanda: { label: "Comanda fechada", icon: ScrollText, color: "text-blue-400" },
  excluir_comanda: { label: "Comanda excluída", icon: Trash2, color: "text-red-400" },
  alterar_pagamento: { label: "Pagamento alterado", icon: Banknote, color: "text-amber-400" },
  editar_venda_rapida: { label: "Venda rápida editada", icon: Banknote, color: "text-amber-400" },
  excluir_venda_rapida: { label: "Venda rápida excluída", icon: Trash2, color: "text-red-400" },
};

const UNDOABLE = new Set(["fechar_comanda", "excluir_comanda", "alterar_pagamento"]);

export default function Alteracoes() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [undoId, setUndoId] = useState<string | null>(null);
  const [undoing, setUndoing] = useState(false);

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const { data: alteracoes = [], isLoading } = useQuery({
    queryKey: ["alteracoes", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("alteracoes")
        .select("*, usuario:usuarios!alteracoes_usuario_id_fkey(nome), desfeito_usuario:usuarios!alteracoes_desfeito_por_fkey(nome)")
        .eq("estabelecimento_id", estabId!)
        .order("criado_em", { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as any[];
    },
  });

  async function handleUndo(altId: string) {
    if (!usuario) return;
    setUndoing(true);
    try {
      const alt = alteracoes.find(a => a.id === altId);
      if (!alt) throw new Error("Alteração não encontrada");

      if (alt.tipo_acao === "excluir_comanda") {
        const { data, error } = await supabase.rpc("restaurar_comanda" as any, {
          p_alteracao_id: altId,
          p_usuario_id: usuario.id,
        });
        if (error) throw error;
        toast.success("Comanda restaurada com sucesso!");
      } else if (alt.tipo_acao === "fechar_comanda") {
        const { error: rpcErr } = await supabase.rpc("desfazer_fechamento_comanda" as any, {
          p_comanda_id: alt.entidade_id,
          p_usuario_id: usuario.id,
          p_estabelecimento_id: estabId,
        });
        if (rpcErr) throw rpcErr;
        await supabase.from("alteracoes").update({
          desfeito: true,
          desfeito_em: new Date().toISOString(),
          desfeito_por: usuario.id,
        }).eq("id", altId);
        toast.success("Fechamento desfeito! Comanda reaberta.");
      } else if (alt.tipo_acao === "alterar_pagamento") {
        const formaAnterior = (alt.dados_anteriores as any)?.forma_pagamento;
        if (!formaAnterior) throw new Error("Forma anterior não encontrada");
        const { error: rpcErr } = await supabase.rpc("alterar_forma_pagamento_comanda" as any, {
          p_comanda_id: alt.entidade_id,
          p_nova_forma: formaAnterior,
          p_estabelecimento_id: estabId,
        });
        if (rpcErr) throw rpcErr;
        await supabase.from("alteracoes").update({
          desfeito: true,
          desfeito_em: new Date().toISOString(),
          desfeito_por: usuario.id,
        }).eq("id", altId);
        toast.success("Forma de pagamento revertida!");
      }

      queryClient.invalidateQueries({ queryKey: ["alteracoes"] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      queryClient.invalidateQueries({ queryKey: ["comandas-historico"] });
      queryClient.invalidateQueries({ queryKey: ["comandas-abertas"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao desfazer");
    } finally {
      setUndoing(false);
      setUndoId(null);
    }
  }

  return (
    <div className="flex min-h-full flex-col gap-4 p-6">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="text-muted-foreground">
          <ArrowLeft className="h-5 w-5" />
        </button>
        <h1 className="text-xl font-bold text-foreground">Alterações</h1>
      </div>

      <p className="text-sm text-muted-foreground">
        Histórico de ações realizadas no sistema. Você pode desfazer ações clicando na seta.
      </p>

      <div className="flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3">
        <Clock className="h-4 w-4 shrink-0 text-amber-400" />
        <p className="text-xs text-amber-600 dark:text-amber-300/80">
          As alterações só podem ser desfeitas nos primeiros <strong>7 dias</strong>. Após esse período, permanecem no histórico mas não podem mais ser revertidas.
        </p>
      </div>

      <div className="space-y-3">
        {isLoading ? (
          <p className="text-sm text-muted-foreground text-center py-8">Carregando...</p>
        ) : alteracoes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <RotateCcw className="h-10 w-10 text-muted-foreground/30" />
            <p className="text-sm text-muted-foreground">Nenhuma alteração registrada ainda.</p>
          </div>
        ) : (
          alteracoes.map(alt => {
            const config = TIPO_LABELS[alt.tipo_acao] ?? { label: alt.tipo_acao, icon: AlertTriangle, color: "text-muted-foreground" };
            const Icon = config.icon;
            return (
              <div
                key={alt.id}
                className={`flex items-center gap-4 rounded-2xl border p-4 transition-all ${
                  alt.desfeito
                    ? "border-border/50 bg-card/30 opacity-60"
                    : "border-border bg-card hover:bg-accent/50"
                }`}
              >
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  alt.desfeito ? "bg-muted" : "bg-muted"
                }`}>
                  <Icon className={`h-5 w-5 ${alt.desfeito ? "text-muted-foreground" : config.color}`} />
                </div>

                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${alt.desfeito ? "text-muted-foreground line-through" : "text-foreground"}`}>
                    {alt.descricao}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
                    <span>{(alt as any).usuario?.nome ?? "Usuário"}</span>
                    <span>•</span>
                    <span>{format(new Date(alt.criado_em), "dd/MM/yy HH:mm")}</span>
                  </div>
                  {alt.desfeito && (
                    <p className="text-[10px] text-muted-foreground mt-0.5 flex items-center gap-1">
                      <Check className="h-3 w-3" />
                      Desfeito por {(alt as any).desfeito_usuario?.nome ?? "Usuário"} em {format(new Date(alt.desfeito_em), "dd/MM/yy HH:mm")}
                    </p>
                  )}
                </div>

                {!alt.desfeito && UNDOABLE.has(alt.tipo_acao) && differenceInDays(new Date(), new Date(alt.criado_em)) < 7 && (
                  <button
                    onClick={() => setUndoId(alt.id)}
                    disabled={undoing}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground transition-all hover:border-amber-500/40 hover:bg-amber-500/10 hover:text-amber-400"
                    title="Desfazer"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      <AlertDialog open={!!undoId} onOpenChange={() => setUndoId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-amber-400" />
              Desfazer alteração?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação irá reverter a operação no sistema. Dados financeiros, estoque e caixa serão ajustados automaticamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={() => undoId && handleUndo(undoId)}
              disabled={undoing}
              className="bg-amber-500 text-black hover:bg-amber-400 font-bold"
            >
              {undoing ? "Desfazendo..." : "Sim, desfazer"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
