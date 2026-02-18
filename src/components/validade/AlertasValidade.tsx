import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertTriangle, XCircle, Clock } from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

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
  const { data, isLoading } = useQuery({
    queryKey: ["alertas-validade"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_alertas_validade" as any);
      if (error) throw error;
      return data as AlertasData;
    },
    refetchInterval: 5 * 60 * 1000,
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
                <div className="shrink-0 text-right">
                  <Badge
                    variant="outline"
                    className={`text-xs ${getBadgeClass(item.status)}`}
                    style={getBadgeStyle(item.status)}
                  >
                    {getDiasText(item)}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
