import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import {
  Plus, AlertTriangle, Trash2, Package, FlaskConical, Boxes,
} from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

// ── Types ──────────────────────────────────────────────────────────────────────
type Perda = {
  id: string;
  created_at: string;
  tipo_perda: string;
  produto_id: string | null;
  insumo_id: string | null;
  preparo_id: string | null;
  quantidade: number;
  valor_total_custo: number;
  valor_unitario_base: number;
  motivo: string | null;
  observacao: string | null;
  responsavel: string | null;
  nome_item?: string;
};

type Produto = { id: string; nome: string; preco_custo: number };
type Insumo = { id: string; nome: string; custo_unitario_atual: number; unidade_medida: string; estoque_atual: number };
type Preparo = { id: string; nome: string; custo_unitario_calculado: number; unidade_medida: string; estoque_atual: number };

const TIPO_PERDA_OPTIONS = [
  { value: "validade", label: "Perda por Validade" },
  { value: "producao", label: "Erro de Produção" },
  { value: "manual", label: "Manual / Outros" },
];

const TIPO_ITEM_OPTIONS = [
  { value: "produto", label: "Produto do Cardápio" },
  { value: "insumo", label: "Insumo" },
  { value: "preparo", label: "Preparo" },
];

function fmt(v: number) {
  return `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function tipoBadge(tipo: string) {
  switch (tipo) {
    case "validade": return "bg-destructive/10 text-destructive border-destructive/30";
    case "producao": return "bg-orange-500/10 text-orange-600 border-orange-500/30";
    default: return "bg-muted text-muted-foreground";
  }
}

function tipoLabel(tipo: string) {
  return TIPO_PERDA_OPTIONS.find(t => t.value === tipo)?.label ?? tipo;
}

// ── Component ─────────────────────────────────────────────────────────────────
export function AbaPerdasEstoque() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();

  // Filters
  const today = format(new Date(), "yyyy-MM-dd");
  const [filtroInicio, setFiltroInicio] = useState(
    format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), "yyyy-MM-dd")
  );
  const [filtroFim, setFiltroFim] = useState(today);
  const [filtroTipo, setFiltroTipo] = useState("todos");

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [tipoPerda, setTipoPerda] = useState("manual");
  const [tipoItem, setTipoItem] = useState("produto");
  const [itemId, setItemId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [motivoPerda, setMotivoPerda] = useState("");
  const [observacaoPerda, setObservacaoPerda] = useState("");
  const [responsavelPerda, setResponsavelPerda] = useState("");

  // ── Queries ──
  const { data: perdas = [], isLoading } = useQuery({
    queryKey: ["perdas-estoque", usuario?.estabelecimento_id, filtroInicio, filtroFim, filtroTipo],
    enabled: !!usuario,
    queryFn: async () => {
      let q = supabase
        .from("perdas")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .gte("created_at", filtroInicio + "T00:00:00")
        .lte("created_at", filtroFim + "T23:59:59")
        .order("created_at", { ascending: false });

      if (filtroTipo !== "todos") {
        q = q.eq("tipo_perda", filtroTipo);
      }

      const { data, error } = await q;
      if (error) throw error;

      // Enrich with names
      const rows = (data ?? []) as Perda[];
      const prodIds = [...new Set(rows.filter(r => r.produto_id).map(r => r.produto_id!))];
      const insumoIds = [...new Set(rows.filter(r => r.insumo_id).map(r => r.insumo_id!))];
      const preparoIds = [...new Set(rows.filter(r => r.preparo_id).map(r => r.preparo_id!))];

      const [rProds, rInsumos, rPreparos] = await Promise.all([
        prodIds.length > 0 ? supabase.from("produtos").select("id, nome").in("id", prodIds) : { data: [] },
        insumoIds.length > 0 ? supabase.from("insumos").select("id, nome").in("id", insumoIds) : { data: [] },
        preparoIds.length > 0 ? supabase.from("preparos").select("id, nome").in("id", preparoIds) : { data: [] },
      ]);

      const nameMap: Record<string, string> = {};
      (rProds.data ?? []).forEach((p: any) => (nameMap[p.id] = p.nome));
      (rInsumos.data ?? []).forEach((i: any) => (nameMap[i.id] = i.nome));
      (rPreparos.data ?? []).forEach((p: any) => (nameMap[p.id] = p.nome));

      return rows.map(r => ({
        ...r,
        nome_item: nameMap[r.produto_id ?? r.insumo_id ?? r.preparo_id ?? ""] ?? "—",
      }));
    },
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["produtos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("id, nome, preco_custo")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data as Produto[];
    },
  });

  const { data: insumos = [] } = useQuery({
    queryKey: ["insumos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("insumos")
        .select("id, nome, custo_unitario_atual, unidade_medida, estoque_atual")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Insumo[];
    },
  });

  const { data: preparos = [] } = useQuery({
    queryKey: ["preparos-perda", usuario?.estabelecimento_id],
    enabled: !!usuario && dialogOpen,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("preparos")
        .select("id, nome, custo_unitario_calculado, unidade_medida, estoque_atual")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data as Preparo[];
    },
  });

  // ── Computed values ──
  const selectedItem = tipoItem === "produto"
    ? produtos.find(p => p.id === itemId)
    : tipoItem === "insumo"
    ? insumos.find(i => i.id === itemId)
    : preparos.find(p => p.id === itemId);

  const custoUnitario = tipoItem === "produto"
    ? (selectedItem as Produto | undefined)?.preco_custo ?? 0
    : tipoItem === "insumo"
    ? (selectedItem as Insumo | undefined)?.custo_unitario_atual ?? 0
    : (selectedItem as Preparo | undefined)?.custo_unitario_calculado ?? 0;

  const qtdNum = parseFloat(quantidade) || 0;
  const valorEstimado = qtdNum * custoUnitario;

  // ── Stats ──
  const totalMes = perdas.reduce((acc, p) => acc + (p.valor_total_custo || 0), 0);
  const qtdTotal = perdas.reduce((acc, p) => acc + p.quantidade, 0);
  const perdasValidade = perdas.filter(p => p.tipo_perda === "validade").length;
  const perdasProducao = perdas.filter(p => p.tipo_perda === "producao").length;

  // ── Register loss mutation ──
  const registrarMutation = useMutation({
    mutationFn: async () => {
      if (!itemId) throw new Error("Selecione um item");
      if (!qtdNum || qtdNum <= 0) throw new Error("Informe uma quantidade válida");

      const inserir: any = {
        estabelecimento_id: usuario!.estabelecimento_id,
        usuario_registro_id: usuario!.id,
        quantidade: qtdNum,
        tipo_perda: tipoPerda,
        motivo: motivoPerda || null,
        observacao: observacaoPerda || null,
        responsavel: responsavelPerda || null,
        valor_unitario_base: custoUnitario,
        valor_total_custo: valorEstimado,
        produto_id: tipoItem === "produto" ? itemId : null,
      };

      if (tipoItem === "produto") {
        inserir.produto_id = itemId;
        const item = selectedItem as Produto | undefined;
        if (!item) throw new Error("Produto não encontrado");

        // Debitar estoque via movimentação
        const { error: errMov } = await supabase.from("movimentacoes_estoque").insert({
          produto_id: itemId,
          tipo: "perda",
          quantidade: qtdNum,
          usuario_id: usuario!.id,
          observacao: `Perda manual — ${tipoLabel(tipoPerda)}${motivoPerda ? ": " + motivoPerda : ""}`,
        });
        if (errMov) throw new Error("Erro ao debitar estoque: " + errMov.message);

      } else if (tipoItem === "insumo") {
        inserir.insumo_id = itemId;
        const item = selectedItem as Insumo | undefined;
        if (!item) throw new Error("Insumo não encontrado");
        if (item.estoque_atual < qtdNum) throw new Error(`Estoque insuficiente. Disponível: ${item.estoque_atual} ${item.unidade_medida}`);

        // Debitar estoque do insumo
        const { error: errUpd } = await supabase.from("insumos").update({
          estoque_atual: item.estoque_atual - qtdNum,
        }).eq("id", itemId);
        if (errUpd) throw new Error("Erro ao debitar estoque do insumo: " + errUpd.message);

      } else if (tipoItem === "preparo") {
        inserir.preparo_id = itemId;
        const item = selectedItem as Preparo | undefined;
        if (!item) throw new Error("Preparo não encontrado");
        if (item.estoque_atual < qtdNum) throw new Error(`Estoque insuficiente. Disponível: ${item.estoque_atual} ${item.unidade_medida}`);

        // Debitar estoque do preparo
        const { error: errUpd } = await supabase.from("preparos").update({
          estoque_atual: item.estoque_atual - qtdNum,
        }).eq("id", itemId);
        if (errUpd) throw new Error("Erro ao debitar estoque do preparo: " + errUpd.message);

        // Registrar movimentação do preparo
        await supabase.from("movimentacoes_preparo").insert({
          preparo_id: itemId,
          tipo: "perda",
          quantidade: qtdNum,
          referencia: `Perda — ${tipoLabel(tipoPerda)}${motivoPerda ? ": " + motivoPerda : ""}`,
        });
      }

      // Registrar a perda
      const { error } = await supabase.from("perdas").insert(inserir);
      if (error) throw new Error("Erro ao registrar perda: " + error.message);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["perdas-estoque"] });
      queryClient.invalidateQueries({ queryKey: ["insumos"] });
      queryClient.invalidateQueries({ queryKey: ["preparos"] });
      queryClient.invalidateQueries({ queryKey: ["estoque-produtos"] });
      toast.success("Perda registrada com sucesso");
      resetDialog();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetDialog = () => {
    setDialogOpen(false);
    setTipoPerda("manual");
    setTipoItem("produto");
    setItemId("");
    setQuantidade("");
    setMotivoPerda("");
    setObservacaoPerda("");
    setResponsavelPerda("");
  };

  return (
    <div className="space-y-5">
      {/* Stats do mês */}
      <div className="grid grid-cols-2 gap-3">
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-muted-foreground">Custo total de perdas</p>
            <p className="text-xl font-bold text-destructive">{fmt(totalMes)}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{perdas.length} registro{perdas.length !== 1 ? "s" : ""}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3 px-4">
            <p className="text-xs text-muted-foreground">Itens perdidos</p>
            <p className="text-xl font-bold text-foreground">{qtdTotal}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{perdasValidade} validade · {perdasProducao} produção</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros + Botão */}
      <div className="flex flex-wrap gap-2 items-end justify-between">
        <div className="flex flex-wrap gap-2 items-end">
          <div className="space-y-1">
            <Label className="text-xs">De</Label>
            <input
              type="date"
              value={filtroInicio}
              onChange={(e) => setFiltroInicio(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Até</Label>
            <input
              type="date"
              value={filtroFim}
              onChange={(e) => setFiltroFim(e.target.value)}
              className="h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Tipo</Label>
            <Select value={filtroTipo} onValueChange={setFiltroTipo}>
              <SelectTrigger className="h-9 w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {TIPO_PERDA_OPTIONS.map(t => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <Button size="sm" onClick={() => setDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-1" /> Registrar Perda
        </Button>
      </div>

      {/* Tabela de perdas */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Histórico de Perdas
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
          ) : perdas.length === 0 ? (
            <div className="text-center py-10 space-y-2">
              <Package className="h-10 w-10 text-muted-foreground mx-auto" />
              <p className="text-sm text-muted-foreground">Nenhuma perda registrada no período.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium text-muted-foreground">Data</th>
                    <th className="text-left py-2 font-medium text-muted-foreground">Tipo</th>
                    <th className="text-left py-2 font-medium text-muted-foreground">Item</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Qtd</th>
                    <th className="text-right py-2 font-medium text-muted-foreground">Custo</th>
                    <th className="text-left py-2 font-medium text-muted-foreground">Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {perdas.map((p, i) => (
                    <tr key={p.id} className="border-b last:border-0 hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 pr-3 text-muted-foreground whitespace-nowrap">
                        {format(new Date(p.created_at), "dd/MM/yy", { locale: ptBR })}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="outline" className={`text-xs ${tipoBadge(p.tipo_perda)}`}>
                          {tipoLabel(p.tipo_perda)}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-foreground max-w-[140px] truncate">
                        {p.nome_item}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-muted-foreground">
                        {p.quantidade}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-destructive font-medium">
                        {fmt(p.valor_total_custo)}
                      </td>
                      <td className="py-2.5 text-muted-foreground text-xs max-w-[120px] truncate">
                        {p.motivo ?? p.observacao ?? "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Dialog: Registrar Perda */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetDialog(); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Registrar Perda</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">

            {/* Tipo de perda */}
            <div className="space-y-2">
              <Label>Tipo de perda</Label>
              <div className="grid grid-cols-3 gap-2">
                {TIPO_PERDA_OPTIONS.map(t => (
                  <Button
                    key={t.value}
                    size="sm"
                    variant={tipoPerda === t.value ? "default" : "outline"}
                    onClick={() => setTipoPerda(t.value)}
                    className="text-xs h-8"
                  >
                    {t.label.split(" ")[t.label.split(" ").length > 2 ? 2 : 0]}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">{TIPO_PERDA_OPTIONS.find(t => t.value === tipoPerda)?.label}</p>
            </div>

            <Separator />

            {/* Tipo de item */}
            <div className="space-y-2">
              <Label>Item perdido</Label>
              <div className="grid grid-cols-3 gap-2">
                {TIPO_ITEM_OPTIONS.map(t => (
                  <Button
                    key={t.value}
                    size="sm"
                    variant={tipoItem === t.value ? "default" : "outline"}
                    onClick={() => { setTipoItem(t.value); setItemId(""); }}
                    className="text-xs h-8"
                  >
                    {t.value === "produto" ? <Package className="h-3 w-3 mr-1" /> : t.value === "insumo" ? <Boxes className="h-3 w-3 mr-1" /> : <FlaskConical className="h-3 w-3 mr-1" />}
                    {t.label.split(" ")[0]}
                  </Button>
                ))}
              </div>
            </div>

            {/* Seletor de item */}
            <div className="space-y-2">
              <Label>
                {tipoItem === "produto" ? "Produto" : tipoItem === "insumo" ? "Insumo" : "Preparo"}
              </Label>
              <Select value={itemId} onValueChange={setItemId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {tipoItem === "produto" && produtos.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                  ))}
                  {tipoItem === "insumo" && insumos.map(i => (
                    <SelectItem key={i.id} value={i.id}>{i.nome} (estoque: {i.estoque_atual} {i.unidade_medida})</SelectItem>
                  ))}
                  {tipoItem === "preparo" && preparos.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.nome} (estoque: {p.estoque_atual} {p.unidade_medida})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Quantidade */}
            <div className="space-y-2">
              <Label>Quantidade perdida</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                placeholder="0"
              />
            </div>

            {/* Preview de custo */}
            {itemId && qtdNum > 0 && (
              <div className="rounded-md bg-muted p-3 space-y-1">
                <p className="text-xs text-muted-foreground">Custo estimado da perda</p>
                <p className="text-lg font-bold text-destructive">{fmt(valorEstimado)}</p>
                <p className="text-xs text-muted-foreground">
                  {qtdNum} × {fmt(custoUnitario)} por unidade
                </p>
              </div>
            )}

            {/* Motivo */}
            <div className="space-y-2">
              <Label>Motivo (opcional)</Label>
              <Input
                value={motivoPerda}
                onChange={(e) => setMotivoPerda(e.target.value)}
                placeholder="Ex: produto vencido, queda, erro de preparo..."
              />
            </div>

            {/* Responsável */}
            <div className="space-y-2">
              <Label>Responsável (opcional)</Label>
              <Input
                value={responsavelPerda}
                onChange={(e) => setResponsavelPerda(e.target.value)}
                placeholder="Nome do responsável"
              />
            </div>

            <Button
              className="w-full"
              onClick={() => registrarMutation.mutate()}
              disabled={registrarMutation.isPending || !itemId || !quantidade}
            >
              {registrarMutation.isPending ? "Registrando..." : "Confirmar Perda"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
