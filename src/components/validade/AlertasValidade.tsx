import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { useAuth } from "@/hooks/useAuth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AlertTriangle, XCircle, Clock, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";

type AlertaItem = {
  id: string;
  tipo: "insumo" | "preparo";
  nome: string;
  lote: string | null;
  quantidade: number;
  unidade: string;
  data_validade: string;
  dias_restantes: number;
  status: "vencido" | "critico" | "proximo";
};

type AlertasData = {
  insumos: AlertaItem[];
  preparos: AlertaItem[];
};

function formatQtd(qtd: number, unidade: string): string {
  if (unidade === "g" && qtd >= 1000) return `${(qtd / 1000).toFixed(2).replace(/\.?0+$/, "")} kg`;
  if (unidade === "ml" && qtd >= 1000) return `${(qtd / 1000).toFixed(2).replace(/\.?0+$/, "")} L`;
  return `${qtd % 1 === 0 ? qtd.toFixed(0) : qtd.toFixed(2).replace(/\.?0+$/, "")} ${unidade}`;
}

export function AlertasValidade() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const queryClient = useQueryClient();
  const [descartarItem, setDescartarItem] = useState<AlertaItem | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["alertas-validade"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_alertas_validade" as any);
      if (error) throw error;
      return data as AlertasData;
    },
    refetchInterval: 5 * 60 * 1000,
  });

  const descartarMutation = useMutation({
    mutationFn: async (item: AlertaItem) => {
      if (!usuario) throw new Error("Não autenticado");

      // 1. Inativar o lote
      const tabela = item.tipo === "insumo" ? "lotes_insumos" : "lotes_preparos";
      const { error: errLote } = await supabase
        .from(tabela as any)
        .update({ ativo: false, quantidade: 0 })
        .eq("id", item.id);
      if (errLote) throw new Error("Erro ao inativar lote: " + errLote.message);

      // 2. Debitar estoque
      if (item.tipo === "insumo") {
        const { data: insumo } = await supabase
          .from("insumos")
          .select("id, estoque_atual, custo_unitario_atual")
          .eq("id", (await supabase.from("lotes_insumos").select("insumo_id").eq("id", item.id).single()).data?.insumo_id)
          .single();
        if (insumo) {
          const novoEstoque = Math.max(0, insumo.estoque_atual - item.quantidade);
          await supabase.from("insumos").update({ estoque_atual: novoEstoque }).eq("id", insumo.id);

          // 3. Registrar perda
          await supabase.from("perdas").insert({
            estabelecimento_id: estabId!,
            usuario_registro_id: usuario.id,
            insumo_id: insumo.id,
            lote_id: item.id,
            quantidade: item.quantidade,
            tipo_perda: "validade",
            motivo: `Descarte por validade — ${item.lote ? "Lote " + item.lote + " — " : ""}vencido em ${format(parseISO(item.data_validade), "dd/MM/yyyy", { locale: ptBR })}`,
            valor_unitario_base: insumo.custo_unitario_atual,
            valor_total_custo: item.quantidade * insumo.custo_unitario_atual,
          });
        }
      } else {
        const { data: lotePreparo } = await supabase
          .from("lotes_preparos")
          .select("preparo_id, custo_unitario")
          .eq("id", item.id)
          .single();
        if (lotePreparo) {
          const { data: preparo } = await supabase
            .from("preparos")
            .select("id, estoque_atual")
            .eq("id", lotePreparo.preparo_id)
            .single();
          if (preparo) {
            const novoEstoque = Math.max(0, preparo.estoque_atual - item.quantidade);
            await supabase.from("preparos").update({ estoque_atual: novoEstoque }).eq("id", preparo.id);

            await supabase.from("movimentacoes_preparo").insert({
              preparo_id: preparo.id,
              tipo: "perda",
              quantidade: item.quantidade,
              referencia: `Descarte por validade${item.lote ? " — Lote " + item.lote : ""}`,
            });

            await supabase.from("perdas").insert({
              estabelecimento_id: estabId!,
              usuario_registro_id: usuario.id,
              preparo_id: preparo.id,
              lote_id: item.id,
              quantidade: item.quantidade,
              tipo_perda: "validade",
              motivo: `Descarte por validade — ${item.lote ? "Lote " + item.lote + " — " : ""}vencido em ${format(parseISO(item.data_validade), "dd/MM/yyyy", { locale: ptBR })}`,
              valor_unitario_base: lotePreparo.custo_unitario,
              valor_total_custo: item.quantidade * lotePreparo.custo_unitario,
            });
          }
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["alertas-validade"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      queryClient.invalidateQueries({ queryKey: ["perdas-estoque"] });
      toast.success("Lote descartado e perda registrada automaticamente");
      setDescartarItem(null);
    },
    onError: (e: Error) => {
      toast.error(e.message);
      setDescartarItem(null);
    },
  });

  const todos: AlertaItem[] = [
    ...(data?.insumos ?? []),
    ...(data?.preparos ?? []),
  ].sort((a, b) => a.dias_restantes - b.dias_restantes);

  if (isLoading || todos.length === 0) return null;

  const vencidos = todos.filter((t) => t.status === "vencido").length;
  const criticos = todos.filter((t) => t.status === "critico").length;
  const proximos = todos.filter((t) => t.status === "proximo").length;

  function getIcon(status: string) {
    if (status === "vencido") return XCircle;
    if (status === "critico") return AlertTriangle;
    return Clock;
  }

  function getIconColor(status: string): string {
    if (status === "vencido") return "text-destructive";
    return "";
  }

  function getIconStyle(status: string): React.CSSProperties {
    if (status === "critico") return { color: "hsl(24 95% 50%)" };
    if (status === "proximo") return { color: "hsl(47 96% 45%)" };
    return {};
  }

  function getBadgeClass(status: string): string {
    if (status === "vencido") return "bg-destructive/10 text-destructive border-destructive/30";
    return "";
  }

  function getBadgeStyle(status: string): React.CSSProperties {
    if (status === "critico") return { background: "hsl(24 95% 53% / 0.1)", color: "hsl(24 95% 38%)", borderColor: "hsl(24 95% 53% / 0.3)" };
    if (status === "proximo") return { background: "hsl(47 96% 53% / 0.1)", color: "hsl(47 96% 30%)", borderColor: "hsl(47 96% 53% / 0.3)" };
    return {};
  }

  function getDiasText(item: AlertaItem): string {
    if (item.dias_restantes < 0) return `Vencido há ${Math.abs(item.dias_restantes)} dia${Math.abs(item.dias_restantes) > 1 ? "s" : ""}`;
    if (item.dias_restantes === 0) return "Vence hoje";
    return `Faltam ${item.dias_restantes} dia${item.dias_restantes > 1 ? "s" : ""}`;
  }

  return (
    <>
      <Card className="border-destructive/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Alertas de Validade
            <div className="flex items-center gap-1.5 ml-auto">
              {vencidos > 0 && (
                <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/30 text-xs">
                  {vencidos} vencido{vencidos > 1 ? "s" : ""}
                </Badge>
              )}
              {criticos > 0 && (
                <Badge variant="outline" className="text-xs" style={{ background: "hsl(24 95% 53% / 0.1)", color: "hsl(24 95% 38%)", borderColor: "hsl(24 95% 53% / 0.3)" }}>
                  {criticos} crítico{criticos > 1 ? "s" : ""}
                </Badge>
              )}
              {proximos > 0 && (
                <Badge variant="outline" className="text-xs" style={{ background: "hsl(47 96% 53% / 0.1)", color: "hsl(47 96% 30%)", borderColor: "hsl(47 96% 53% / 0.3)" }}>
                  {proximos} próximo{proximos > 1 ? "s" : ""}
                </Badge>
              )}
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {todos.map((item) => {
              const Icon = getIcon(item.status);
              return (
                <div key={item.id} className="flex items-center gap-3 rounded-lg border p-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${getIconColor(item.status)}`}
                    style={getIconStyle(item.status)}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-foreground truncate">{item.nome}</p>
                      <Badge variant="outline" className="text-xs py-0 shrink-0">
                        {item.tipo === "insumo" ? "Insumo" : "Preparo"}
                      </Badge>
                      {item.lote && (
                        <span className="text-xs text-muted-foreground">Lote: {item.lote}</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatQtd(item.quantidade, item.unidade)} ·{" "}
                      Validade: {format(parseISO(item.data_validade), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    <Badge
                      variant="outline"
                      className={`text-xs ${getBadgeClass(item.status)}`}
                      style={getBadgeStyle(item.status)}
                    >
                      {getDiasText(item)}
                    </Badge>
                    {item.status === "vencido" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setDescartarItem(item)}
                        title="Descartar lote e registrar perda"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Confirmar descarte */}
      <AlertDialog open={!!descartarItem} onOpenChange={(o) => { if (!o) setDescartarItem(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-4 w-4 text-destructive" />
              Descartar lote vencido
            </AlertDialogTitle>
            <AlertDialogDescription>
              Isso irá desativar o lote <strong>{descartarItem?.lote ?? "sem nº"}</strong> de <strong>{descartarItem?.nome}</strong> ({formatQtd(descartarItem?.quantidade ?? 0, descartarItem?.unidade ?? "")}) e registrar automaticamente uma perda por validade.
              <br /><br />
              Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive hover:bg-destructive/90 text-destructive-foreground"
              onClick={() => descartarItem && descartarMutation.mutate(descartarItem)}
              disabled={descartarMutation.isPending}
            >
              {descartarMutation.isPending ? "Descartando..." : "Confirmar Descarte"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
