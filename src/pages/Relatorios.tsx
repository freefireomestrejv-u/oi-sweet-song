import { useState, useEffect } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  ArrowLeft, BarChart3, Users, ShoppingBag, CreditCard, Wallet,
  Lock, TrendingUp, TrendingDown, CheckCircle2, ChevronDown, ChevronRight,
  Package,
} from "lucide-react";
import { format } from "date-fns";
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

const today = format(new Date(), "yyyy-MM-dd");

const FORMA_LABEL: Record<string, string> = {
  dinheiro: "Dinheiro",
  credito: "Crédito",
  debito: "Débito",
  pix: "PIX",
  outros: "Outros",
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
function MetricBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border p-3 text-center space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-base font-bold text-foreground leading-tight">{value}</p>
    </div>
  );
}

function DiferencaBadgeCaixa({ dif }: { dif: number | null }) {
  if (dif === null) return null;
  if (dif === 0)
    return (
      <Badge className="flex items-center gap-1 bg-[hsl(142,71%,45%)] text-white border-transparent shrink-0">
        <CheckCircle2 className="h-3 w-3" /> Conferido
      </Badge>
    );
  if (dif > 0)
    return (
      <Badge className="flex items-center gap-1 bg-[hsl(45,93%,47%)] text-[hsl(45,93%,10%)] border-transparent shrink-0">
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
      className="rounded-lg border cursor-pointer hover:bg-muted/30 transition-colors"
      onClick={() => setExpanded((v) => !v)}
    >
      {/* Collapsed row */}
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

      {/* Expanded details */}
      {expanded && (
        <div className="px-4 pb-4 space-y-3" onClick={(e) => e.stopPropagation()}>
          <Separator />
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            <span className="text-muted-foreground">Aberto por</span>
            <span className="text-right font-medium text-foreground">{cx.nome_aberto_por ?? "—"}</span>
            <span className="text-muted-foreground">Abertura</span>
            <span className="text-right text-foreground">
              {format(new Date(cx.aberto_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
            </span>
          </div>
          <Separator />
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
          <Separator />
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

// ── main component ─────────────────────────────────────────
export default function Relatorios() {
  const { usuario, loading } = useAuth();

  const [dataInicio, setDataInicio] = useState(today);
  const [dataFim, setDataFim] = useState(today);
  const [filtroUsuarioId, setFiltroUsuarioId] = useState<string>("todos");
  const [isLoading, setIsLoading] = useState(false);
  const [gerado, setGerado] = useState(false);

  const [usuarios, setUsuarios] = useState<UsuarioFiltro[]>([]);
  const [resumo, setResumo] = useState<Resumo | null>(null);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [atendentes, setAtendentes] = useState<Atendente[]>([]);
  const [caixas, setCaixas] = useState<CaixaRelatorio[]>([]);

  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    supabase
      .from("usuarios")
      .select("id, nome, tipo")
      .eq("estabelecimento_id", usuario.estabelecimento_id)
      .eq("ativo", true)
      .order("nome")
      .then(({ data }) => {
        if (data) setUsuarios(data as UsuarioFiltro[]);
      });
  }, [usuario?.estabelecimento_id]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PremiumLoader />
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;

  const handleGerar = async () => {
    if (!dataInicio || !dataFim) { toast.error("Informe o período completo."); return; }
    if (dataInicio > dataFim) { toast.error("A data inicial não pode ser posterior à data final."); return; }

    const usuarioIdParam = filtroUsuarioId === "todos" ? null : filtroUsuarioId;

    setIsLoading(true);
    try {
      const [r1, r2, r3, r4, r5] = await Promise.all([
        supabase.rpc("get_relatorio_resumo", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_pagamentos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_produtos", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_atendentes", { p_data_inicio: dataInicio, p_data_fim: dataFim, p_usuario_id: usuarioIdParam }),
        supabase.rpc("get_relatorio_caixa", { p_data_inicio: dataInicio, p_data_fim: dataFim }),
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
      ? format(new Date(dataInicio + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })
      : `${format(new Date(dataInicio + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })} até ${format(new Date(dataFim + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })}`;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Relatórios</h1>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-6">

        {/* ─── Projeções (acesso rápido) ─── */}
        <div className="space-y-3">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest px-1">Projeções</p>
          <Link to="/projecao-estoque" className="block">
            <Card className="hover:bg-muted/30 transition-colors cursor-pointer border-primary/20">
              <CardContent className="pt-4 pb-4 px-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                    <Package className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Projeção por Estoque</p>
                    <p className="text-xs text-muted-foreground">Capacidade máxima individual de cada produto</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </div>
              </CardContent>
            </Card>
          </Link>
          <Link to="/mix-ideal" className="block">
            <Card className="hover:bg-muted/30 transition-colors cursor-pointer border-primary/20">
              <CardContent className="pt-4 pb-4 px-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10 shrink-0">
                    <BarChart3 className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-foreground">Mix Ideal de Produção</p>
                    <p className="text-xs text-muted-foreground">Otimize o lucro respeitando estoque compartilhado</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>

        {/* ─── Filtro de período ─── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Período
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">Data inicial</label>
                <input
                  type="date"
                  value={dataInicio}
                  onChange={(e) => setDataInicio(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">Data final</label>
                <input
                  type="date"
                  value={dataFim}
                  onChange={(e) => setDataFim(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>
            </div>
            {usuarios.length > 0 && (
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground font-medium">Filtrar por atendente</label>
                <Select value={filtroUsuarioId} onValueChange={setFiltroUsuarioId}>
                  <SelectTrigger className="w-full">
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
            <Button className="w-full" onClick={handleGerar} disabled={isLoading}>
              {isLoading ? "Gerando..." : "Gerar Relatório"}
            </Button>
          </CardContent>
        </Card>

        {/* ─── Resultados ─── */}
        {gerado && resumo && (
          <>
            <p className="text-xs text-muted-foreground text-center">
              Período: <strong>{periodoLabel}</strong>
            </p>

            {/* 1. Resumo Geral */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-primary" />
                  Resumo Geral
                </CardTitle>
              </CardHeader>
              <CardContent>
                {resumo.qtd_comandas === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-2">
                    Nenhuma comanda fechada no período.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <MetricBox label="Total Faturado" value={fmt(resumo.total_faturado)} />
                    <MetricBox label="Comandas" value={String(resumo.qtd_comandas)} />
                    <MetricBox label="Ticket Médio" value={fmt(resumo.ticket_medio)} />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. Pagamentos */}
            {pagamentos.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    Formas de Pagamento
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {pagamentos.map((p) => (
                    <div key={p.forma_pagamento} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground">
                          {FORMA_LABEL[p.forma_pagamento] ?? p.forma_pagamento}
                        </span>
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground text-xs">{fmtPercent(p.percentual)}</span>
                          <span className="font-semibold text-foreground">{fmt(p.total)}</span>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${p.percentual}%` }} />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* 3. Produtos Mais Vendidos */}
            {produtos.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4 text-primary" />
                    Produtos Mais Vendidos
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-[1fr_auto_auto] gap-x-4 text-xs text-muted-foreground font-medium mb-2">
                    <span>Produto</span>
                    <span className="text-right">Qtd</span>
                    <span className="text-right">Total</span>
                  </div>
                  <Separator />
                  {produtos.map((p, i) => (
                    <div key={p.nome_produto} className="grid grid-cols-[1fr_auto_auto] gap-x-4 py-2 text-sm items-center">
                      <span className="text-foreground flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}.</span>
                        {p.nome_produto}
                      </span>
                      <span className="text-right text-muted-foreground">{p.quantidade_total}</span>
                      <span className="text-right font-medium text-foreground">{fmt(p.total_faturado)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* 4. Performance por Atendente */}
            {atendentes.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Users className="h-4 w-4 text-primary" />
                    Performance por Atendente
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-[1fr_3.5rem_5.5rem_5.5rem] gap-x-2 text-xs text-muted-foreground font-medium mb-2">
                    <span>Atendente</span>
                    <span className="text-right">Cmd</span>
                    <span className="text-right">Ticket</span>
                    <span className="text-right">Total</span>
                  </div>
                  <Separator />
                  {atendentes.map((a) => (
                    <div key={a.nome} className="grid grid-cols-[1fr_3.5rem_5.5rem_5.5rem] gap-x-2 py-2 text-sm items-center">
                      <span className="text-foreground truncate">{a.nome}</span>
                      <span className="text-right text-muted-foreground">{a.qtd_comandas}</span>
                      <span className="text-right text-muted-foreground">{fmt(a.ticket_medio)}</span>
                      <span className="text-right font-semibold text-foreground">{fmt(a.total_vendido)}</span>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* 5. Caixas no Período */}
            {caixas.length > 0 && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Wallet className="h-4 w-4 text-primary" />
                    Caixas Fechados no Período
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {caixas.map((cx) => (
                    <CaixaCard key={cx.id} cx={cx} />
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
