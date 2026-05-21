import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Clock, AlertTriangle, UtensilsCrossed, Receipt, History, Search, Filter,
  Pencil, Trash2, CreditCard, MoreVertical, Lock, Sparkles,
} from "lucide-react";
import { format } from "date-fns";
import { useSidebarState } from "@/contexts/SidebarStateContext";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { useCheckPermissao } from "@/hooks/useCheckPermissao";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import { usePlano } from "@/hooks/usePlano";
import { formatBRL } from "@/utils/format";
import { UsageBadge } from "@/components/UsageBadge";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import MapaMesas from "@/components/comandas/MapaMesas";

// ── Helpers ───────────────────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Status Badge ──────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const { collapsed } = useSidebarState();

  if (status === "aberta") {
    return (
      <span className="inline-flex items-center shrink-0 rounded-full border border-orange-400/20 bg-orange-400/10 px-2.5 py-0.5 text-xs font-bold text-orange-400 uppercase tracking-wide">
        <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse shrink-0" />
        <span className="ml-1.5">Aberta</span>
      </span>
    );
  }
  return null;
}

// ── Comanda Card ──────────────────────────────────────────────────────────
function ComandaCard({ data, onClick, responsavel }: { data: any; onClick: () => void; responsavel: string }) {
  const isAberta = data.status === "aberta";
  const titulo = data.nome_cliente
    ? data.nome_cliente
    : data.numero_mesa
      ? `Mesa ${data.numero_mesa}`
      : `Comanda #${data.numero}`;

  return (
    <div
      onClick={onClick}
      className="group relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-border bg-card/50 p-5 backdrop-blur-xl transition-all hover:bg-card hover:border-border hover:shadow-2xl cursor-pointer"
    >
      <div>
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">{titulo}</h3>
          <StatusBadge status={data.status} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{responsavel}</p>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <div>
          <p className="text-xs text-muted-foreground">
            <Clock className="mr-1 inline-block h-3 w-3" />
            {isAberta
              ? `Aberta ${format(new Date(data.created_at), "HH:mm")}`
              : data.closed_at
              ? `Fechada ${format(new Date(data.closed_at), "dd/MM/yy HH:mm")}`
              : `Fechada`}
          </p>
          {!isAberta && (data as any).tempo_producao_segundos != null && (
            <p className="text-xs text-muted-foreground mt-0.5">
              Produção: {(() => {
                const s = (data as any).tempo_producao_segundos;
                const h = Math.floor(s / 3600);
                const m = Math.floor((s % 3600) / 60);
                if (h > 0) return `${h}h${m.toString().padStart(2, "0")}m`;
                return `${m}min`;
              })()}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end">
          {!isAberta && Number(data.desconto_manual ?? 0) > 0 && (
            <span className="text-[10px] font-medium text-orange-400">
              Desc. manual: -{fmt(Number(data.desconto_manual))}
            </span>
          )}
          <p className="text-sm font-medium text-foreground">{fmt(data.valor_total)}</p>
        </div>
      </div>
    </div>
  );
}

// ── Component ───────────────────────────────────────────────────────────────
export default function Comandas() {
  const { session, usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();
  const [isNewComandaDialogOpen, setIsNewComandaDialogOpen] = useState(false);
  const [dialogValue, setDialogValue] = useState("");
  const [filter, setFilter] = useState<"abertas">("abertas");
  const navigate = useNavigate();
  const { collapsed } = useSidebarState();
  const checkPermissao = useCheckPermissao();
  const { podeCriar } = useLimitePlano();
  const { temAcesso } = usePlano();
  const podeAlteracoes = temAcesso("alteracoes");
  const { data: caixaAtivo, isLoading: loadingCaixa } = useCaixaAtivo();
  const [caixaAlertOpen, setCaixaAlertOpen] = useState(false);
  const [hybridTab, setHybridTab] = useState<"mesas" | "balcao">("mesas");
  const [hybridNewOpen, setHybridNewOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<"comandas" | "historico">("comandas");
  const [historicoSearch, setHistoricoSearch] = useState("");
  const [historicoFormaPag, setHistoricoFormaPag] = useState<string>("todas");
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [changePagOpen, setChangePagOpen] = useState<string | null>(null);
  const [novaForma, setNovaForma] = useState<string>("");

  // Fetch estabelecimento config
  const { data: estabConfig } = useQuery({
    queryKey: ["estabelecimento-config", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("estilo_comanda, momento_identificacao, total_mesas, sub_modo_balcao")
        .eq("id", estabelecimentoAtivoId!)
        .single();
      if (error) throw error;
      return data as { estilo_comanda: string; momento_identificacao: string; total_mesas: number; sub_modo_balcao: string };
    },
  });

  const estilo = estabConfig?.estilo_comanda ?? "numero_sequencial";
  const momento = estabConfig?.momento_identificacao ?? "antes";
  const totalMesas = estabConfig?.total_mesas ?? 0;
  const subModoBalcao = estabConfig?.sub_modo_balcao ?? "numero_sequencial";
  const isModoMesa = estilo === "numero_mesa" && totalMesas > 0;
  const isModoHibrido = estilo === "hibrido" && totalMesas > 0;

  const needsDialogBefore = estilo !== "numero_sequencial" && estilo !== "hibrido" && momento === "antes" && !isModoMesa;
  const dialogLabel = estilo === "numero_mesa" ? "Número da Mesa" : "Nome do Cliente";
  const dialogPlaceholder = estilo === "numero_mesa" ? "Ex: 12" : "Ex: João da Silva";

  // Sempre busca todas as abertas para o totalizador
  const { data: todasAbertas } = useQuery({
    queryKey: ["comandas-abertas", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoAtivoId)
        .eq("status", "aberta")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Query de listagem
  const { data: comandas, isLoading } = useQuery({
    queryKey: ["comandas", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoAtivoId)
        .eq("status", "aberta")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Count comandas this month for plan limits
  const { data: comandasDoMes = 0 } = useQuery({
    queryKey: ["comandas-count-mes", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const { count, error } = await supabase
        .from("comandas")
        .select("id", { count: "exact", head: true })
        .eq("estabelecimento_id", estabelecimentoAtivoId)
        .gte("created_at", firstDay);
      if (error) throw error;
      return count ?? 0;
    },
  });

  // Fetch atendentes (responsáveis)
  const { data: atendentes } = useQuery({
    queryKey: ["atendentes", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome")
        .eq("estabelecimento_id", estabelecimentoAtivoId);
      if (error) throw error;
      return data;
    },
  });

  // Realtime subscription
  useEffect(() => {
    if (!estabelecimentoAtivoId) return;
    const channel = supabase
      .channel("comandas-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas", filter: `estabelecimento_id=eq.${estabelecimentoAtivoId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["comandas", estabelecimentoAtivoId] });
        queryClient.invalidateQueries({ queryKey: ["comandas-abertas", estabelecimentoAtivoId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comanda_itens" }, () => {
        queryClient.invalidateQueries({ queryKey: ["comandas", estabelecimentoAtivoId] });
        queryClient.invalidateQueries({ queryKey: ["comandas-abertas", estabelecimentoAtivoId] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [estabelecimentoAtivoId, queryClient]);

  // Histórico query — comandas fechadas
  const { data: historicoComandas, isLoading: loadingHistorico } = useQuery({
    queryKey: ["comandas-historico", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId && activeSection === "historico",
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("status", "fechada")
        .order("closed_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });

  // Formas de pagamento únicas do histórico
  const formasPagamentoUnicas = useMemo(() => {
    if (!historicoComandas) return [];
    const formas = new Set<string>();
    historicoComandas.forEach(c => {
      if (c.forma_pagamento) formas.add(c.forma_pagamento);
    });
    return Array.from(formas).sort();
  }, [historicoComandas]);

  // Filtro do histórico
  const historicoFiltrado = useMemo(() => {
    if (!historicoComandas) return [];
    let filtered = historicoComandas;
    if (historicoSearch.trim()) {
      const s = historicoSearch.toLowerCase().trim();
      filtered = filtered.filter(c =>
        (c.nome_cliente && c.nome_cliente.toLowerCase().includes(s)) ||
        (c.numero_mesa && `mesa ${c.numero_mesa}`.toLowerCase().includes(s)) ||
        `comanda #${c.numero}`.toLowerCase().includes(s) ||
        `#${c.numero_diario}`.includes(s)
      );
    }
    if (historicoFormaPag !== "todas") {
      filtered = filtered.filter(c => c.forma_pagamento === historicoFormaPag);
    }
    return filtered;
  }, [historicoComandas, historicoSearch, historicoFormaPag]);


  function handleNovaComanda() {
    if (!checkPermissao("comandas", "criar")) return;
    if (!podeCriar("max_comandas_mes", comandasDoMes)) return;
    if (!caixaAtivo) {
      setCaixaAlertOpen(true);
      return;
    }
    if (needsDialogBefore) {
      setDialogValue("");
      setIsNewComandaDialogOpen(true);
    } else {
      navigate("/comandas/nova");
    }
  }

  // Handle hybrid "Nova" — go directly based on active tab
  function handleNovaHibrido() {
    if (!checkPermissao("comandas", "criar")) return;
    if (!caixaAtivo) {
      setCaixaAlertOpen(true);
      return;
    }
    if (hybridTab === "mesas") {
      handleNovaMesa();
    } else {
      handleNovaBalcao();
    }
  }

  // Handle hybrid balcão creation
  function handleNovaBalcao() {
    setHybridNewOpen(false);
    if (subModoBalcao === "nome_cliente" && momento === "antes") {
      setDialogValue("");
      setIsNewComandaDialogOpen(true);
    } else {
      navigate("/comandas/nova");
    }
  }

  // Handle hybrid mesa selection — switch to mesas tab
  function handleNovaMesa() {
    setHybridNewOpen(false);
    setHybridTab("mesas");
  }

  // Handle dialog submit (modo "antes")
  function handleDialogSubmit() {
    const val = dialogValue.trim();
    if (!val) {
      toast.error(estilo === "numero_mesa" ? "Informe o numero da mesa" : "Informe o nome do cliente");
      return;
    }
    setIsNewComandaDialogOpen(false);
    setDialogValue("");
    const state = estilo === "numero_mesa"
      ? { numero_mesa: val }
      : { nome_cliente: val };
    navigate("/comandas/nova", { state });
  }

  function handleOpenComanda(id: string) {
    navigate(`/comandas/${id}`);
  }

  // ── Ações em comandas fechadas ──
  async function handleExcluirComanda(comandaId: string) {
    if (!checkPermissao("comandas", "excluir")) return;
    if (!usuario || !estabId) return;
    try {
      const { error } = await supabase.rpc("excluir_comanda" as any, {
        p_comanda_id: comandaId,
        p_usuario_id: usuario.id,
        p_estabelecimento_id: estabId,
      });
      if (error) throw error;
      toast.success("Comanda excluída! Acesse Alterações para desfazer.");
      queryClient.invalidateQueries({ queryKey: ["comandas-historico"] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      queryClient.invalidateQueries({ queryKey: ["comandas-abertas"] });
      queryClient.invalidateQueries({ queryKey: ["alteracoes"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao excluir comanda");
    }
    setDeleteConfirmId(null);
  }

  async function handleAlterarPagamento(comandaId: string) {
    if (!checkPermissao("comandas", "alterar_pagamento")) return;
    if (!novaForma || !estabId) return;
    try {
      const comanda = historicoComandas?.find(c => c.id === comandaId);
      const formaAnterior = comanda?.forma_pagamento ?? "";

      const { error } = await supabase.rpc("alterar_forma_pagamento_comanda" as any, {
        p_comanda_id: comandaId,
        p_nova_forma: novaForma,
        p_estabelecimento_id: estabId,
      });
      if (error) throw error;

      if (usuario) {
        await supabase.from("alteracoes").insert({
          estabelecimento_id: estabId,
          usuario_id: usuario.id,
          tipo_acao: "alterar_pagamento",
          entidade_tipo: "comanda",
          entidade_id: comandaId,
          descricao: `Pagamento da comanda #${comanda?.numero ?? ""} alterado de ${formaAnterior} para ${novaForma}`,
          dados_anteriores: { forma_pagamento: formaAnterior },
          dados_novos: { forma_pagamento: novaForma },
        });
      }

      toast.success("Forma de pagamento alterada!");
      queryClient.invalidateQueries({ queryKey: ["comandas-historico"] });
      queryClient.invalidateQueries({ queryKey: ["alteracoes"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao alterar pagamento");
    }
    setChangePagOpen(null);
    setNovaForma("");
  }

  async function handleReabrirComanda(comandaId: string) {
    if (!checkPermissao("comandas", "reabrir")) return;
    if (!usuario || !estabId) return;
    try {
      const comanda = historicoComandas?.find(c => c.id === comandaId);

      const { error } = await supabase.rpc("desfazer_fechamento_comanda" as any, {
        p_comanda_id: comandaId,
        p_usuario_id: usuario.id,
        p_estabelecimento_id: estabId,
      });
      if (error) throw error;

      await supabase.from("alteracoes").insert({
        estabelecimento_id: estabId,
        usuario_id: usuario.id,
        tipo_acao: "fechar_comanda",
        entidade_tipo: "comanda",
        entidade_id: comandaId,
        descricao: `Fechamento da comanda #${comanda?.numero ?? ""} desfeito para edição`,
        dados_anteriores: { forma_pagamento: comanda?.forma_pagamento, valor_total: comanda?.valor_total },
      });

      toast.success("Comanda reaberta para edição!");
      queryClient.invalidateQueries({ queryKey: ["comandas-historico"] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      queryClient.invalidateQueries({ queryKey: ["comandas-abertas"] });
      queryClient.invalidateQueries({ queryKey: ["alteracoes"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao reabrir comanda");
    }
  }

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  if (!session) {
    return <Navigate to="/login" />;
  }

  const comandasMesa = comandas?.filter(c => !!c.numero_mesa) ?? [];
  const comandasBalcao = comandas?.filter(c => !c.numero_mesa) ?? [];

  return (
    <div className="flex min-h-full flex-col gap-4 p-6 relative">
      
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="text-muted-foreground">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="text-xl font-bold text-foreground">Comandas</h1>
          <UsageBadge chave="comandas_mes" className="ml-3" />
        </div>

        {/* Nova button: hidden in historico and pure mesa mode */}
        {activeSection === "comandas" && !isModoMesa && !(isModoHibrido && hybridTab === "mesas") && (
          <div className="flex items-center gap-2">
            <button
              data-tour="nova-comanda"
              onClick={isModoHibrido ? handleNovaHibrido : handleNovaComanda}
              className="group flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-orange-600"
            >
              <Plus className="h-4 w-4" />
              {collapsed && <span>Nova</span>}
            </button>
          </div>
        )}
      </div>

      {/* Section switcher — always visible */}
      <div className="flex items-center gap-2 overflow-x-auto">
        {/* Hybrid sub-tabs */}
        {isModoHibrido && activeSection === "comandas" && (
          <>
            <button
              onClick={() => { setActiveSection("comandas"); setHybridTab("mesas"); }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all hover:bg-muted whitespace-nowrap ${hybridTab === "mesas" ? "bg-muted text-foreground" : "text-muted-foreground"}`}
            >
              Mesas
            </button>
            <button
              onClick={() => { setActiveSection("comandas"); setHybridTab("balcao"); }}
              className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all hover:bg-muted whitespace-nowrap ${hybridTab === "balcao" ? "bg-muted text-foreground" : "text-muted-foreground"}`}
            >
              Balcão
            </button>
          </>
        )}

        {/* Non-hybrid, non-mesa filter */}
        {!isModoMesa && !isModoHibrido && activeSection === "comandas" && (
          <button
            onClick={() => setActiveSection("comandas")}
            className="rounded-lg px-3 py-1.5 text-sm font-medium bg-muted text-foreground whitespace-nowrap"
          >
            Abertas
          </button>
        )}

        {/* Mesa mode label */}
        {isModoMesa && activeSection === "comandas" && (
          <button className="rounded-lg px-3 py-1.5 text-sm font-medium bg-muted text-foreground whitespace-nowrap">
            Mesas
          </button>
        )}

        {/* Divider */}
        <div className="h-5 w-px bg-border mx-1 shrink-0" />

        {/* Histórico tab */}
        <button
          onClick={() => setActiveSection(activeSection === "historico" ? "comandas" : "historico")}
          className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-all hover:bg-muted whitespace-nowrap flex items-center gap-1.5 ${activeSection === "historico" ? "bg-muted text-foreground" : "text-muted-foreground"}`}
        >
          <History className="h-3.5 w-3.5" />
          Histórico
        </button>
      </div>

      {/* Content area */}
      {activeSection === "historico" ? (
        <div className="flex flex-col gap-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Pesquisar cliente, mesa ou número..."
                value={historicoSearch}
                onChange={e => setHistoricoSearch(e.target.value)}
                className="pl-9 bg-card border-border text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <Select value={historicoFormaPag} onValueChange={setHistoricoFormaPag}>
              <SelectTrigger className="w-full sm:w-48 bg-card border-border text-foreground">
                <div className="flex items-center gap-2">
                  <Filter className="h-3.5 w-3.5 text-muted-foreground" />
                  <SelectValue placeholder="Filtrar por forma de pagamento" />
                </div>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas as formas de pagamento</SelectItem>
                {formasPagamentoUnicas.map(fp => (
                  <SelectItem key={fp} value={fp} className="capitalize">
                    {fp.charAt(0).toUpperCase() + fp.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Results */}
          <div className="grid gap-3">
            {loadingHistorico ? (
              <p className="text-sm text-muted-foreground text-center py-8">Carregando histórico...</p>
            ) : historicoFiltrado.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3">
                <History className="h-10 w-10 text-muted-foreground/50" />
                <p className="text-sm text-muted-foreground text-center">
                  {historicoSearch || historicoFormaPag !== "todas"
                    ? "Nenhuma comanda encontrada com os filtros aplicados."
                    : "Nenhuma comanda fechada ainda."}
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-muted-foreground font-medium">
                  {historicoFiltrado.length} comanda{historicoFiltrado.length !== 1 ? "s" : ""} encontrada{historicoFiltrado.length !== 1 ? "s" : ""}
                </p>
                {historicoFiltrado.map(comanda => (
                  <div
                    key={comanda.id}
                    className="relative rounded-2xl border border-border bg-card/50 p-4 transition-all hover:bg-card hover:border-border"
                  >
                    <div className="cursor-pointer" onClick={() => handleOpenComanda(comanda.id)}>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <h3 className="text-sm font-semibold text-foreground truncate">
                            {comanda.nome_cliente
                              ? comanda.nome_cliente
                              : comanda.numero_mesa
                                ? `Mesa ${comanda.numero_mesa}`
                                : `Comanda #${comanda.numero}`}
                          </h3>
                          {comanda.forma_pagamento && (
                            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground capitalize">
                              {comanda.forma_pagamento}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          {Number(comanda.desconto_manual ?? 0) > 0 && (
                            <span className="text-[10px] font-medium text-orange-400">
                              -{fmt(Number(comanda.desconto_manual))}
                            </span>
                          )}
                          <p className="text-sm font-bold text-foreground">{fmt(comanda.valor_total)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 mt-1">
                        <p className="text-xs text-muted-foreground">
                          {comanda.closed_at
                            ? format(new Date(comanda.closed_at), "dd/MM/yy HH:mm")
                            : format(new Date(comanda.created_at), "dd/MM/yy HH:mm")}
                        </p>
                        <p className="text-xs text-muted-foreground/70">
                          {atendentes?.find(a => a.id === comanda.criada_por)?.nome ?? ""}
                        </p>
                      </div>
                    </div>
                    {/* Action buttons - stacked below on mobile */}
                    <div className="flex items-center gap-1 mt-3 pt-3 border-t border-border">
                          <button
                            onClick={() => handleReabrirComanda(comanda.id)}
                            className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs text-muted-foreground hover:text-orange-400 hover:bg-muted transition-all"
                            title="Editar (reabrir)"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Editar</span>
                          </button>
                          <button
                            onClick={() => { setChangePagOpen(comanda.id); setNovaForma(""); }}
                            className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs text-muted-foreground hover:text-amber-400 hover:bg-muted transition-all"
                            title="Alterar pagamento"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Pagamento</span>
                          </button>
                          <button
                            onClick={() => setDeleteConfirmId(comanda.id)}
                            className="flex-1 flex items-center justify-center gap-1.5 h-8 rounded-lg text-xs text-muted-foreground hover:text-red-400 hover:bg-muted transition-all"
                            title="Excluir"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span className="sm:hidden">Excluir</span>
                          </button>
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      ) : isModoHibrido ? (
        hybridTab === "mesas" ? (
          <MapaMesas
            totalMesas={totalMesas}
            comandas={comandasMesa}
            onCaixaFechado={() => setCaixaAlertOpen(true)}
          />
        ) : (
          <div className="grid gap-4" data-tour="lista-comandas">
            {isLoading ? (
              <p>Carregando...</p>
            ) : comandasBalcao.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhuma comanda de balcão aberta.</p>
            ) : (
              comandasBalcao.map((comanda) => (
                <ComandaCard
                  key={comanda.id}
                  data={comanda}
                  responsavel={
                    atendentes?.find((a) => a.id === comanda.criada_por)?.nome ?? "Responsável não identificado"
                  }
                  onClick={() => handleOpenComanda(comanda.id)}
                />
              ))
            )}
          </div>
        )
      ) : isModoMesa ? (
        <MapaMesas
          totalMesas={totalMesas}
          comandas={comandas ?? []}
          onCaixaFechado={() => setCaixaAlertOpen(true)}
        />
      ) : (
        <div className="grid gap-4" data-tour="lista-comandas">
          {isLoading ? (
            <p>Carregando...</p>
          ) : (
            comandas?.map((comanda) => (
              <ComandaCard
                key={comanda.id}
                data={comanda}
                responsavel={
                  atendentes?.find((atendente) => atendente.id === comanda.criada_por)?.nome ?? "Responsável não identificado"
                }
                onClick={() => handleOpenComanda(comanda.id)}
              />
            ))
          )}
        </div>
      )}

      {/* Modal caixa fechado */}
      <AlertDialog open={caixaAlertOpen} onOpenChange={setCaixaAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              Caixa fechado
            </AlertDialogTitle>
            <AlertDialogDescription>
              O caixa está fechado. Abra o caixa antes de criar uma comanda.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-col sm:flex-row gap-2">
            <AlertDialogAction onClick={() => { setCaixaAlertOpen(false); navigate("/caixa"); }}>
              Abrir Caixa
            </AlertDialogAction>
            <AlertDialogAction onClick={() => setCaixaAlertOpen(false)}>
              Fechar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog de identificação "antes" */}
      <Dialog open={isNewComandaDialogOpen} onOpenChange={setIsNewComandaDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isModoHibrido ? "Nome do Cliente" : dialogLabel}</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleDialogSubmit(); }} className="space-y-4">
            <Input
              placeholder={isModoHibrido ? "Ex: João da Silva" : dialogPlaceholder}
              value={dialogValue}
              onChange={(e) => setDialogValue(e.target.value)}
              autoFocus
              required
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 px-4 py-2 text-sm font-medium text-white transition-all hover:bg-orange-600"
            >
              Criar Comanda
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog seleção híbrido: Mesa ou Balcão */}
      <Dialog open={hybridNewOpen} onOpenChange={setHybridNewOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova Comanda</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={handleNovaMesa}
              className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card/50 p-6 transition-all hover:border-orange-500/40 hover:bg-orange-500/5 cursor-pointer"
            >
              <UtensilsCrossed className="h-6 w-6 text-orange-400" />
              <span className="text-sm font-bold text-foreground">Mesa</span>
              <span className="text-[10px] text-muted-foreground text-center">Selecionar mesa no mapa</span>
            </button>
            <button
              onClick={handleNovaBalcao}
              className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card/50 p-6 transition-all hover:border-orange-500/40 hover:bg-orange-500/5 cursor-pointer"
            >
              <Receipt className="h-6 w-6 text-orange-400" />
              <span className="text-sm font-bold text-foreground">Balcão</span>
              <span className="text-[10px] text-muted-foreground text-center">Comanda avulsa</span>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog excluir comanda */}
      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-400" />
              Excluir comanda?
            </AlertDialogTitle>
            <AlertDialogDescription>
              A comanda será excluída e os dados financeiros serão revertidos. Você poderá desfazer essa ação na aba de Alterações.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirmId && handleExcluirComanda(deleteConfirmId)}
              className="bg-red-500 text-white hover:bg-red-600 font-bold"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog alterar pagamento */}
      <Dialog open={!!changePagOpen} onOpenChange={() => setChangePagOpen(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Alterar forma de pagamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Select value={novaForma} onValueChange={setNovaForma}>
              <SelectTrigger className="bg-card border-border text-foreground">
                <SelectValue placeholder="Selecionar forma" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dinheiro">Dinheiro</SelectItem>
                <SelectItem value="credito">Crédito</SelectItem>
                <SelectItem value="debito">Débito</SelectItem>
                <SelectItem value="pix">PIX</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setChangePagOpen(null)}
              className="px-4 py-2 rounded-xl border border-border text-sm text-foreground hover:bg-muted transition-all"
            >
              Cancelar
            </button>
            <button
              onClick={() => changePagOpen && handleAlterarPagamento(changePagOpen)}
              disabled={!novaForma}
              className="px-4 py-2 rounded-xl bg-orange-500 text-sm font-medium text-white hover:bg-orange-600 transition-all disabled:opacity-50"
            >
              Salvar
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
