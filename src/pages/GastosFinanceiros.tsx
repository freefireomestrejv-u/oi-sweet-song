import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  EyeOff,
  Eye,
  TrendingDown,
  RefreshCw,
  History,
  AlertTriangle,
} from "lucide-react";
import { format, addMonths, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

// ── helpers ────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

// ── Calcular datas do ciclo atual baseado no dia de fechamento ──
function calcularCicloAtual(diaFechamento: number): { inicio: Date; fim: Date; label: string } {
  const hoje = new Date();
  const diaHoje = hoje.getDate();
  let inicio: Date;
  let fim: Date;

  if (diaHoje >= diaFechamento) {
    // Ciclo começou este mês no dia de fechamento
    inicio = new Date(hoje.getFullYear(), hoje.getMonth(), diaFechamento);
    fim = new Date(hoje.getFullYear(), hoje.getMonth() + 1, diaFechamento - 1);
  } else {
    // Ciclo começou no mês passado no dia de fechamento
    inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, diaFechamento);
    fim = new Date(hoje.getFullYear(), hoje.getMonth(), diaFechamento - 1);
  }

  const label = `${format(inicio, "dd/MM", { locale: ptBR })} a ${format(fim, "dd/MM/yyyy", { locale: ptBR })}`;
  return { inicio, fim, label };
}

// ── types ──────────────────────────────────────────────────
type GastoFixo = {
  id: string;
  descricao: string;
  valor: number;
  observacao: string | null;
  ativo: boolean;
};

type GastoVariavel = {
  id: string;
  descricao: string;
  valor: number;
  observacao: string | null;
  data_referencia: string | null;
  created_at: string;
};

type ConfigFinanceira = {
  id: string;
  dia_fechamento: number;
};

