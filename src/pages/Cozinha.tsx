import { useState, useEffect, useRef, useCallback } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Printer, CheckCircle, XCircle, Clock } from "lucide-react";
import { format } from "date-fns";

type FilaItem = {
  id: string;
  comanda_id: string;
  item_id: string;
  estabelecimento_id: string;
  setor: string;
  status: string;
  tentativas: number;
  impresso_em: string | null;
  criado_em: string;
  comanda_numero?: number;
  comanda_nome_cliente?: string | null;
  comanda_numero_mesa?: string | null;
  item_nome_produto?: string;
  item_quantidade?: number;
  item_preco_unitario?: number;
};

const SETORES = [
  { value: "cozinha", label: "Cozinha" },
  { value: "bar", label: "Bar" },
  { value: "geral", label: "Geral" },
];

async function fetchFilaEnriquecida(
  estabelecimentoId: string,
  setor: string
): Promise<FilaItem[]> {
  const { data, error } = await (supabase as any)
    .from("fila_impressao")
    .select("*")
    .eq("estabelecimento_id", estabelecimentoId)
    .eq("setor", setor)
    .order("criado_em", { ascending: true });

  if (error) throw error;
  if (!data) return [];

  const enriched: FilaItem[] = [];
  for (const row of data as FilaItem[]) {
    const [{ data: comanda }, { data: item }] = await Promise.all([
      supabase.from("comandas").select("numero, nome_cliente, numero_mesa").eq("id", row.comanda_id).single(),
      supabase.from("comanda_itens").select("nome_produto, quantidade, preco_unitario").eq("id", row.item_id).single(),
    ]);
    enriched.push({
      ...row,
      comanda_numero: (comanda as any)?.numero,
      comanda_nome_cliente: (comanda as any)?.nome_cliente,
      comanda_numero_mesa: (comanda as any)?.numero_mesa,
      item_nome_produto: (item as any)?.nome_produto ?? "Produto",
      item_quantidade: (item as any)?.quantidade ?? 1,
      item_preco_unitario: (item as any)?.preco_unitario ?? 0,
    });
  }
  return enriched;
}

