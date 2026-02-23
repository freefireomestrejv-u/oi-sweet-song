import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";

// ── Ícones SVG Nativos ────────────────────────────────────────────────────────

const IconReceipt = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1-2-1Z"/>
    <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5V19"/><path d="M12 5v1.5"/>
  </svg>
);
const IconX = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M18 6 6 18M6 6l12 12"/>
  </svg>
);
const IconDollar = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
  </svg>
);
const IconChevronRight = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m9 18 6-6-6-6"/>
  </svg>
);
const IconArrowLeft = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m15 18-6-6 6-6"/>
  </svg>
);
const IconArrowRight = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="m9 18 6-6-6-6" transform="rotate(180 12 12)"/>
  </svg>
);
const IconPlus = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M12 5v14M5 12h14"/>
  </svg>
);
const IconMinus = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M5 12h14"/>
  </svg>
);
const IconBanknote = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>
  </svg>
);
const IconQr = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="5" height="5" x="3" y="3" rx="1"/><rect width="5" height="5" x="16" y="3" rx="1"/><rect width="5" height="5" x="3" y="16" rx="1"/>
    <path d="M21 16h-3a2 2 0 0 0-2 2v3M21 21v.01M12 7v3a2 2 0 0 1-2 2H7M3 12h.01M12 3h.01M12 16v.01M16 12h1M21 12v.01M12 21v-1"/>
  </svg>
);
const IconCard = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <rect width="20" height="14" x="2" y="5" rx="2"/><line x1="2" x2="22" y1="10" y2="10"/>
  </svg>
);
const IconWallet = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>
  </svg>
);

// ── Tipos ─────────────────────────────────────────────────────────────────────

type ComandaItem = {
  id: string;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  subtotal: number;
  modo: "aqui" | "viagem";
  observacao_item: string | null;
  quantidade_ja_paga?: number;
};

type Pagamento = {
  id: string;
  valor: number;
  metodo: string;
  criado_em: string;
};

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  comanda: {
    id: string;
    estabelecimento_id: string;
    valor_total: number;
    valor_pago: number;
    status_pagamento: string;
    caixa_id: string | null;
  };
  itens: ComandaItem[];
  pagamentos: Pagamento[];
  usuarioId: string;
  caixaId: string | null;
  onSuccess: () => void;
};

type Tela = "escolha" | "dividir_pagamento" | "dividir_itens" | "confirmar_itens";

// ── Métodos de Pagamento ──────────────────────────────────────────────────────

const METODOS = [
  { value: "dinheiro",  label: "Dinheiro",  Icon: IconBanknote },
  { value: "credito",   label: "Crédito",   Icon: IconCard },
  { value: "debito",    label: "Débito",    Icon: IconCard },
  { value: "pix",       label: "PIX",       Icon: IconQr },
  { value: "fiado",     label: "Fiado",     Icon: IconWallet },
];

const metodoLabel = (m: string) => METODOS.find((x) => x.value === m)?.label ?? m;

// ── Componentes locais ────────────────────────────────────────────────────────