// ── Modal de Gasto Fixo ────────────────────────────────────
function ModalGastoFixo({
  open,
  onClose,
  inicial,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  inicial?: GastoFixo | null;
  onSave: () => void;
}) {
  const { usuario } = useAuth();
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial ? String(inicial.valor) : "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial ? String(inicial.valor) : "");
      setObservacao(inicial?.observacao ?? "");
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    const v = parseFloat(valor.replace(",", "."));
    if (isNaN(v) || v <= 0) { toast.error("Informe um valor válido."); return; }

    setSaving(true);
    try {
      if (inicial) {
        const { error } = await supabase
          .from("gastos_fixos")
          .update({ descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any)
          .eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto fixo atualizado.");
      } else {
        const { error } = await supabase
          .from("gastos_fixos")
          .insert({
            estabelecimento_id: usuario!.estabelecimento_id,
            descricao: descricao.trim(),
            valor: v,
            observacao: observacao.trim() || null,
          } as any);
        if (error) throw error;
        toast.success("Gasto fixo adicionado.");
      }
      onSave();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{inicial ? "Editar Gasto Fixo" : "Novo Gasto Fixo"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Nome do gasto *</Label>
            <Input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Aluguel, Energia..."
            />
          </div>
          <div className="space-y-1">
            <Label>Valor (R$) *</Label>
            <Input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
              inputMode="decimal"
            />
          </div>
          <div className="space-y-1">
            <Label>Observação</Label>
            <Textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Opcional..."
              rows={2}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Modal de Gasto Variável ────────────────────────────────
function ModalGastoVariavel({
  open,
  onClose,
  inicial,
  onSave,
  dataReferencia,
}: {
  open: boolean;
  onClose: () => void;
  inicial?: GastoVariavel | null;
  onSave: () => void;
  dataReferencia: string;
}) {
  const { usuario } = useAuth();
  const [descricao, setDescricao] = useState(inicial?.descricao ?? "");
  const [valor, setValor] = useState(inicial ? String(inicial.valor) : "");
  const [observacao, setObservacao] = useState(inicial?.observacao ?? "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescricao(inicial?.descricao ?? "");
      setValor(inicial ? String(inicial.valor) : "");
      setObservacao(inicial?.observacao ?? "");
    }
  }, [open, inicial]);

  const handleSave = async () => {
    if (!descricao.trim()) { toast.error("Informe o nome do gasto."); return; }
    const v = parseFloat(valor.replace(",", "."));
    if (isNaN(v) || v <= 0) { toast.error("Informe um valor válido."); return; }

    setSaving(true);
    try {
      if (inicial) {
        const { error } = await supabase
          .from("gastos_variaveis")
          .update({ descricao: descricao.trim(), valor: v, observacao: observacao.trim() || null } as any)
          .eq("id", inicial.id);
        if (error) throw error;
        toast.success("Gasto atualizado.");
      } else {
        const { error } = await supabase
          .from("gastos_variaveis")
          .insert({
            estabelecimento_id: usuario!.estabelecimento_id,
            descricao: descricao.trim(),
            valor: v,
            observacao: observacao.trim() || null,
            data_referencia: dataReferencia,
          } as any);
        if (error) throw error;
        toast.success("Gasto adicionado.");
      }
      onSave();
      onClose();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{inicial ? "Editar Gasto" : "Novo Gasto Variável"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Nome do gasto *</Label>
            <Input
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Manutenção, Compra extra..."
            />
          </div>
          <div className="space-y-1">
            <Label>Valor (R$) *</Label>
            <Input
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="0,00"
              inputMode="decimal"
            />
          </div>
          <div className="space-y-1">
            <Label>Observação</Label>
            <Textarea
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Opcional..."
              rows={2}
            />
          </div>
          <p className="text-xs text-muted-foreground">
            Data de registro: {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Component ─────────────────────────────────────────
export default function GastosFinanceiros() {
  const { usuario, loading } = useAuth();

  const [config, setConfig] = useState<ConfigFinanceira | null>(null);
  const [fixos, setFixos] = useState<GastoFixo[]>([]);
  const [variaveis, setVariaveis] = useState<GastoVariavel[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [modalFixoOpen, setModalFixoOpen] = useState(false);
  const [editandoFixo, setEditandoFixo] = useState<GastoFixo | null>(null);
  const [modalVariavelOpen, setModalVariavelOpen] = useState(false);
  const [editandoVariavel, setEditandoVariavel] = useState<GastoVariavel | null>(null);
  const [deletandoVariavel, setDeletandoVariavel] = useState<GastoVariavel | null>(null);
  const [fechandoCiclo, setFechandoCiclo] = useState(false);
  const [confirmFechamento, setConfirmFechamento] = useState(false);

  const ciclo = config ? calcularCicloAtual(config.dia_fechamento) : null;
  const totalFixos = fixos.filter((f) => f.ativo).reduce((a, f) => a + f.valor, 0);
  const totalVariaveis = variaveis.reduce((a, v) => a + v.valor, 0);
  const totalGeral = totalFixos + totalVariaveis;

  const fetchData = useCallback(async () => {
    if (!usuario) return;
    setIsLoading(true);
    try {
      const estabId = usuario.estabelecimento_id;

      const [rConfig, rFixos, rVariaveis] = await Promise.all([
        supabase
          .from("configuracoes_financeiras")
          .select("id, dia_fechamento")
          .eq("estabelecimento_id", estabId)
          .maybeSingle(),
        supabase
          .from("gastos_fixos")
          .select("id, descricao, valor, observacao, ativo")
          .eq("estabelecimento_id", estabId)
          .order("created_at", { ascending: true }),
        supabase
          .from("gastos_variaveis")
          .select("id, descricao, valor, observacao, data_referencia, created_at")
          .eq("estabelecimento_id", estabId)
          .order("created_at", { ascending: false }),
      ]);

      if (rConfig.error) throw rConfig.error;
      if (rFixos.error) throw rFixos.error;
      if (rVariaveis.error) throw rVariaveis.error;

      // Se não existe config financeira, criar com defaults
      let cfgData = rConfig.data as any;
      if (!cfgData) {
        const { data: newCfg, error: insertErr } = await supabase
          .from("configuracoes_financeiras")
          .insert({ estabelecimento_id: estabId, dia_fechamento: 1 } as any)
          .select("id, dia_fechamento")
          .single();
        if (insertErr) throw insertErr;
        cfgData = newCfg;
      }

      setConfig({ id: cfgData.id, dia_fechamento: cfgData.dia_fechamento ?? 1 });
      setFixos(
        ((rFixos.data as any[]) ?? []).map((f) => ({
          id: f.id,
          descricao: f.descricao,
          valor: Number(f.valor),
          observacao: f.observacao ?? null,
          ativo: f.ativo ?? true,
        }))
      );
      setVariaveis(
        ((rVariaveis.data as any[]) ?? []).map((v) => ({
          id: v.id,
          descricao: v.descricao,
          valor: Number(v.valor),
          observacao: v.observacao ?? null,
          data_referencia: v.data_referencia,
          created_at: v.created_at,
        }))
      );
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao carregar dados.");
    } finally {
      setIsLoading(false);
    }
  }, [usuario]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleFixoAtivo = async (fixo: GastoFixo) => {
    const { error } = await supabase
      .from("gastos_fixos")
      .update({ ativo: !fixo.ativo } as any)
      .eq("id", fixo.id);
    if (error) { toast.error(error.message); return; }
    setFixos((prev) =>
      prev.map((f) => (f.id === fixo.id ? { ...f, ativo: !fixo.ativo } : f))
    );
    toast.success(fixo.ativo ? "Gasto inativado." : "Gasto reativado.");
  };

  const deletarVariavel = async () => {
    if (!deletandoVariavel) return;
    const { error } = await supabase
      .from("gastos_variaveis")
      .delete()
      .eq("id", deletandoVariavel.id);
    if (error) { toast.error(error.message); return; }
    setVariaveis((prev) => prev.filter((v) => v.id !== deletandoVariavel.id));
    toast.success("Gasto excluído.");
    setDeletandoVariavel(null);
  };

  const fecharCiclo = async () => {
    if (!ciclo || !usuario || !config) return;
    setFechandoCiclo(true);
    try {
      const { data, error } = await (supabase as any).rpc("fechar_ciclo_mensal", {
        p_estabelecimento_id: usuario.estabelecimento_id,
        p_data_inicio: format(ciclo.inicio, "yyyy-MM-dd"),
        p_data_fim: format(ciclo.fim, "yyyy-MM-dd"),
      });
      if (error) throw error;
      if (data?.sucesso === false) {
        toast.error(data?.erro ?? "Não foi possível fechar o ciclo.");
      } else {
        toast.success("Ciclo mensal fechado com sucesso! Histórico salvo.");
        fetchData();
      }
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao fechar ciclo.");
    } finally {
      setFechandoCiclo(false);
      setConfirmFechamento(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const dataReferenciaHoje = format(new Date(), "yyyy-MM-dd");

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3 sticky top-0 bg-background z-10">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-foreground leading-none">Gestão de Gastos</h1>
          {ciclo && (
            <p className="text-xs text-muted-foreground mt-0.5">Ciclo: {ciclo.label}</p>
          )}
        </div>
        <Button variant="ghost" size="icon" onClick={fetchData} disabled={isLoading}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
        </Button>
        <Link to="/historico-financeiro">
          <Button variant="outline" size="sm" className="gap-1">
            <History className="h-3.5 w-3.5" />
            Histórico
          </Button>
        </Link>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-5">

        {/* ─── Cards de Resumo ─── */}
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Fixos</p>
              <p className="text-base font-bold text-foreground">{fmt(totalFixos)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Variáveis</p>
              <p className="text-base font-bold text-foreground">{fmt(totalVariaveis)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3 px-3 text-center space-y-1">
              <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Geral</p>
              <p className="text-base font-bold text-destructive">{fmt(totalGeral)}</p>
            </CardContent>
          </Card>
        </div>

        {/* ─── Gastos Fixos ─── */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-primary" />
                Gastos Fixos
                <span className="text-xs text-muted-foreground font-normal">
                  ({fixos.filter((f) => f.ativo).length} ativos)
                </span>
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                className="gap-1 h-7 text-xs"
                onClick={() => { setEditandoFixo(null); setModalFixoOpen(true); }}
              >
                <Plus className="h-3 w-3" /> Adicionar
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {fixos.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-3">
                Nenhum gasto fixo cadastrado.
              </p>
            ) : (
              fixos.map((f) => (
                <div
                  key={f.id}
                  className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors ${
                    !f.ativo ? "opacity-50 bg-muted/30" : ""
                  }`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">{f.descricao}</span>
                      {!f.ativo && (
                        <Badge variant="secondary" className="text-xs shrink-0">Inativo</Badge>
                      )}
                    </div>
                    {f.observacao && (
                      <p className="text-xs text-muted-foreground truncate">{f.observacao}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-foreground shrink-0">{fmt(f.valor)}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => { setEditandoFixo(f); setModalFixoOpen(true); }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground"
                      onClick={() => toggleFixoAtivo(f)}
                    >
                      {f.ativo ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* ─── Gastos Variáveis ─── */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingDown className="h-4 w-4 text-primary" />
                Gastos Variáveis
                <span className="text-xs text-muted-foreground font-normal">
                  ({variaveis.length})
                </span>
              </CardTitle>
              <Button
                size="sm"
                variant="outline"
                className="gap-1 h-7 text-xs"
                onClick={() => { setEditandoVariavel(null); setModalVariavelOpen(true); }}
              >
                <Plus className="h-3 w-3" /> Adicionar
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {variaveis.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-3">
                Nenhum gasto variável no ciclo atual.
              </p>
            ) : (
              variaveis.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center gap-3 rounded-lg border px-3 py-2.5"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground truncate">{v.descricao}</span>
                      {v.data_referencia && (
                        <span className="text-xs text-muted-foreground shrink-0">
                          {format(new Date(v.data_referencia + "T12:00:00"), "dd/MM", { locale: ptBR })}
                        </span>
                      )}
                    </div>
                    {v.observacao && (
                      <p className="text-xs text-muted-foreground truncate">{v.observacao}</p>
                    )}
                  </div>
                  <span className="text-sm font-semibold text-foreground shrink-0">{fmt(v.valor)}</span>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => { setEditandoVariavel(v); setModalVariavelOpen(true); }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive/70 hover:text-destructive"
                      onClick={() => setDeletandoVariavel(v)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* ─── Fechar Ciclo ─── */}
        <Card className="border-dashed">
          <CardContent className="pt-4 pb-4 px-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="flex-1 space-y-2">
                <p className="text-sm font-medium text-foreground">Fechar ciclo manualmente</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Salva um snapshot de todos os gastos deste ciclo no histórico e limpa os gastos variáveis. Os gastos fixos continuam para o próximo ciclo.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={() => setConfirmFechamento(true)}
                  disabled={fechandoCiclo}
                >
                  {fechandoCiclo ? "Fechando..." : "Fechar este ciclo"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* ── Modals ── */}
      <ModalGastoFixo
        open={modalFixoOpen}
        onClose={() => { setModalFixoOpen(false); setEditandoFixo(null); }}
        inicial={editandoFixo}
        onSave={fetchData}
      />

      <ModalGastoVariavel
        open={modalVariavelOpen}
        onClose={() => { setModalVariavelOpen(false); setEditandoVariavel(null); }}
        inicial={editandoVariavel}
        onSave={fetchData}
        dataReferencia={dataReferenciaHoje}
      />

      {/* Confirmar exclusão variável */}
      <AlertDialog open={!!deletandoVariavel} onOpenChange={(o) => !o && setDeletandoVariavel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir gasto variável?</AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{deletandoVariavel?.descricao}</strong> ({fmt(deletandoVariavel?.valor ?? 0)}) será excluído permanentemente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={deletarVariavel} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirmar fechamento de ciclo */}
      <AlertDialog open={confirmFechamento} onOpenChange={(o) => !o && setConfirmFechamento(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Fechar ciclo mensal?</AlertDialogTitle>
            <AlertDialogDescription>
              Isso salvará um snapshot de <strong>{fixos.filter(f=>f.ativo).length} gastos fixos</strong> e{" "}
              <strong>{variaveis.length} gastos variáveis</strong> no histórico (total: {fmt(totalGeral)}).
              Os gastos variáveis do ciclo serão removidos. Essa ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={fecharCiclo} disabled={fechandoCiclo}>
              {fechandoCiclo ? "Fechando..." : "Confirmar fechamento"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
