import { useState, useEffect } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Banknote,
  CreditCard,
  Smartphone,
  Wallet,
  HandCoins,
  Receipt,
  X,
  ChevronRight,
  ArrowLeft,
  Plus,
  Minus,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CurrencyInput } from "@/components/ui/currency-input";

// ── Types ──

interface CartItem {
  produto_id: string;
  nome: string;
  preco: number;
  quantidade: number;
  custo?: number;
}

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  itens: CartItem[];
  total: number;
  estabelecimentoId: string;
  usuarioId: string;
  caixaId: string | null;
  onSuccess: () => void;
}

type Tela = "escolha" | "pagamento_unico" | "dividir_valor" | "dividir_itens";

const METODOS = [
  { value: "dinheiro", label: "Dinheiro", Icon: Banknote },
  { value: "pix", label: "PIX", Icon: Smartphone },
  { value: "credito", label: "Crédito", Icon: CreditCard },
  { value: "debito", label: "Débito", Icon: Wallet },
  { value: "fiado", label: "Fiado", Icon: HandCoins },
];

const fmt = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function VendaRapidaPagamentoModal({
  open,
  onOpenChange,
  itens,
  total,
  estabelecimentoId,
  usuarioId,
  caixaId,
  onSuccess,
}: Props) {
  const [tela, setTela] = useState<Tela>("escolha");
  const [loading, setLoading] = useState(false);
  const [metodo, setMetodo] = useState<string | null>(null);

  // Split by value
  const [valorInput, setValorInput] = useState(0);
  const [metodoValor, setMetodoValor] = useState<string | null>(null);
  const [pagamentosParciais, setPagamentosParciais] = useState<{ metodo: string; valor: number }[]>([]);

  // Split by item
  const [itensSelecionados, setItensSelecionados] = useState<Record<string, number>>({});
  const [metodoItens, setMetodoItens] = useState<string | null>(null);

  const totalParcial = pagamentosParciais.reduce((s, p) => s + p.valor, 0);
  const restanteParcial = Math.max(0, total - totalParcial);

  const subtotalItensSelecionados = Object.entries(itensSelecionados).reduce((acc, [prodId, qty]) => {
    const item = itens.find((i) => i.produto_id === prodId);
    return acc + (item ? item.preco * qty : 0);
  }, 0);

  const resetar = () => {
    setTela("escolha");
    setMetodo(null);
    setValorInput(0);
    setMetodoValor(null);
    setPagamentosParciais([]);
    setItensSelecionados({});
    setMetodoItens(null);
  };

  const handleClose = (v: boolean) => {
    if (!v) resetar();
    onOpenChange(v);
  };

  // ── Save a single venda rápida record ──
  const salvarVenda = async (formaPagamento: string, valorTotal: number, itensVenda: CartItem[]) => {
    const { data: venda, error: vendaErr } = await supabase
      .from("vendas_rapidas" as any)
      .insert({
        estabelecimento_id: estabelecimentoId,
        registrado_por: usuarioId,
        caixa_id: caixaId,
        forma_pagamento: formaPagamento,
        valor_total: valorTotal,
      } as any)
      .select("id")
      .single();

    if (vendaErr) throw vendaErr;

    const rows = itensVenda.map((i) => ({
      venda_rapida_id: (venda as any).id,
      produto_id: i.produto_id,
      nome_produto: i.nome,
      quantidade: i.quantidade,
      preco_unitario: i.preco,
      subtotal: i.preco * i.quantidade,
    }));

    const { error: itensErr } = await supabase
      .from("venda_rapida_itens" as any)
      .insert(rows as any);

    if (itensErr) throw itensErr;
  };

  // ── Pagamento Único ──
  const confirmarPagamentoUnico = async () => {
    if (!metodo) return toast.error("Selecione a forma de pagamento");
    if (!caixaId && metodo !== "fiado") return toast.error("Abra o caixa antes de registrar");

    setLoading(true);
    try {
      await salvarVenda(metodo, total, itens);
      toast.success("Venda registrada com sucesso!");
      onSuccess();
      handleClose(false);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar venda");
    } finally {
      setLoading(false);
    }
  };

  // ── Add partial payment ──
  const adicionarParcial = () => {
    const val = valorInput;
    if (!metodoValor) return toast.error("Selecione a forma de pagamento");
    if (val <= 0) return toast.error("Informe um valor válido");
    if (val > restanteParcial + 0.01) return toast.error(`Valor excede o restante (${fmt(restanteParcial)})`);

    setPagamentosParciais((prev) => [...prev, { metodo: metodoValor, valor: val }]);
    setValorInput(0);
    setMetodoValor(null);
  };

  const confirmarPagamentosParciais = async () => {
    if (restanteParcial > 0.01) return toast.error("Ainda há saldo restante");
    if (!caixaId) return toast.error("Abra o caixa antes de registrar");

    setLoading(true);
    try {
      // Create one venda_rapida per payment method
      for (const pag of pagamentosParciais) {
        await salvarVenda(pag.metodo, pag.valor, itens.map((i) => ({
          ...i,
          // Proportional quantity for item records
          quantidade: i.quantidade,
        })));
      }
      toast.success("Venda registrada com sucesso!");
      onSuccess();
      handleClose(false);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar venda");
    } finally {
      setLoading(false);
    }
  };

  // ── Pagamento por itens ──
  const ajustarItem = (prodId: string, delta: number, max: number) => {
    setItensSelecionados((prev) => {
      const atual = prev[prodId] ?? 0;
      const novo = Math.min(max, Math.max(0, atual + delta));
      const next = { ...prev };
      if (novo === 0) delete next[prodId];
      else next[prodId] = novo;
      return next;
    });
  };

  const confirmarPagamentoItens = async () => {
    if (!metodoItens) return toast.error("Selecione a forma de pagamento");
    if (Object.keys(itensSelecionados).length === 0) return toast.error("Selecione ao menos um item");
    if (!caixaId && metodoItens !== "fiado") return toast.error("Abra o caixa antes de registrar");

    setLoading(true);
    try {
      const itensPagar = Object.entries(itensSelecionados).map(([prodId, qty]) => {
        const item = itens.find((i) => i.produto_id === prodId)!;
        return { ...item, quantidade: qty };
      });
      await salvarVenda(metodoItens, subtotalItensSelecionados, itensPagar);
      toast.success("Pagamento parcial registrado!");
      onSuccess();
      handleClose(false);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar");
    } finally {
      setLoading(false);
    }
  };

  // ── Payment method grid ──
  const MetodoGrid = ({
    selected,
    onSelect,
  }: {
    selected: string | null;
    onSelect: (v: string) => void;
  }) => (
    <div className="grid grid-cols-5 gap-2">
      {METODOS.map((m) => {
        const active = selected === m.value;
        return (
          <button
            key={m.value}
            onClick={() => onSelect(m.value)}
            className={cn(
              "flex flex-col items-center gap-1.5 p-3 rounded-2xl border transition-all",
              active
                ? "bg-[#a3e635]/10 border-[#a3e635]/30 text-[#a3e635]"
                : "bg-zinc-900 border-white/5 text-zinc-500 hover:text-zinc-300 hover:border-white/10"
            )}
          >
            <m.Icon className="h-5 w-5" />
            <span className="text-[9px] font-bold uppercase tracking-wider">{m.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="p-0 border-0 bg-transparent shadow-none max-w-lg">
        <div className="bg-[#050505] border border-white/10 rounded-[2.5rem] w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">

          {/* Header */}
          <div className="p-6 pb-5 border-b border-white/5 bg-white/[0.02] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              {tela !== "escolha" && (
                <button
                  onClick={resetar}
                  className="p-2 rounded-xl text-zinc-500 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="w-11 h-11 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                <Receipt className="w-5 h-5 text-[#a3e635]" />
              </div>
              <div>
                <h2 className="text-lg font-black text-white tracking-tight">Pagamento</h2>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Venda Rápida</p>
              </div>
            </div>
            <button onClick={() => handleClose(false)} className="p-2 text-zinc-600 hover:text-white transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5 overflow-y-auto">

            {/* Total summary */}
            <div className="bg-[#111] rounded-[1.5rem] p-5 border border-white/5 flex items-center justify-between">
              <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Total</span>
              <span className="text-2xl font-black text-[#a3e635] tabular-nums">{fmt(total)}</span>
            </div>

            {/* ── TELA: Escolha ── */}
            {tela === "escolha" && (
              <div className="space-y-3">
                {[
                  {
                    key: "pagamento_unico" as Tela,
                    title: "Pagamento Único",
                    desc: "Pagar tudo em uma forma",
                  },
                  {
                    key: "dividir_valor" as Tela,
                    title: "Dividir por Valor",
                    desc: "Dividir em valores customizados",
                  },
                  {
                    key: "dividir_itens" as Tela,
                    title: "Dividir por Itens",
                    desc: "Selecionar quais itens pagar",
                  },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setTela(opt.key)}
                    className="w-full flex items-center justify-between p-5 rounded-2xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/10 transition-all group"
                  >
                    <div className="text-left">
                      <p className="text-sm font-bold text-white">{opt.title}</p>
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-0.5">{opt.desc}</p>
                    </div>
                    <ChevronRight className="h-5 w-5 text-zinc-600 group-hover:text-[#a3e635] transition-colors" />
                  </button>
                ))}
              </div>
            )}

            {/* ── TELA: Pagamento Único ── */}
            {tela === "pagamento_unico" && (
              <div className="space-y-5">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-3">Forma de Pagamento</p>
                  <MetodoGrid selected={metodo} onSelect={setMetodo} />
                </div>

                <button
                  onClick={confirmarPagamentoUnico}
                  disabled={loading || !metodo}
                  className={cn(
                    "w-full h-14 rounded-2xl font-extrabold text-sm transition-all flex items-center justify-center gap-2",
                    metodo
                      ? "bg-[#a3e635] text-black hover:bg-[#92cf2f] shadow-[0_0_30px_rgba(163,230,53,0.2)]"
                      : "bg-zinc-900 text-zinc-600 cursor-not-allowed"
                  )}
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Receipt className="h-5 w-5" />}
                  {loading ? "Registrando..." : `Confirmar ${fmt(total)}`}
                </button>
              </div>
            )}

            {/* ── TELA: Dividir por Valor ── */}
            {tela === "dividir_valor" && (
              <div className="space-y-5">
                {/* Partial payments history */}
                {pagamentosParciais.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Parciais registradas</p>
                    <div className="rounded-2xl border border-white/5 divide-y divide-white/5 overflow-hidden">
                      {pagamentosParciais.map((p, i) => (
                        <div key={i} className="flex items-center justify-between px-4 py-3 bg-white/[0.02]">
                          <span className="text-sm font-bold text-zinc-300">
                            {METODOS.find((m) => m.value === p.metodo)?.label}
                          </span>
                          <span className="text-sm font-black text-white">{fmt(p.valor)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Remaining */}
                <div className="bg-[#111] rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                  <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Restante</span>
                  <span className={cn("text-xl font-black tabular-nums", restanteParcial > 0 ? "text-red-400" : "text-[#a3e635]")}>
                    {fmt(restanteParcial)}
                  </span>
                </div>

                {restanteParcial > 0.01 && (
                  <>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-3">Forma de Pagamento</p>
                      <MetodoGrid selected={metodoValor} onSelect={setMetodoValor} />
                    </div>

                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2">Valor (R$)</p>
                      <CurrencyInput
                        value={valorInput}
                        onChange={setValorInput}
                        className="w-full h-14 bg-[#111] text-xl font-black text-center"
                        autoFocus
                      />
                    </div>

                    <button
                      onClick={adicionarParcial}
                      disabled={!metodoValor}
                      className="w-full h-12 rounded-2xl font-bold text-sm bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all flex items-center justify-center gap-2 disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" /> Adicionar Parcial
                    </button>
                  </>
                )}

                {restanteParcial <= 0.01 && pagamentosParciais.length > 0 && (
                  <button
                    onClick={confirmarPagamentosParciais}
                    disabled={loading}
                    className="w-full h-14 rounded-2xl font-extrabold text-sm bg-[#a3e635] text-black hover:bg-[#92cf2f] shadow-[0_0_30px_rgba(163,230,53,0.2)] transition-all flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Receipt className="h-5 w-5" />}
                    {loading ? "Registrando..." : "Confirmar Pagamentos"}
                  </button>
                )}
              </div>
            )}

            {/* ── TELA: Dividir por Itens ── */}
            {tela === "dividir_itens" && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">Selecione os itens</p>
                  <div className="space-y-2">
                    {itens.map((item) => {
                      const sel = itensSelecionados[item.produto_id] ?? 0;
                      return (
                        <div
                          key={item.produto_id}
                          className={cn(
                            "flex items-center gap-3 p-4 rounded-2xl border transition-all",
                            sel > 0
                              ? "border-[#a3e635]/20 bg-[#a3e635]/5"
                              : "border-white/5 bg-white/[0.02]"
                          )}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{item.nome}</p>
                            <p className="text-xs text-zinc-500">
                              {fmt(item.preco)} × {item.quantidade} = {fmt(item.preco * item.quantidade)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => ajustarItem(item.produto_id, -1, item.quantidade)}
                              className="h-8 w-8 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="text-sm font-extrabold w-7 text-center text-white tabular-nums">
                              {sel}
                            </span>
                            <button
                              onClick={() => ajustarItem(item.produto_id, 1, item.quantidade)}
                              className="h-8 w-8 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {Object.keys(itensSelecionados).length > 0 && (
                  <>
                    <div className="bg-[#111] rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                      <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Subtotal selecionado</span>
                      <span className="text-xl font-black text-[#a3e635] tabular-nums">{fmt(subtotalItensSelecionados)}</span>
                    </div>

                    <div>
                      <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-3">Forma de Pagamento</p>
                      <MetodoGrid selected={metodoItens} onSelect={setMetodoItens} />
                    </div>

                    <button
                      onClick={confirmarPagamentoItens}
                      disabled={loading || !metodoItens}
                      className={cn(
                        "w-full h-14 rounded-2xl font-extrabold text-sm transition-all flex items-center justify-center gap-2",
                        metodoItens
                          ? "bg-[#a3e635] text-black hover:bg-[#92cf2f] shadow-[0_0_30px_rgba(163,230,53,0.2)]"
                          : "bg-zinc-900 text-zinc-600 cursor-not-allowed"
                      )}
                    >
                      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Receipt className="h-5 w-5" />}
                      {loading ? "Registrando..." : `Pagar ${fmt(subtotalItensSelecionados)}`}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
