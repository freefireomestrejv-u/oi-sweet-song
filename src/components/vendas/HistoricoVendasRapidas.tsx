import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { CurrencyInput } from "@/components/ui/currency-input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import {
  Search,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronUp,
  Receipt,
  Clock,
  Plus,
  Minus,
  Loader2,
  AlertTriangle,
  Wallet,
} from "lucide-react";

interface VendaItem {
  id: string;
  produto_id: string;
  nome_produto: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
}

interface VendaRapida {
  id: string;
  estabelecimento_id: string;
  caixa_id: string | null;
  registrado_por: string;
  forma_pagamento: string;
  valor_total: number;
  observacoes: string | null;
  created_at: string;
  registrado?: { nome: string } | null;
  itens: VendaItem[] | null;
}

interface EditItem {
  produto_id: string;
  nome_produto: string;
  quantidade: number;
  preco_unitario: number;
}

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  credito: "Crédito",
  debito: "Débito",
  pix: "Pix",
  fiado: "Fiado",
};

const FORMAS_PADRAO = ["dinheiro", "credito", "debito", "pix", "fiado"];

function fmt(v: number) {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function labelForma(forma: string) {
  return FORMA_LABEL[forma] ?? forma;
}

interface Props {
  estabelecimentoId: string | null;
  usuarioId: string | null;
  isAdmin: boolean;
}

export function HistoricoVendasRapidas({ estabelecimentoId, usuarioId, isAdmin }: Props) {
  const queryClient = useQueryClient();

  const [busca, setBusca] = useState("");
  const [formaFiltro, setFormaFiltro] = useState("todas");
  const [expandida, setExpandida] = useState<string | null>(null);

  const [editing, setEditing] = useState<VendaRapida | null>(null);
  const [editForma, setEditForma] = useState("dinheiro");
  const [editObs, setEditObs] = useState("");
  const [editItens, setEditItens] = useState<EditItem[]>([]);
  const [salvando, setSalvando] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const { data: vendas = [], isLoading } = useQuery({
    queryKey: ["vendas-rapidas-historico", estabelecimentoId],
    enabled: !!estabelecimentoId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("vendas_rapidas")
        .select("*, registrado:usuarios!vendas_rapidas_registrado_por_fkey(nome), itens:venda_rapida_itens(*)")
        .eq("estabelecimento_id", estabelecimentoId!)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data ?? []) as VendaRapida[];
    },
  });

  const formasDisponiveis = useMemo(() => {
    const set = new Set<string>(FORMAS_PADRAO);
    vendas.forEach((v) => set.add(v.forma_pagamento));
    return Array.from(set);
  }, [vendas]);

  const filtradas = useMemo(() => {
    let lista = vendas;
    if (formaFiltro !== "todas") {
      lista = lista.filter((v) => v.forma_pagamento === formaFiltro);
    }
    const s = busca.trim().toLowerCase();
    if (s) {
      lista = lista.filter(
        (v) =>
          (v.registrado?.nome ?? "").toLowerCase().includes(s) ||
          labelForma(v.forma_pagamento).toLowerCase().includes(s) ||
          (v.observacoes ?? "").toLowerCase().includes(s) ||
          (v.itens ?? []).some((i) => i.nome_produto.toLowerCase().includes(s)) ||
          v.valor_total.toFixed(2).includes(s)
      );
    }
    return lista;
  }, [vendas, busca, formaFiltro]);

  const totalPeriodo = useMemo(
    () => filtradas.reduce((soma, v) => soma + Number(v.valor_total), 0),
    [filtradas]
  );

  const editTotal = useMemo(
    () => editItens.reduce((soma, i) => soma + i.quantidade * i.preco_unitario, 0),
    [editItens]
  );

  function abrirEdicao(venda: VendaRapida) {
    setEditing(venda);
    setEditForma(venda.forma_pagamento);
    setEditObs(venda.observacoes ?? "");
    setEditItens(
      (venda.itens ?? []).map((i) => ({
        produto_id: i.produto_id,
        nome_produto: i.nome_produto,
        quantidade: i.quantidade,
        preco_unitario: i.preco_unitario,
      }))
    );
  }

  function alterarQtd(idx: number, delta: number) {
    setEditItens((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantidade: Math.max(1, it.quantidade + delta) } : it))
    );
  }

  function alterarPreco(idx: number, valor: number) {
    setEditItens((prev) => prev.map((it, i) => (i === idx ? { ...it, preco_unitario: valor } : it)));
  }

  function removerItem(idx: number) {
    setEditItens((prev) => prev.filter((_, i) => i !== idx));
  }

  async function salvarEdicao() {
    if (!editing || !usuarioId) return;
    if (editItens.length === 0) {
      toast.error("A venda precisa ter ao menos um item.");
      return;
    }
    setSalvando(true);
    try {
      const payload = editItens.map((i) => ({
        produto_id: i.produto_id,
        nome_produto: i.nome_produto,
        quantidade: i.quantidade,
        preco_unitario: i.preco_unitario,
        subtotal: Math.round(i.quantidade * i.preco_unitario * 100) / 100,
      }));
      const { error } = await (supabase as any).rpc("editar_venda_rapida", {
        p_venda_id: editing.id,
        p_usuario_id: usuarioId,
        p_forma_pagamento: editForma,
        p_observacoes: editObs.trim() || null,
        p_itens: payload,
      });
      if (error) throw error;
      toast.success("Venda atualizada.");
      setEditing(null);
      queryClient.invalidateQueries({ queryKey: ["vendas-rapidas-historico", estabelecimentoId] });
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo", estabelecimentoId] });
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao salvar a venda.");
    } finally {
      setSalvando(false);
    }
  }

  async function excluirVenda() {
    if (!deleteId || !usuarioId) return;
    setExcluindo(true);
    try {
      const { error } = await (supabase as any).rpc("excluir_venda_rapida", {
        p_venda_id: deleteId,
        p_usuario_id: usuarioId,
      });
      if (error) throw error;
      toast.success("Venda excluída.");
      setDeleteId(null);
      queryClient.invalidateQueries({ queryKey: ["vendas-rapidas-historico", estabelecimentoId] });
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo", estabelecimentoId] });
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao excluir a venda.");
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            placeholder="Buscar por produto, atendente, observação..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full h-11 rounded-2xl border border-border bg-card pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/30 transition-all"
          />
        </div>
        <select
          value={formaFiltro}
          onChange={(e) => setFormaFiltro(e.target.value)}
          className="h-11 rounded-2xl border border-border bg-card px-4 text-sm font-semibold text-foreground focus:outline-none focus:border-orange-500/50"
        >
          <option value="todas">Todas as formas</option>
          {formasDisponiveis.map((f) => (
            <option key={f} value={f}>
              {labelForma(f)}
            </option>
          ))}
        </select>
      </div>

      {/* Resumo */}
      <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3">
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {filtradas.length} {filtradas.length === 1 ? "venda" : "vendas"}
        </span>
        <span className="text-lg font-extrabold text-orange-400 tabular-nums">{fmt(totalPeriodo)}</span>
      </div>

      {/* Lista */}
      {isLoading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : filtradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
          <Receipt className="h-10 w-10 opacity-30" />
          <p className="text-sm">Nenhuma venda rápida encontrada.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtradas.map((venda) => {
            const aberta = expandida === venda.id;
            const itens = venda.itens ?? [];
            return (
              <div key={venda.id} className="rounded-2xl border border-border bg-card overflow-hidden">
                <div className="flex items-start gap-2 p-4">
                  <button
                    onClick={() => setExpandida(aberta ? null : venda.id)}
                    className="flex flex-1 items-center gap-3 text-left min-w-0"
                  >
                    <div className="h-10 w-10 shrink-0 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                      <Receipt className="h-5 w-5 text-orange-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-foreground tabular-nums">
                          {fmt(Number(venda.valor_total))}
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          {labelForma(venda.forma_pagamento)}
                        </span>
                        {venda.caixa_id && (
                          <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                            <Wallet className="h-3 w-3" /> Caixa
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap">
                        <Clock className="h-3 w-3" />
                        {format(new Date(venda.created_at), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        <span>•</span>
                        <span>{venda.registrado?.nome ?? "Usuário"}</span>
                        <span>•</span>
                        <span>{itens.length} {itens.length === 1 ? "item" : "itens"}</span>
                      </p>
                    </div>
                    <span className="shrink-0 text-muted-foreground">
                      {aberta ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </span>
                  </button>

                  {isAdmin && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => abrirEdicao(venda)}
                        title="Editar venda"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground transition-colors hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-orange-400"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => setDeleteId(venda.id)}
                        title="Excluir venda"
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-muted text-muted-foreground transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {aberta && (
                  <div className="border-t border-border/60 bg-background/40 px-4 py-3 space-y-2">
                    {itens.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-foreground truncate">
                          {item.quantidade}× {item.nome_produto}
                        </span>
                        <span className="shrink-0 font-semibold text-orange-400 tabular-nums">
                          {fmt(Number(item.subtotal))}
                        </span>
                      </div>
                    ))}
                    {venda.observacoes && (
                      <p className="border-t border-border/60 pt-2 text-xs text-muted-foreground">
                        Obs.: {venda.observacoes}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de edição */}
      <Dialog open={!!editing} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Pencil className="h-4 w-4 text-orange-400" /> Editar venda rápida
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Forma de pagamento
              </label>
              <select
                value={editForma}
                onChange={(e) => setEditForma(e.target.value)}
                className="w-full h-11 rounded-xl border border-border bg-card px-3 text-sm font-semibold text-foreground focus:outline-none focus:border-orange-500/50"
              >
                {formasDisponiveis.map((f) => (
                  <option key={f} value={f}>
                    {labelForma(f)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Itens
              </label>
              {editItens.map((item, idx) => (
                <div key={`${item.produto_id}-${idx}`} className="rounded-xl border border-border bg-card p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-foreground truncate">{item.nome_produto}</span>
                    <button
                      onClick={() => removerItem(idx)}
                      className="h-7 w-7 shrink-0 rounded-lg flex items-center justify-center text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Remover item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => alterarQtd(idx, -1)}
                        className="h-8 w-8 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-sm font-extrabold text-foreground tabular-nums">
                        {item.quantidade}
                      </span>
                      <button
                        onClick={() => alterarQtd(idx, 1)}
                        className="h-8 w-8 rounded-lg bg-muted border border-border flex items-center justify-center text-muted-foreground hover:text-foreground"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <span className="text-xs text-muted-foreground">×</span>
                    <CurrencyInput
                      value={item.preco_unitario}
                      onChange={(v) => alterarPreco(idx, v)}
                      className="h-8 w-28 rounded-lg text-sm px-2"
                    />
                    <span className="ml-auto text-sm font-extrabold text-orange-400 tabular-nums">
                      {fmt(item.quantidade * item.preco_unitario)}
                    </span>
                  </div>
                </div>
              ))}
              {editItens.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-3">Nenhum item. Venda precisa de ao menos 1.</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
                Observações
              </label>
              <textarea
                value={editObs}
                onChange={(e) => setEditObs(e.target.value)}
                rows={2}
                placeholder="Opcional"
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-orange-500/50 resize-none"
              />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-4 py-3">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Novo total</span>
              <span className="text-xl font-extrabold text-orange-400 tabular-nums">{fmt(editTotal)}</span>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <button
              onClick={() => setEditing(null)}
              disabled={salvando}
              className="h-11 rounded-xl border border-border px-4 text-sm font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={salvarEdicao}
              disabled={salvando || editItens.length === 0}
              className="h-11 rounded-xl bg-orange-500 px-5 text-sm font-extrabold text-white hover:bg-orange-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
            >
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
              Salvar alterações
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmação de exclusão */}
      <AlertDialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-400" /> Excluir esta venda?
            </AlertDialogTitle>
            <AlertDialogDescription>
              A venda será removida dos relatórios e, se estiver vinculada a um caixa, os totais do caixa
              serão ajustados. Essa ação fica registrada no histórico de alterações.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                excluirVenda();
              }}
              disabled={excluindo}
              className="bg-red-500 text-white hover:bg-red-400 font-bold"
            >
              {excluindo ? "Excluindo..." : "Sim, excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