const ButtonPremium = ({
  children,
  variant = "primary",
  className = "",
  disabled = false,
  onClick,
}: {
  children: React.ReactNode;
  variant?: "primary" | "outline" | "ghost";
  className?: string;
  disabled?: boolean;
  onClick?: () => void;
}) => {
  const variants = {
    primary:
      "bg-[#a3e635] text-black hover:bg-[#b4f34d] shadow-[0_0_30px_rgba(163,230,53,0.2)] disabled:opacity-40 disabled:shadow-none",
    outline:
      "border border-white/10 bg-white/5 text-white hover:bg-white/10 disabled:opacity-40",
    ghost: "text-zinc-500 hover:text-white disabled:opacity-40",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-black transition-all duration-300 rounded-full h-12 px-8 text-xs tracking-widest uppercase ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
};

const LabelOS = ({ children }: { children: React.ReactNode }) => (
  <label className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500 mb-2 block">
    {children}
  </label>
);

// ── Modal Principal ───────────────────────────────────────────────────────────

export function DividirFechamentoModal({
  open,
  onOpenChange,
  comanda,
  itens,
  pagamentos,
  usuarioId,
  caixaId,
  onSuccess,
}: Props) {
  const [tela, setTela] = useState<Tela>("escolha");
  const [loading, setLoading] = useState(false);

  const [valorInput, setValorInput] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState<string | null>(null);

  const [itensSelecionados, setItensSelecionados] = useState<Record<string, { quantidade: number }>>({});
  const [metodoItens, setMetodoItens] = useState<string | null>(null);

  const [taxaCredito, setTaxaCredito] = useState(0);
  const [taxaDebito, setTaxaDebito] = useState(0);

  useEffect(() => {
    supabase
      .from("configuracoes_financeiras")
      .select("taxa_credito_percentual, taxa_debito_percentual")
      .eq("estabelecimento_id", comanda.estabelecimento_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setTaxaCredito(Number((data as any).taxa_credito_percentual) || 0);
          setTaxaDebito(Number((data as any).taxa_debito_percentual) || 0);
        }
      });
  }, [comanda.estabelecimento_id]);

  const valorTotal    = Number(comanda.valor_total);
  const valorPago     = Number(comanda.valor_pago);
  const valorRestante = Math.max(0, valorTotal - valorPago);
  const fechada       = comanda.status_pagamento === "quitado" || comanda.status_pagamento === "fechada";

  const calcTaxa = (metodo: string | null, valor: number) => {
    if (metodo === "credito") return valor * (taxaCredito / 100);
    if (metodo === "debito") return valor * (taxaDebito / 100);
    return 0;
  };

  const itensRestantes = itens
    .map((item) => ({
      ...item,
      quantidade_ja_paga: item.quantidade_ja_paga ?? 0,
      quantidade_restante: item.quantidade - (item.quantidade_ja_paga ?? 0),
    }))
    .filter((i) => i.quantidade_restante > 0);

  const subtotalItens = Object.entries(itensSelecionados).reduce((acc, [id, sel]) => {
    const item = itensRestantes.find((i) => i.id === id);
    return acc + (item ? Number(item.preco_unitario) * sel.quantidade : 0);
  }, 0);

  const taxaValorParcial = calcTaxa(metodoPagamento, parseFloat(valorInput.replace(",", ".")) || 0);
  const taxaValorItens = calcTaxa(metodoItens, subtotalItens);

  const ajustarItem = (id: string, delta: number, max: number) => {
    setItensSelecionados((prev) => {
      const atual = prev[id]?.quantidade ?? 0;
      const novo = Math.min(max, Math.max(0, atual + delta));
      const next = { ...prev };
      if (novo === 0) delete next[id];
      else next[id] = { quantidade: novo };
      return next;
    });
  };

  const resetar = () => {
    setTela("escolha");
    setValorInput("");
    setMetodoPagamento(null);
    setItensSelecionados({});
    setMetodoItens(null);
  };

  const handleClose = (v: boolean) => {
    if (!v) resetar();
    onOpenChange(v);
  };

  // ── Confirmar pagamento parcial ─────────────────────────────────────────
  const confirmarPagamento = async () => {
    const rawVal = valorInput.replace(",", ".");
    if (!rawVal.trim())                { toast.error("Informe o valor do pagamento"); return; }
    const valor = parseFloat(rawVal);
    if (!metodoPagamento)              { toast.error("Selecione a forma de pagamento"); return; }
    if (isNaN(valor) || valor <= 0)    { toast.error("Informe um valor válido maior que zero"); return; }
    if (valor > valorRestante + 0.01)  { toast.error(`Valor excede o restante (${formatBRL(valorRestante)})`); return; }
    if (!caixaId)                      { toast.error("Abra o caixa antes de registrar pagamentos"); return; }

    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("registrar_pagamento_comanda", {
        p_comanda_id:          comanda.id,
        p_valor:               valor,
        p_metodo:              metodoPagamento,
        p_registrado_por:      usuarioId,
        p_estabelecimento_id:  comanda.estabelecimento_id,
        p_itens:               null,
      });
      if (error) throw new Error(error.message);
      toast.success("Pagamento registrado!");
      onSuccess();
      if (data?.fechada) {
        handleClose(false);
        toast.success("Comanda quitada e fechada!");
      } else {
        setValorInput("");
        setMetodoPagamento(null);
        setTela("escolha");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Confirmar pagamento por itens ───────────────────────────────────────
  const confirmarPagamentoItens = async () => {
    if (!metodoItens)                                    { toast.error("Selecione a forma de pagamento"); return; }
    if (Object.keys(itensSelecionados).length === 0)    { toast.error("Selecione pelo menos um item"); return; }
    if (!caixaId)                                       { toast.error("Abra o caixa antes de registrar pagamentos"); return; }

    const itensPayload = Object.entries(itensSelecionados).map(([itemId, sel]) => {
      const item = itensRestantes.find((i) => i.id === itemId)!;
      return {
        comanda_item_id: itemId,
        quantidade:      sel.quantidade,
        valor_unitario:  Number(item.preco_unitario),
        subtotal:        Number(item.preco_unitario) * sel.quantidade,
      };
    });

    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("registrar_pagamento_comanda", {
        p_comanda_id:          comanda.id,
        p_valor:               subtotalItens,
        p_metodo:              metodoItens,
        p_registrado_por:      usuarioId,
        p_estabelecimento_id:  comanda.estabelecimento_id,
        p_itens:               itensPayload,
      });
      if (error) throw new Error(error.message);
      toast.success("Pagamento de itens registrado!");
      onSuccess();
      if (data?.fechada) {
        handleClose(false);
        toast.success("Comanda quitada e fechada!");
      } else {
        setItensSelecionados({});
        setMetodoItens(null);
        setTela("escolha");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="p-0 border-0 bg-transparent shadow-none max-w-lg">
        <div className="bg-[#050505] border border-white/10 rounded-[3rem] w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">

          {/* Cabeçalho */}
          <div className="p-8 border-b border-white/5 bg-white/[0.02] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                <IconReceipt className="w-6 h-6 text-[#a3e635]" />
              </div>
              <div>
                <h2 className="text-xl font-black text-white tracking-tighter">Fechar Conta</h2>
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Divisão de Pagamento</p>
              </div>
            </div>
            <button onClick={() => handleClose(false)} className="p-2 text-zinc-600 hover:text-white transition-colors">
              <IconX className="w-6 h-6" />
            </button>
          </div>

          <div className="p-8 space-y-6 overflow-y-auto">

            {/* Resumo financeiro */}
            <div className="bg-[#111] rounded-[2rem] p-6 border border-white/5">
              <div className="flex justify-between items-start mb-6">
                <span className="text-[10px] font-black text-zinc-600 uppercase tracking-widest">Total da Comanda</span>
                <span className="text-xl font-black text-white">{formatBRL(valorTotal)}</span>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-[9px] font-black text-[#a3e635] uppercase tracking-widest mb-1">Pago</p>
                  <p className="text-lg font-black text-[#a3e635]">{formatBRL(valorPago)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[9px] font-black text-red-400 uppercase tracking-widest mb-1">Restante</p>
                  <p className="text-3xl font-black text-red-400 tracking-tighter">{formatBRL(valorRestante)}</p>
                </div>
              </div>
              {comanda.status_pagamento === "parcial" && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-white/5 text-zinc-400">Pagamento Parcial</span>
                </div>
              )}
              {fechada && (
                <div className="mt-4 pt-4 border-t border-white/5">
                  <span className="text-[9px] font-black uppercase tracking-widest px-3 py-1 rounded-full bg-[#a3e635]/10 text-[#a3e635]">Comanda Quitada</span>
                </div>
              )}
            </div>

            {/* Histórico de pagamentos */}
            {pagamentos.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-600">Pagamentos Realizados</p>
                <div className="rounded-[1.5rem] border border-white/5 divide-y divide-white/5 overflow-hidden">
                  {pagamentos.map((p) => (
                    <div key={p.id} className="flex items-center justify-between px-5 py-3 bg-white/[0.02]">
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-zinc-300">{metodoLabel(p.metodo)}</span>
                        <span className="text-[10px] text-zinc-600">
                          {new Date(p.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <span className="text-sm font-black text-white">{formatBRL(Number(p.valor))}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── TELA: Escolha ── */}
            {tela === "escolha" && !fechada && (
              <div className="grid gap-4">
                <button
                  onClick={() => setTela("dividir_pagamento")}
                  className="flex items-center justify-between p-6 rounded-[2.5rem] bg-white/[0.03] border border-white/5 hover:border-[#a3e635]/40 transition-all group"
                >
                  <div className="flex items-center gap-4 text-left">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-[#a3e635] transition-colors">
                      <IconDollar className="w-5 h-5 text-zinc-400 group-hover:text-black" />
                    </div>
                    <div>
                      <p className="text-lg font-black text-white tracking-tight">Valor Parcial</p>
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Lançar valor manual</p>
                    </div>
                  </div>
                  <IconChevronRight className="w-5 h-5 text-zinc-700" />
                </button>

                <button
                  onClick={() => setTela("dividir_itens")}
                  disabled={itensRestantes.length === 0}
                  className="flex items-center justify-between p-6 rounded-[2.5rem] bg-white/[0.03] border border-white/5 hover:border-[#a3e635]/40 transition-all group disabled:opacity-40 disabled:pointer-events-none"
                >
                  <div className="flex items-center gap-4 text-left">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center group-hover:bg-[#a3e635] transition-colors">
                      <IconReceipt className="w-5 h-5 text-zinc-400 group-hover:text-black" />
                    </div>
                    <div>
                      <p className="text-lg font-black text-white tracking-tight">Dividir por Itens</p>
                      <p className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Selecionar produtos</p>
                    </div>
                  </div>
                  <IconChevronRight className="w-5 h-5 text-zinc-700" />
                </button>
              </div>
            )}

            {/* ── TELA: Pagamento Parcial ── */}
            {tela === "dividir_pagamento" && (
              <div className="space-y-6">
                <button onClick={() => setTela("escolha")} className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest">
                  <IconArrowLeft className="w-3 h-3" /> Voltar
                </button>

                <div className="space-y-3">
                  <LabelOS>Quanto deseja pagar agora?</LabelOS>
                  <div className="relative">
                    <span className="absolute left-6 top-1/2 -translate-y-1/2 text-zinc-600 font-black text-2xl">R$</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0.01"
                      step="0.01"
                      max={valorRestante}
                      placeholder="0,00"
                      value={valorInput}
                      onChange={(e) => setValorInput(e.target.value)}
                      autoFocus
                      className="w-full bg-white/[0.02] border border-white/10 h-24 rounded-[2rem] pl-16 pr-6 text-4xl font-black text-[#a3e635] focus:border-[#a3e635] focus:outline-none transition-all"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setValorInput((valorRestante / 2).toFixed(2))}
                      className="py-3 bg-white/5 rounded-2xl text-[10px] font-black text-zinc-400 uppercase tracking-widest border border-white/5 hover:bg-white/10 transition-all"
                    >
                      Meio a Meio
                    </button>
                    <button
                      onClick={() => setValorInput(valorRestante.toFixed(2))}
                      className="py-3 bg-white/5 rounded-2xl text-[10px] font-black text-zinc-400 uppercase tracking-widest border border-white/5 hover:bg-white/10 transition-all"
                    >
                      Valor Total
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <LabelOS>Forma de Pagamento</LabelOS>
                  <div className="grid grid-cols-2 gap-3">
                    {METODOS.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        onClick={() => setMetodoPagamento(value)}
                        className={`flex items-center gap-3 p-4 rounded-2xl border font-black text-sm transition-all ${
                          metodoPagamento === value
                            ? "bg-[#a3e635] border-[#a3e635] text-black"
                            : "bg-white/[0.02] border-white/10 text-zinc-400 hover:border-white/20"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {taxaValorParcial > 0 && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-red-400">Taxa {metodoPagamento === "credito" ? `crédito (${taxaCredito}%)` : `débito (${taxaDebito}%)`}</span>
                    <span className="text-sm font-black text-red-400">- {formatBRL(taxaValorParcial)}</span>
                  </div>
                )}

                <ButtonPremium
                  className="w-full h-16 text-sm"
                  disabled={loading || !valorInput || !metodoPagamento}
                  onClick={confirmarPagamento}
                >
                  {loading ? "Registrando..." : "Confirmar Pagamento"}
                </ButtonPremium>
              </div>
            )}

            {/* ── TELA: Dividir por Itens ── */}
            {tela === "dividir_itens" && (
              <div className="space-y-6">
                <button onClick={() => setTela("escolha")} className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest">
                  <IconArrowLeft className="w-3 h-3" /> Voltar
                </button>

                <div className="space-y-3">
                  <LabelOS>Selecione os itens para fechar</LabelOS>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {itensRestantes.map((item) => {
                      const qty = itensSelecionados[item.id]?.quantidade ?? 0;
                      return (
                        <div key={item.id} className="flex items-center p-4 rounded-3xl bg-white/[0.02] border border-white/5 gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-white truncate">{item.nome_produto}</p>
                            <p className="text-[10px] font-black text-zinc-500 uppercase mt-1">
                              {formatBRL(Number(item.preco_unitario))}
                              {item.quantidade_ja_paga > 0 && (
                                <span className="ml-2 text-[#a3e635]">já pago: {item.quantidade_ja_paga}</span>
                              )}
                            </p>
                          </div>
                          <div className="flex items-center bg-black border border-white/10 rounded-full p-1 shrink-0">
                            <button onClick={() => ajustarItem(item.id, -1, item.quantidade_restante)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 text-zinc-500">
                              <IconMinus className="w-3 h-3" />
                            </button>
                            <span className="w-8 text-center font-black text-white text-xs">{qty}</span>
                            <button onClick={() => ajustarItem(item.id, 1, item.quantidade_restante)} className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 text-[#a3e635]">
                              <IconPlus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {subtotalItens > 0 && (
                  <div className="bg-[#a3e635] rounded-[2.5rem] p-8 text-black flex items-center justify-between">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest opacity-60 mb-1">Subtotal Selecionado</p>
                      <p className="text-3xl font-black tracking-tighter leading-none">{formatBRL(subtotalItens)}</p>
                    </div>
                    <button
                      onClick={() => setTela("confirmar_itens")}
                      className="w-12 h-12 rounded-full bg-black flex items-center justify-center shadow-xl hover:scale-110 transition-transform"
                    >
                      <IconArrowRight className="w-6 h-6 text-[#a3e635]" />
                    </button>
                  </div>
                )}

                {subtotalItens === 0 && (
                  <ButtonPremium
                    variant="outline"
                    className="w-full h-14"
                    disabled={Object.keys(itensSelecionados).length === 0}
                    onClick={() => setTela("confirmar_itens")}
                  >
                    Pagar Itens Selecionados
                  </ButtonPremium>
                )}
              </div>
            )}

            {/* ── TELA: Confirmar pagamento de itens ── */}
            {tela === "confirmar_itens" && (
              <div className="space-y-6">
                <button onClick={() => setTela("dividir_itens")} className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-[10px] font-black uppercase tracking-widest">
                  <IconArrowLeft className="w-3 h-3" /> Voltar
                </button>

                <div className="rounded-[2rem] border border-white/5 divide-y divide-white/5 overflow-hidden">
                  {Object.entries(itensSelecionados).map(([itemId, sel]) => {
                    const item = itensRestantes.find((i) => i.id === itemId);
                    if (!item) return null;
                    return (
                      <div key={itemId} className="flex justify-between items-center px-5 py-3 bg-white/[0.02]">
                        <span className="text-sm font-bold text-zinc-300 truncate mr-2">{item.nome_produto} ×{sel.quantidade}</span>
                        <span className="text-sm font-black text-white shrink-0">{formatBRL(Number(item.preco_unitario) * sel.quantidade)}</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-between items-center px-5 py-4 bg-white/[0.04]">
                    <span className="text-sm font-black text-white uppercase tracking-widest">Total</span>
                    <span className="text-xl font-black text-[#a3e635]">{formatBRL(subtotalItens)}</span>
                  </div>
                </div>

                <div className="space-y-3">
                  <LabelOS>Forma de Pagamento</LabelOS>
                  <div className="grid grid-cols-2 gap-3">
                    {METODOS.map(({ value, label, Icon }) => (
                      <button
                        key={value}
                        onClick={() => setMetodoItens(value)}
                        className={`flex items-center gap-3 p-4 rounded-2xl border font-black text-sm transition-all ${
                          metodoItens === value
                            ? "bg-[#a3e635] border-[#a3e635] text-black"
                            : "bg-white/[0.02] border-white/10 text-zinc-400 hover:border-white/20"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {taxaValorItens > 0 && (
                  <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 flex justify-between items-center">
                    <span className="text-[10px] font-black uppercase tracking-widest text-red-400">Taxa {metodoItens === "credito" ? `crédito (${taxaCredito}%)` : `débito (${taxaDebito}%)`}</span>
                    <span className="text-sm font-black text-red-400">- {formatBRL(taxaValorItens)}</span>
                  </div>
                )}

                <ButtonPremium
                  className="w-full h-16 text-sm"
                  disabled={loading || !metodoItens}
                  onClick={confirmarPagamentoItens}
                >
                  {loading ? "Registrando..." : "Confirmar Pagamento"}
                </ButtonPremium>
              </div>
            )}

          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