export default function Cozinha() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const [setor, setSetor] = useState<string>("cozinha");
  const [autoPrint, setAutoPrint] = useState(true);
  const [fila, setFila] = useState<FilaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const printFrameRef = useRef<HTMLIFrameElement | null>(null);
  const processingRef = useRef<Set<string>>(new Set());
  const printedRef = useRef<Set<string>>(new Set());

  const loadFila = useCallback(async () => {
    if (!usuario?.estabelecimento_id) return;
    setIsLoading(true);
    try {
      const data = await fetchFilaEnriquecida(usuario.estabelecimento_id, setor);
      setFila(data);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao carregar fila de impressão");
    } finally {
      setIsLoading(false);
    }
  }, [usuario?.estabelecimento_id, setor]);

  useEffect(() => {
    loadFila();
  }, [loadFila]);

  const pendentes = fila.filter((f) => f.status === "pendente");
  const impressos = fila.filter((f) => f.status === "impresso");
  const erros = fila.filter((f) => f.status === "erro");

  const marcarImpresso = useCallback(async (filaId: string, tentativas: number) => {
    await (supabase as any)
      .from("fila_impressao")
      .update({
        status: "impresso",
        impresso_em: new Date().toISOString(),
        tentativas: tentativas + 1,
      })
      .eq("id", filaId);
    queryClient.invalidateQueries({ queryKey: ["fila-status"] });
    loadFila();
  }, [loadFila, queryClient]);

  const marcarErro = useCallback(async (filaId: string, tentativas: number) => {
    await (supabase as any)
      .from("fila_impressao")
      .update({ status: "erro", tentativas: tentativas + 1 })
      .eq("id", filaId);
    loadFila();
  }, [loadFila]);

  const executarImpressao = useCallback(async (item: FilaItem) => {
    if (processingRef.current.has(item.id)) return;
    processingRef.current.add(item.id);

    const comandaLabel = item.comanda_nome_cliente
      ? `Cliente: ${item.comanda_nome_cliente}`
      : item.comanda_numero_mesa
        ? `Mesa ${item.comanda_numero_mesa}`
        : `Comanda #${item.comanda_numero}`;

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: monospace; font-size: 14px; padding: 8px; width: 80mm; }
.header { text-align: center; border-bottom: 1px dashed #000; padding-bottom: 6px; margin-bottom: 6px; }
.setor { font-size: 18px; font-weight: bold; text-transform: uppercase; margin-bottom: 2px; }
.comanda { font-size: 13px; }
.item { margin: 8px 0; }
.item-nome { font-size: 16px; font-weight: bold; }
.item-qty { font-size: 14px; }
.hora { font-size: 11px; text-align: right; margin-top: 8px; border-top: 1px dashed #000; padding-top: 4px; }
</style>
</head>
<body>
<div class="header">
  <div class="setor">${item.setor.toUpperCase()}</div>
  <div class="comanda">${comandaLabel}</div>
</div>
<div class="item">
  <div class="item-qty">${item.item_quantidade}x</div>
  <div class="item-nome">${item.item_nome_produto}</div>
</div>
<div class="hora">Recebido: ${format(new Date(item.criado_em), "HH:mm:ss dd/MM")}</div>
<script>window.onload = function() { window.print(); };<\/script>
</body>
</html>`;

    try {
      let iframe = printFrameRef.current;
      if (!iframe) {
        iframe = document.createElement("iframe");
        iframe.style.cssText = "position:fixed;width:0;height:0;border:none;left:-9999px;top:-9999px;";
        document.body.appendChild(iframe);
        printFrameRef.current = iframe;
      }

      const doc = iframe.contentDocument || iframe.contentWindow?.document;
      if (!doc) throw new Error("Iframe inacessível");

      doc.open();
      doc.write(html);
      doc.close();

      await new Promise<void>((resolve) => {
        const win = iframe!.contentWindow;
        if (!win) { resolve(); return; }
        const timeout = setTimeout(() => resolve(), 4000);
        win.onafterprint = () => { clearTimeout(timeout); resolve(); };
      });

      await marcarImpresso(item.id, item.tentativas);
      printedRef.current.add(item.id);
      toast.success(`Impresso: ${item.item_nome_produto}`);
    } catch {
      await marcarErro(item.id, item.tentativas);
      toast.error(`Erro ao imprimir: ${item.item_nome_produto}`);
    } finally {
      processingRef.current.delete(item.id);
    }
  }, [marcarImpresso, marcarErro]);

  const reimprimir = async (item: FilaItem) => {
    await (supabase as any)
      .from("fila_impressao")
      .update({ status: "pendente" })
      .eq("id", item.id);
    printedRef.current.delete(item.id);
    loadFila();
    toast.info("Item enviado para reimpressão");
  };

  // Realtime listener
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;

    const channel = supabase
      .channel(`cozinha-fila-${setor}-${usuario.estabelecimento_id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "fila_impressao",
        },
        () => { loadFila(); }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, setor, loadFila]);

  // Auto-print new pending items
  useEffect(() => {
    if (!autoPrint) return;
    for (const item of pendentes) {
      if (!processingRef.current.has(item.id) && !printedRef.current.has(item.id)) {
        executarImpressao(item);
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendentes.map((p) => p.id).join(","), autoPrint]);

  const statusBadge = (s: string) => {
    if (s === "pendente") return (
      <Badge variant="outline" className="gap-1 border-yellow-500 text-yellow-700 bg-yellow-50 dark:bg-yellow-900/20 dark:text-yellow-400">
        <Clock className="h-3 w-3" />Pendente
      </Badge>
    );
    if (s === "impresso") return (
      <Badge variant="outline" className="gap-1 border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400">
        <CheckCircle className="h-3 w-3" />Impresso
      </Badge>
    );
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="h-3 w-3" />Erro
      </Badge>
    );
  };

  const renderFilaItem = (item: FilaItem) => {
    const comandaLabel = item.comanda_nome_cliente
      ? `Cliente: ${item.comanda_nome_cliente}`
      : item.comanda_numero_mesa
        ? `Mesa ${item.comanda_numero_mesa}`
        : `Comanda #${item.comanda_numero}`;

    return (
      <Card key={item.id} className={item.status === "pendente" ? "border-yellow-500/40" : ""}>
        <CardContent className="flex items-center justify-between py-3 px-4">
          <div className="flex flex-col gap-1 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-foreground text-sm">
                {item.item_quantidade}x {item.item_nome_produto}
              </span>
              {statusBadge(item.status)}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
              <span>{comandaLabel}</span>
              <span>·</span>
              <span>{format(new Date(item.criado_em), "HH:mm:ss")}</span>
              {item.tentativas > 0 && <span>· {item.tentativas} tentativa(s)</span>}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0 ml-2">
            {item.status === "pendente" && (
              <Button size="sm" variant="outline" onClick={() => executarImpressao(item)}>
                <Printer className="h-3.5 w-3.5 mr-1" /> Imprimir
              </Button>
            )}
            {(item.status === "erro" || item.status === "impresso") && (
              <Button size="sm" variant="outline" onClick={() => reimprimir(item)}>
                <Printer className="h-3.5 w-3.5 mr-1" /> Reimprimir
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <PremiumLoader />
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Tela da Cozinha</h1>
        <Button
          size="sm"
          variant={autoPrint ? "default" : "outline"}
          onClick={() => setAutoPrint((v) => !v)}
        >
          <Printer className="h-4 w-4 mr-1" />
          {autoPrint ? "Auto ON" : "Auto OFF"}
        </Button>
      </header>

      <div className="px-4 py-3 border-b bg-muted/30 flex items-center gap-3 flex-wrap">
        <span className="text-sm font-medium text-muted-foreground">Setor:</span>
        <Select value={setor} onValueChange={(v) => { setSetor(v); printedRef.current.clear(); }}>
          <SelectTrigger className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SETORES.map((s) => (
              <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex items-center gap-3 ml-auto text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3 text-yellow-600" />{pendentes.length} pendente(s)
          </span>
          <span className="flex items-center gap-1">
            <CheckCircle className="h-3 w-3 text-green-600" />{impressos.length} impresso(s)
          </span>
          {erros.length > 0 && (
            <span className="flex items-center gap-1 text-destructive">
              <XCircle className="h-3 w-3" />{erros.length} erro(s)
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-4">
        {isLoading && <div className="py-4"><PremiumLoader /></div>}

        {!isLoading && fila.length === 0 && (
          <div className="text-center py-12">
            <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground">
              Nenhum item na fila para <strong>{setor}</strong>
            </p>
          </div>
        )}

        {erros.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-destructive mb-2 uppercase tracking-wide">Com Erro</p>
            <div className="space-y-2">{erros.map(renderFilaItem)}</div>
          </div>
        )}

        {pendentes.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-yellow-700 dark:text-yellow-400 mb-2 uppercase tracking-wide">
              Pendentes
            </p>
            <div className="space-y-2">{pendentes.map(renderFilaItem)}</div>
          </div>
        )}

        {impressos.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wide">
              Histórico Impresso
            </p>
            <div className="space-y-2">{impressos.map(renderFilaItem)}</div>
          </div>
        )}
      </div>
    </div>
  );
}
