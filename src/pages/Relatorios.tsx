import { useState, useEffect } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft, BarChart3, Users, ShoppingBag, CreditCard, Wallet,
  Lock, TrendingUp, TrendingDown, CheckCircle2, ChevronDown, ChevronRight,
  Package, X, CalendarDays,
} from "lucide-react";
import { format, subDays, startOfMonth } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { getCicloAtual } from "@/utils/cicloFinanceiro";
import { ptBR } from "date-fns/locale";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatBRL } from "@/utils/format";

// ── helpers ────────────────────────────────────────────────
const fmt = formatBRL;

function fmtPercent(val: number) {
  return `${Number(val).toFixed(1)}%`;
}

const toYMD = (d: Date) => format(d, "yyyy-MM-dd");
const today = toYMD(getDataBrasilia());

type FiltroRapido = "hoje" | "este_mes" | "7dias" | "30dias" | "personalizado";

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  credito: "Crédito",
  debito: "Débito",
  pix: "PIX",
  fiado: "Fiado",
  outros: "Outros",
};

type ComandaPorForma = {
  id: string;
  numero: number;
  nome_cliente: string | null;
  valor: number;
  data: string;
};

// ── types ──────────────────────────────────────────────────
type Resumo = { total_faturado: number; qtd_comandas: number; ticket_medio: number };
type Pagamento = { forma_pagamento: string; total: number; percentual: number };
type Produto = { nome_produto: string; quantidade_total: number; total_faturado: number };
type Atendente = { nome: string; qtd_comandas: number; total_vendido: number; ticket_medio: number };
type UsuarioFiltro = { id: string; nome: string; tipo: string };
type CaixaRelatorio = {
  id: string;
  aberto_em: string;
  fechado_em: string;
  valor_inicial: number;
  total_dinheiro: number;
  total_credito: number;
  total_debito: number;
  total_pix: number;
  total_geral: number;
  diferenca_dinheiro: number | null;
  valor_contado_dinheiro: number | null;
  nome_aberto_por: string | null;
  nome_fechado_por: string | null;
};

// ── sub-components ─────────────────────────────────────────
function DiferencaBadgeCaixa({ dif }: { dif: number | null }) {
  if (dif === null) return null;
  if (dif === 0)
    return (
      <Badge className="flex items-center gap-1 bg-success text-success-foreground border-transparent shrink-0">
        <CheckCircle2 className="h-3 w-3" /> Conferido
      </Badge>
    );
  if (dif > 0)
    return (
      <Badge className="flex items-center gap-1 bg-warning text-warning-foreground border-transparent shrink-0">
        <TrendingUp className="h-3 w-3" /> +{fmt(dif)}
      </Badge>
    );
  return (
    <Badge variant="destructive" className="flex items-center gap-1 shrink-0">
      <TrendingDown className="h-3 w-3" /> {fmt(dif)}
    </Badge>
  );
}

function CaixaCard({ cx }: { cx: CaixaRelatorio }) {
  const [expanded, setExpanded] = useState(false);
  const dif = cx.diferenca_dinheiro;
  const esperado = cx.valor_inicial + cx.total_dinheiro;

  return (
    <div
      className="rounded-2xl border border-white/5 bg-[#141414] cursor-pointer hover:border-white/10 transition-colors"
      onClick={() => setExpanded((v) => !v)}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground">
            {format(new Date(cx.fechado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
          </p>
          {cx.nome_fechado_por && (
            <p className="text-xs text-muted-foreground">Fechado por {cx.nome_fechado_por}</p>
          )}
        </div>
        <DiferencaBadgeCaixa dif={dif} />
        {expanded ? (
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        ) : (
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        )}
      </div>

      {expanded && (
        <div className="px-4 pb-4 space-y-3" onClick={(e) => e.stopPropagation()}>
          <Separator className="bg-white/5" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Aberto por</span>
            <span className="text-right font-medium text-foreground">{cx.nome_aberto_por ?? "—"}</span>
            <span className="text-muted-foreground">Abertura</span>
            <span className="text-right text-foreground">
              {format(new Date(cx.aberto_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
            </span>
          </div>
          <Separator className="bg-white/5" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Fundo inicial</span>
            <span className="text-right font-medium text-foreground">{fmt(cx.valor_inicial)}</span>
            <span className="text-muted-foreground">Dinheiro</span>
            <span className="text-right text-foreground">{fmt(cx.total_dinheiro)}</span>
            <span className="text-muted-foreground">Crédito</span>
            <span className="text-right text-foreground">{fmt(cx.total_credito)}</span>
            <span className="text-muted-foreground">Débito</span>
            <span className="text-right text-foreground">{fmt(cx.total_debito)}</span>
            <span className="text-muted-foreground">PIX</span>
            <span className="text-right text-foreground">{fmt(cx.total_pix)}</span>
            <span className="text-muted-foreground font-semibold">Total Geral</span>
            <span className="text-right font-bold text-foreground">{fmt(cx.total_geral)}</span>
          </div>
          <Separator className="bg-white/5" />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Esperado em caixa</span>
            <span className="text-right font-medium text-foreground">{fmt(esperado)}</span>
            {cx.valor_contado_dinheiro != null && (
              <>
                <span className="text-muted-foreground">Valor contado</span>
                <span className="text-right text-foreground">{fmt(cx.valor_contado_dinheiro)}</span>
              </>
            )}
            {dif != null && (
              <>
                <span className="text-muted-foreground font-semibold">Diferença</span>
                <span
                  className={`text-right font-bold ${
                    dif < 0
                      ? "text-destructive"
                      : dif > 0
                      ? "text-[hsl(45,93%,35%)]"
                      : "text-[hsl(142,71%,35%)]"
                  }`}
                >
                  {dif >= 0 ? "+" : ""}{fmt(dif)}
                </span>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── types for modal ────────────────────────────────────────
type ProdutoResumo = { nome: string; quantidade: number; total: number };

// ── Modal for payment method drill-down ───────────────────
function PagamentoModal({
  open,
  onClose,
  pagamento,
  estabelecimentoId,
  dataInicio,
  dataFim,
}: {
  open: boolean;
  onClose: () => void;
  pagamento: Pagamento;
  estabelecimentoId: string;
  dataInicio: string;
  dataFim: string;
}) {
  const [comandas, setComandas] = useState<ComandaPorForma[]>([]);
  const [produtos, setProdutos] = useState<ProdutoResumo[]>([]);
  const [totalItens, setTotalItens] = useState(0);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<"itens" | "comandas">("itens");
  const [comandaExpandida, setComandaExpandida] = useState<string | null>(null);
  const [itensComanda, setItensComanda] = useState<Record<string, { nome: string; qtd: number; subtotal: number }[]>>({});

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setSubTab("itens");
    setComandaExpandida(null);

    const fetchData = async () => {
      try {
        const { data: pagData } = await supabase
          .from("pagamentos")
          .select("valor, criado_em, comanda_id, comanda:comandas!pagamentos_comanda_fkey(numero, nome_cliente)")
          .eq("estabelecimento_id", estabelecimentoId)
          .eq("metodo", pagamento.forma_pagamento)
          .gte("criado_em", dataInicio + "T00:00:00")
          .lte("criado_em", dataFim + "T23:59:59")
          .order("criado_em", { ascending: false })
          .limit(200);

        const cmdList: ComandaPorForma[] = (pagData ?? []).map((d: any) => ({
          id: d.comanda_id,
          numero: d.comanda?.numero ?? 0,
          nome_cliente: d.comanda?.nome_cliente ?? null,
          valor: Number(d.valor),
          data: d.criado_em,
        }));
        setComandas(cmdList);

        const comandaIds = [...new Set(cmdList.map((c) => c.id))];
        if (comandaIds.length > 0) {
          const { data: itensData } = await supabase
            .from("comanda_itens")
            .select("nome_produto, quantidade, subtotal, comanda_id")
            .in("comanda_id", comandaIds);

          if (itensData) {
            const map = new Map<string, ProdutoResumo>();
            let total = 0;
            const porComanda: Record<string, { nome: string; qtd: number; subtotal: number }[]> = {};
            for (const item of itensData) {
              const qty = Number(item.quantidade);
              total += qty;
              const existing = map.get(item.nome_produto);
              if (existing) {
                existing.quantidade += qty;
                existing.total += Number(item.subtotal);
              } else {
                map.set(item.nome_produto, { nome: item.nome_produto, quantidade: qty, total: Number(item.subtotal) });
              }
              if (!porComanda[item.comanda_id]) porComanda[item.comanda_id] = [];
              porComanda[item.comanda_id].push({ nome: item.nome_produto, qtd: qty, subtotal: Number(item.subtotal) });
            }
            setTotalItens(total);
            setProdutos(Array.from(map.values()).sort((a, b) => b.total - a.total));
            setItensComanda(porComanda);
          }
        } else {
          setProdutos([]);
          setTotalItens(0);
          setItensComanda({});
        }
      } catch (err) {
        console.error("Erro ao buscar dados:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [open, estabelecimentoId, pagamento.forma_pagamento, dataInicio, dataFim]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-[#0a0a0a] border border-white/10 rounded-t-[2rem] sm:rounded-[2rem] w-full sm:max-w-lg max-h-[92vh] overflow-hidden flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-6 border-b border-white/5 bg-[#141414] shrink-0">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                <Wallet className="h-5 w-5 text-[#a3e635]" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-white tracking-tight">
                  {FORMA_LABEL[pagamento.forma_pagamento] ?? pagamento.forma_pagamento}
                </h2>
                <p className="text-xs font-medium text-zinc-500">
                  {fmt(pagamento.total)} — {fmtPercent(pagamento.percentual)} do total
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-2 text-zinc-500 hover:text-white transition-colors rounded-full hover:bg-white/5">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex gap-2">
            {([
              { id: "itens" as const, label: "Itens", Icon: Package },
              { id: "comandas" as const, label: "Comandas", Icon: CreditCard },
            ]).map(({ id, label, Icon }) => (
              <button key={id} onClick={() => { setSubTab(id); setComandaExpandida(null); }}
                className={`flex-1 px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                  subTab === id
                    ? "bg-[#a3e635] text-zinc-950"
                    : "bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10 border border-white/5"
                }`}>
                <Icon className="h-3.5 w-3.5" />
                {label}
                {id === "itens" && totalItens > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${subTab === id ? "bg-zinc-950/20" : "bg-white/10"}`}>
                    {totalItens}
                  </span>
                )}
                {id === "comandas" && comandas.length > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${subTab === id ? "bg-zinc-950/20" : "bg-white/10"}`}>
                    {comandas.length}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : subTab === "itens" ? (
            <div className="space-y-3">
              {produtos.length === 0 ? (
                <div className="text-center py-10">
                  <Package className="h-10 w-10 text-zinc-700 mx-auto mb-3" />
                  <p className="text-sm text-zinc-500 font-medium">Nenhum item encontrado.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="rounded-2xl border border-white/5 bg-[#141414] p-4 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Produtos</p>
                      <p className="text-xl font-extrabold text-white">{produtos.length}</p>
                    </div>
                    <div className="rounded-2xl border border-white/5 bg-[#141414] p-4 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Unidades</p>
                      <p className="text-xl font-extrabold text-[#a3e635]">{totalItens}</p>
                    </div>
                  </div>

                  {produtos.map((p, i) => (
                    <div key={p.nome} className="flex items-center justify-between gap-3 rounded-2xl border border-white/5 bg-[#141414] p-4 hover:border-white/10 transition-colors">
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-xs text-zinc-600 font-bold w-5 shrink-0">{i + 1}.</span>
                        <span className="text-sm font-bold text-white truncate">{p.nome}</span>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <span className="text-xs font-bold text-zinc-500 bg-white/5 px-2 py-1 rounded-lg">{p.quantidade} un</span>
                        <span className="text-sm font-extrabold text-white w-24 text-right">{fmt(p.total)}</span>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {comandas.length === 0 ? (
                <div className="text-center py-10">
                  <CreditCard className="h-10 w-10 text-zinc-700 mx-auto mb-3" />
                  <p className="text-sm text-zinc-500 font-medium">Nenhuma comanda encontrada.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    <div className="rounded-2xl border border-white/5 bg-[#141414] p-4 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Comandas</p>
                      <p className="text-xl font-extrabold text-white">{comandas.length}</p>
                    </div>
                    <div className="rounded-2xl border border-white/5 bg-[#141414] p-4 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Total</p>
                      <p className="text-xl font-extrabold text-[#a3e635]">{fmt(pagamento.total)}</p>
                    </div>
                  </div>

                  {comandas.map((c, i) => {
                    const isExpanded = comandaExpandida === `${c.id}-${i}`;
                    const cItens = itensComanda[c.id] ?? [];
                    return (
                      <div key={`${c.id}-${i}`} className="rounded-2xl border border-border bg-card overflow-hidden hover:border-primary/30 transition-colors">
                        <button
                          onClick={() => setComandaExpandida(isExpanded ? null : `${c.id}-${i}`)}
                          className="w-full flex items-center justify-between gap-3 p-4 text-left"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-foreground truncate">
                              #{c.numero}{c.nome_cliente ? ` — ${c.nome_cliente}` : ""}
                            </p>
                            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">
                              {format(new Date(c.data), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-extrabold text-white">{fmt(c.valor)}</span>
                            {isExpanded
                              ? <ChevronDown className="h-4 w-4 text-zinc-500" />
                              : <ChevronRight className="h-4 w-4 text-zinc-500" />
                            }
                          </div>
                        </button>

                        {isExpanded && cItens.length > 0 && (
                          <div className="px-4 pb-4 pt-0 border-t border-white/5">
                            <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-2 mt-3">Itens da comanda</p>
                            <div className="space-y-1.5">
                              {cItens.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between text-xs bg-black/30 rounded-xl px-3 py-2">
                                  <span className="text-zinc-300 truncate flex-1">{item.nome}</span>
                                  <div className="flex items-center gap-3 shrink-0 ml-2">
                                    <span className="text-zinc-600 font-bold">{item.qtd}x</span>
                                    <span className="text-white font-bold w-20 text-right">{fmt(item.subtotal)}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {isExpanded && cItens.length === 0 && (
                          <div className="px-4 pb-4 pt-0 border-t border-white/5">
                            <p className="text-xs text-zinc-600 mt-3">Sem itens detalhados.</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Clickable card for payment method ─────────────────────
function PagamentoCardDrilldown({
  pagamento,
  estabelecimentoId,
  dataInicio,
  dataFim,
}: {
  pagamento: Pagamento;
  estabelecimentoId: string;
  dataInicio: string;
  dataFim: string;
}) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div className="space-y-2">
        <div
          className="flex items-center justify-between text-sm cursor-pointer hover:bg-white/5 rounded-xl px-3 py-2.5 -mx-1 transition-colors"
          onClick={() => setModalOpen(true)}
        >
          <span className="font-semibold text-white flex items-center gap-2">
            <ChevronRight className="h-3.5 w-3.5 text-zinc-500" />
            {FORMA_LABEL[pagamento.forma_pagamento] ?? pagamento.forma_pagamento}
          </span>
          <div className="flex items-center gap-3">
            <span className="text-zinc-500 text-xs font-bold">{fmtPercent(pagamento.percentual)}</span>
            <span className="font-extrabold text-white">{fmt(pagamento.total)}</span>
          </div>
        </div>
        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden mx-2">
          <div className="h-full rounded-full bg-[#a3e635]" style={{ width: `${pagamento.percentual}%` }} />
        </div>
      </div>

      <PagamentoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        pagamento={pagamento}
        estabelecimentoId={estabelecimentoId}
        dataInicio={dataInicio}
        dataFim={dataFim}
      />
    </>
  );
}

// ── FILTROS config ─────────────────────────────────────────
const FILTROS: { key: FiltroRapido; label: string }[] = [
  { key: "hoje", label: "Hoje" },
  { key: "este_mes", label: "Este mês" },
  { key: "7dias", label: "7 dias" },
  { key: "30dias", label: "30 dias" },
  { key: "personalizado", label: "Personalizado" },
];

// ── Atendente expandable section ───────────────────────────
function AtendenteSection({ atendentes }: { atendentes: Atendente[] }) {
  const [expandido, setExpandido] = useState<string | null>(null);

  return (
    <div className="rounded-[2rem] border border-white/5 bg-[#141414] p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
          <Users className="h-4 w-4 text-[#a3e635]" />
        </div>
        <h2 className="text-base font-extrabold text-white tracking-tight">Performance por Atendente</h2>
      </div>
      <div className="space-y-2">
        {atendentes.map((a) => {
          const isOpen = expandido === a.nome;
          return (
            <div key={a.nome} className="rounded-2xl border border-white/5 bg-black/30 overflow-hidden hover:border-white/10 transition-colors">
              <button
                onClick={() => setExpandido(isOpen ? null : a.nome)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span className="text-sm font-bold text-white truncate flex items-center gap-2">
                  <Users className="h-3.5 w-3.5 text-zinc-500 shrink-0" />
                  {a.nome}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-sm font-extrabold text-white">{fmt(a.total_vendido)}</span>
                  {isOpen
                    ? <ChevronDown className="h-4 w-4 text-zinc-500" />
                    : <ChevronRight className="h-4 w-4 text-zinc-500" />
                  }
                </div>
              </button>
              {isOpen && (
                <div className="px-4 pb-4 pt-0 border-t border-white/5">
                  <div className="grid grid-cols-2 gap-3 mt-3">
                    <div className="rounded-xl bg-[#141414] border border-white/5 p-3 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Comandas</p>
                      <p className="text-lg font-extrabold text-white">{a.qtd_comandas}</p>
                    </div>
                    <div className="rounded-xl bg-[#141414] border border-white/5 p-3 text-center">
                      <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-1">Ticket Médio</p>
                      <p className="text-lg font-extrabold text-[#a3e635]">{fmt(a.ticket_medio)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── main component ─────────────────────────────────────────
export default function Relatorios() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const { temAcesso } = usePlano();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const temFuncionarios = temAcesso("funcionarios");

  const [filtroAtivo, setFiltroAtivo] = useState<FiltroRapido>("hoje");
  const [diaFechamento, setDiaFechamento] = useState(1);
  const cicloDefault = getCicloAtual(diaFechamento);
  const mesInicio = toYMD(cicloDefault.inicio);
  const [dataInicio, setDataInicio] = useState(today);
  const [dataFim, setDataFim] = useState(today);
  const [filtroUsuarioId, setFiltroUsuarioId] = useState<string>("todos");
  const [isLoading, setIsLoading] = useState(false);
  const [gerado, setGerado] = useState(false);
  const [autoLoaded, setAutoLoaded] = useState(false);

  const [usuarios, setUsuarios] = useState<UsuarioFiltro[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [atendentes, setAtendentes] = useState<Atendente[]>([]);
  const [caixas, setCaixas] = useState<CaixaRelatorio[]>([]);

  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    if (temFuncionarios) {
      supabase
        .from("usuarios")
        .select("id, nome, tipo")
        .eq("estabelecimento_id", estabId!)
        .eq("ativo", true)
        .order("nome")
        .then(({ data }) => {
          if (data) setUsuarios(data as UsuarioFiltro[]);
        });
    }
    supabase
      .from("configuracoes_financeiras")
      .select("dia_fechamento")
      .eq("estabelecimento_id", estabId!)
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        const dia = (data as any)?.dia_fechamento ?? 1;
        setDiaFechamento(dia);
      });
  }, [estabId, temFuncionarios]);

  // Auto-load report on mount
  useEffect(() => {
    if (!autoLoaded && estabId) {
      setAutoLoaded(true);
      handleGerar(today, today);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estabId, autoLoaded]);

  // No blocking spinner — ProtectedRoute handles auth
  if (!usuario) return <Navigate to="/login" replace />;

  const handleFiltroRapido = (filtro: FiltroRapido) => {
    setFiltroAtivo(filtro);
    if (filtro === "personalizado") {
      setDataInicio(mesInicio);
      setDataFim(today);
      return;
    }
    let di: string, df: string;
    if (filtro === "hoje") {
      di = today; df = today;
    } else if (filtro === "este_mes") {
      di = toYMD(startOfMonth(getDataBrasilia())); df = today;
    } else if (filtro === "7dias") {
      di = toYMD(subDays(getDataBrasilia(), 6)); df = today;
    } else {
      di = toYMD(subDays(getDataBrasilia(), 29)); df = today;
    }
    setDataInicio(di);
    setDataFim(df);
    handleGerar(di, df);
  };

  const handleGerar = async (inicio?: string, fim?: string) => {
    const di = inicio ?? dataInicio;
    const df = fim ?? dataFim;
    if (!di || !df) { toast.error("Informe o período completo."); return; }
    if (di > df) { toast.error("A data inicial não pode ser posterior à data final."); return; }

    const usuarioIdParam = filtroUsuarioId === "todos" ? null : filtroUsuarioId;

    setIsLoading(true);
    try {
      const [r1, r2, r3, r4, r5] = await Promise.all([
        supabase.rpc("get_relatorio_resumo", { p_data_inicio: di, p_data_fim: df, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: di, p_data_fim: df, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_produtos", { p_data_inicio: di, p_data_fim: df, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_atendentes", { p_data_inicio: di, p_data_fim: df, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_caixa", { p_data_inicio: di, p_data_fim: df }),
      ]);

      if (r1.error) throw r1.error;
      if (r2.error) throw r2.error;
      if (r3.error) throw r3.error;
      if (r4.error) throw r4.error;
      if (r5.error) throw r5.error;

      const resumoRow = (r1.data as any[])?.[0];
      setResumo(
        resumoRow
          ? {
              total_faturado: Number(resumoRow.total_faturado ?? 0),
              qtd_comandas: Number(resumoRow.qtd_comandas ?? 0),
              ticket_medio: Number(resumoRow.ticket_medio ?? 0),
            }
          : { total_faturado: 0, qtd_comandas: 0, ticket_medio: 0 }
      );
      setPagamentos(
        ((r2.data as any[]) ?? []).map((p) => ({
          forma_pagamento: p.forma_pagamento,
          total: Number(p.total),
          percentual: Number(p.percentual),
        }))
      );
      setProdutos(
        ((r3.data as any[]) ?? []).map((p) => ({
          nome_produto: p.nome_produto,
          quantidade_total: Number(p.quantidade_total),
          total_faturado: Number(p.total_faturado),
        }))
      );
      setAtendentes(
        ((r4.data as any[]) ?? []).map((a) => ({
          nome: a.nome,
          qtd_comandas: Number(a.qtd_comandas),
          total_vendido: Number(a.total_vendido),
          ticket_medio: Number(a.ticket_medio),
        }))
      );
      setCaixas(
        ((r5.data as any[]) ?? []).map((c) => ({
          id: c.id,
          aberto_em: c.aberto_em,
          fechado_em: c.fechado_em,
          valor_inicial: Number(c.valor_inicial),
          total_dinheiro: Number(c.total_dinheiro),
          total_credito: Number(c.total_credito),
          total_debito: Number(c.total_debito),
          total_pix: Number(c.total_pix),
          total_geral: Number(c.total_geral),
          diferenca_dinheiro: c.diferenca_dinheiro != null ? Number(c.diferenca_dinheiro) : null,
          valor_contado_dinheiro: c.valor_contado_dinheiro != null ? Number(c.valor_contado_dinheiro) : null,
          nome_aberto_por: c.nome_aberto_por ?? null,
          nome_fechado_por: c.nome_fechado_por ?? null,
        }))
      );
      setGerado(true);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao gerar relatório.");
    } finally {
      setIsLoading(false);
    }
  };

  const periodoLabel =
    dataInicio === dataFim
      ? format(new Date(dataInicio + "T00:00:00"), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })
      : `${format(new Date(dataInicio + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })} até ${format(new Date(dataFim + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })}`;

  const filtroLabel = FILTROS.find(f => f.key === filtroAtivo)?.label ?? "";

  return (
    <div className="min-h-full bg-background relative">

      {/* Header */}
      <header className="border-b border-border px-4 py-3 flex items-center gap-3 bg-background">
        <Link to="/">
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-extrabold text-foreground flex-1 tracking-tight">Relatórios</h1>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8 space-y-5">

        {/* ─── Filtros Horizontais (submenu estilo tabs) ─── */}
        <div className="overflow-x-auto scrollbar-none -mx-4 px-4">
           <div className="flex gap-2 min-w-max">
            {FILTROS.map((f) => (
              <button
                key={f.key}
                onClick={() => handleFiltroRapido(f.key)}
                disabled={isLoading}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  filtroAtivo === f.key
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground hover:bg-accent border border-border"
                } disabled:opacity-50`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Custom date pickers - only for "personalizado" */}
        {filtroAtivo === "personalizado" && (
          <div className="rounded-2xl border border-white/5 bg-[#141414] p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Data inicial</label>
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#a3e635]/30"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Data final</label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-[#a3e635]/30"
                />
              </div>
            </div>
            <button
              onClick={() => handleGerar()}
              disabled={isLoading}
              className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {isLoading ? "Gerando..." : "Gerar Relatório"}
            </button>
          </div>
        )}

        {/* Filtro por atendente — só aparece se o plano suporta funcionários */}
        {temFuncionarios && usuarios.length > 1 && (
          <div className="rounded-2xl border border-white/5 bg-[#141414] p-4">
            <label className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold mb-2 block">Filtrar por atendente</label>
            <Select value={filtroUsuarioId} onValueChange={(val) => {
              setFiltroUsuarioId(val);
              setTimeout(() => {
                const usuarioIdParam = val === "todos" ? null : val;
                setIsLoading(true);
                Promise.all([
                  supabase.rpc("get_relatorio_resumo", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
                  supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
                  supabase.rpc("get_relatorio_produtos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
                  supabase.rpc("get_relatorio_atendentes", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
                  supabase.rpc("get_relatorio_caixa", { p_data_inicio: dataInicio, p_data_fim: dataFim }),
                ]).then(([r1, r2, r3, r4, r5]) => {
                  if (r1.error || r2.error || r3.error || r4.error || r5.error) {
                    toast.error("Erro ao atualizar relatório.");
                    setIsLoading(false);
                    return;
                  }
                  const resumoRow = (r1.data as any[])?.[0];
                  setResumo(resumoRow ? { total_faturado: Number(resumoRow.total_faturado ?? 0), qtd_comandas: Number(resumoRow.qtd_comandas ?? 0), ticket_medio: Number(resumoRow.ticket_medio ?? 0) } : { total_faturado: 0, qtd_comandas: 0, ticket_medio: 0 });
                  setPagamentos(((r2.data as any[]) ?? []).map((p) => ({ forma_pagamento: p.forma_pagamento, total: Number(p.total), percentual: Number(p.percentual) })));
                  setProdutos(((r3.data as any[]) ?? []).map((p) => ({ nome_produto: p.nome_produto, quantidade_total: Number(p.quantidade_total), total_faturado: Number(p.total_faturado) })));
                  setAtendentes(((r4.data as any[]) ?? []).map((a) => ({ nome: a.nome, qtd_comandas: Number(a.qtd_comandas), total_vendido: Number(a.total_vendido), ticket_medio: Number(a.ticket_medio) })));
                  setCaixas(((r5.data as any[]) ?? []).map((c) => ({ id: c.id, aberto_em: c.aberto_em, fechado_em: c.fechado_em, valor_inicial: Number(c.valor_inicial), total_dinheiro: Number(c.total_dinheiro), total_credito: Number(c.total_credito), total_debito: Number(c.total_debito), total_pix: Number(c.total_pix), total_geral: Number(c.total_geral), diferenca_dinheiro: c.diferenca_dinheiro != null ? Number(c.diferenca_dinheiro) : null, valor_contado_dinheiro: c.valor_contado_dinheiro != null ? Number(c.valor_contado_dinheiro) : null, nome_aberto_por: c.nome_aberto_por ?? null, nome_fechado_por: c.nome_fechado_por ?? null })));
                  setIsLoading(false);
                }).catch(() => { toast.error("Erro ao atualizar relatório."); setIsLoading(false); });
              }, 0);
            }}>
              <SelectTrigger className="w-full bg-background border-border text-foreground">
                <SelectValue placeholder="Todos os atendentes" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os atendentes</SelectItem>
                {usuarios.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.nome}
                    {u.tipo === "admin" && (
                      <span className="ml-1 text-xs text-muted-foreground">(admin)</span>
                    )}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* ─── Resultados ─── */}
        {gerado && resumo && (
          <>
            {/* Resumo Geral — Bento Grid */}
            <div className="rounded-[2rem] border border-white/5 bg-[#141414] p-5 space-y-4" data-tour="resumo-vendas">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                  <BarChart3 className="h-4 w-4 text-[#a3e635]" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-white tracking-tight">Resumo Geral</h2>
                  <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold flex items-center gap-1.5">
                    <CalendarDays className="h-3 w-3" />
                    {filtroLabel} — {periodoLabel}
                  </p>
                </div>
              </div>

              {resumo.qtd_comandas === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  Nenhuma comanda fechada no período.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl bg-black/40 border border-white/5 p-4 text-center space-y-1">
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Faturado</p>
                    <p className="text-lg font-extrabold text-[#a3e635] leading-tight">{fmt(resumo.total_faturado)}</p>
                  </div>
                  <div className="rounded-2xl bg-black/40 border border-white/5 p-4 text-center space-y-1">
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Comandas</p>
                    <p className="text-lg font-extrabold text-white leading-tight">{resumo.qtd_comandas}</p>
                  </div>
                  <div className="rounded-2xl bg-black/40 border border-white/5 p-4 text-center space-y-1">
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest font-bold">Ticket Médio</p>
                    <p className="text-lg font-extrabold text-white leading-tight">{fmt(resumo.ticket_medio)}</p>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Pagamentos */}
            {pagamentos.length > 0 && (
              <div className="rounded-[2rem] border border-white/5 bg-[#141414] p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                    <CreditCard className="h-4 w-4 text-[#a3e635]" />
                  </div>
                  <h2 className="text-base font-extrabold text-white tracking-tight">Formas de Pagamento</h2>
                </div>
                <div className="space-y-3">
                  {pagamentos.map((p) => (
                    <PagamentoCardDrilldown
                      key={p.forma_pagamento}
                      pagamento={p}
                      estabelecimentoId={estabId!}
                      dataInicio={dataInicio}
                      dataFim={dataFim}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 3. Produtos Mais Vendidos */}
            {produtos.length > 0 && (
              <div className="rounded-[2rem] border border-white/5 bg-[#141414] p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                    <ShoppingBag className="h-4 w-4 text-[#a3e635]" />
                  </div>
                  <h2 className="text-base font-extrabold text-white tracking-tight">Produtos Mais Vendidos</h2>
                </div>
                <div>
                  <div className="grid grid-cols-[1fr_3rem_7.5rem] gap-x-2 text-[10px] text-muted-foreground uppercase tracking-widest font-bold mb-3 px-1">
                    <span>Produto</span>
                    <span className="text-right">Qtd</span>
                    <span className="text-right">Total</span>
                  </div>
                  {produtos.map((p, i) => (
                    <div key={p.nome_produto} className="grid grid-cols-[1fr_3rem_7.5rem] gap-x-2 py-2.5 text-sm items-center border-t border-white/5 px-1">
                      <span className="text-white flex items-center gap-2 truncate min-w-0">
                        <span className="text-xs text-zinc-600 font-bold w-4 shrink-0">{i + 1}.</span>
                        <span className="truncate font-medium">{p.nome_produto}</span>
                      </span>
                      <span className="text-right text-zinc-500 font-bold whitespace-nowrap">{p.quantidade_total}</span>
                      <span className="text-right font-extrabold text-white whitespace-nowrap">{fmt(p.total_faturado)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 4. Performance por Atendente — só se tem funcionários */}
            {temFuncionarios && atendentes.length > 0 && (
              <AtendenteSection atendentes={atendentes} />
            )}

            {/* 5. Caixas */}
            {caixas.length > 0 && (
              <div className="rounded-[2rem] border border-white/5 bg-[#141414] p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center">
                    <Wallet className="h-4 w-4 text-[#a3e635]" />
                  </div>
                  <h2 className="text-base font-extrabold text-white tracking-tight">Caixas Fechados</h2>
                </div>
                <div className="space-y-2">
                  {caixas.map((cx) => (
                    <CaixaCard key={cx.id} cx={cx} />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
