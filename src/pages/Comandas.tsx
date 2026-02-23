import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, User, Clock,
  UtensilsCrossed, ChevronDown, Filter, Receipt,
} from "lucide-react";
import { format } from "date-fns";
import { useSidebarState } from "@/contexts/SidebarStateContext";

// ── Helpers ───────────────────────────────────────────────────────────────
function fmt(val: number) {
  return `R$ ${Number(val).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// ── Status Badge ──────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: string }) {
  const { collapsed } = useSidebarState();

  if (status === "aberta") {
    return (
      <span className="inline-flex items-center shrink-0 rounded-full border border-lime-400/20 bg-lime-400/10 px-2.5 py-0.5 text-xs font-bold text-lime-400 uppercase tracking-wide">
        <span className="h-1.5 w-1.5 rounded-full bg-lime-400 animate-pulse shrink-0" />
        {collapsed && <span className="ml-1.5">Aberta</span>}
      </span>
    );
  }
  // Para fechadas, não renderiza badge nenhum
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
      className="group relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-zinc-800 bg-zinc-900/50 p-5 backdrop-blur-xl transition-all hover:bg-zinc-900 hover:border-zinc-700 hover:shadow-2xl cursor-pointer"
    >
      <div className="flex items-start justify-between mb-4 gap-2 min-w-0">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className={`flex h-10 w-10 items-center justify-center rounded-full shrink-0 ${isAberta ? "bg-lime-400 text-black" : "bg-zinc-800 text-zinc-500"}`}>
            <Receipt className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-bold text-white leading-none truncate">{titulo}</h3>
            <p className="text-xs text-zinc-500 mt-1">#{data.numero_diario || data.numero}</p>
          </div>
        </div>
        <StatusBadge status={data.status} />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between border-t border-zinc-800/50 pt-3">
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 min-w-0">
            <User className="h-3 w-3 shrink-0" />
            <span className="truncate">{responsavel}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 shrink-0">
            <Clock className="h-3 w-3" />
            <span>{format(new Date(data.created_at), "HH:mm")}</span>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2">
          <span className="text-xs font-medium text-zinc-400 uppercase">Total</span>
          <span className={`text-lg font-bold ${isAberta ? "text-white" : "text-zinc-500"}`}>
            {fmt(Number(data.valor_total))}
          </span>
        </div>
      </div>
    </div>
  );
}


// ── Main ──────────────────────────────────────────────────────────────────
export default function Comandas() {
  const { usuario, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalValue, setModalValue] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [activeTab, setActiveTab] = useState("abertas");

  // ── Queries ──────────────────────────────────────────────────────────────
  const { data: estabelecimento } = useQuery({
    queryKey: ["estabelecimento", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("*")
        .eq("id", usuario!.estabelecimento_id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: usuarios = [] } = useQuery({
    queryKey: ["usuarios", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome, tipo")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true);
      if (error) throw error;
      return data;
    },
  });

  const { data: comandas = [], isLoading } = useQuery({
    queryKey: ["comandas", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // ── Realtime ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    const channel = supabase
      .channel("comandas-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas", filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}` },
        () => queryClient.invalidateQueries({ queryKey: ["comandas", usuario.estabelecimento_id] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "comanda_itens" },
        () => queryClient.invalidateQueries({ queryKey: ["comandas", usuario.estabelecimento_id] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, queryClient]);

  // ── Mutation ──────────────────────────────────────────────────────────────
  const criarMutation = useMutation({
    mutationFn: async (extra?: { numero_mesa?: string; nome_cliente?: string }) => {
      const { data: maxRow } = await supabase
        .from("comandas")
        .select("numero")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("numero", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextNumero = (maxRow?.numero ?? 0) + 1;
      const { data, error } = await supabase
        .from("comandas")
        .insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          numero: nextNumero,
          criada_por: usuario!.id,
          numero_mesa: extra?.numero_mesa ?? null,
          nome_cliente: extra?.nome_cliente ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      navigate(`/comandas/${data.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const estilo = estabelecimento?.estilo_comanda ?? "numero_sequencial";
  const momento = estabelecimento?.momento_identificacao ?? "antes";

  const handleNova = () => {
    if (estilo === "numero_sequencial" || momento === "depois") {
      criarMutation.mutate({});
    } else {
      setModalValue("");
      setModalOpen(true);
    }
  };

  const handleModalConfirm = () => {
    if (!modalValue.trim()) {
      toast.error(estilo === "numero_mesa" ? "Informe o número da mesa" : "Informe o nome do cliente");
      return;
    }
    setModalOpen(false);
    if (estilo === "numero_mesa") {
      criarMutation.mutate({ numero_mesa: modalValue.trim() });
    } else {
      criarMutation.mutate({ nome_cliente: modalValue.trim() });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-lime-400 border-t-transparent" />
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const nomeMap = new Map(usuarios.map((u) => [u.id, u.nome]));
  const atendentes = usuarios.filter((u) => u.id !== usuario.id);

  const applyFilter = (list: typeof comandas) => {
    if (filtro === "todas") return list;
    if (filtro === "minhas") return list.filter((c) => c.criada_por === usuario.id);
    return list.filter((c) => c.criada_por === filtro);
  };

  const abertas = applyFilter(comandas.filter((c) => c.status === "aberta"));
  const fechadas = applyFilter(comandas.filter((c) => c.status === "fechada" || c.status === "cancelada"));
  const listaAtual = activeTab === "abertas" ? abertas : fechadas;
  const totalAbertas = abertas.reduce((acc, curr) => acc + Number(curr.valor_total), 0);

  return (
    <div className="min-h-screen bg-[#09090b] p-4 font-sans text-zinc-100 sm:p-6 lg:p-8 selection:bg-lime-400 selection:text-black">
      <div className="mx-auto max-w-[1400px]">

        {/* Header */}
        <header className="mb-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-3xl font-bold leading-tight text-white">Comandas</h1>
              <p className="text-xs text-zinc-500">Gestão de pedidos e mesas</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-3 rounded-full border border-zinc-800 bg-zinc-900/50 px-5 py-2.5 backdrop-blur-sm">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-lime-400 animate-pulse" />
                <span className="text-xs font-medium text-zinc-400 uppercase tracking-wider">Em Aberto</span>
              </div>
              <div className="h-4 w-[1px] bg-zinc-800" />
              <span className="text-sm font-bold text-white">{fmt(totalAbertas)}</span>
            </div>

            <button
              onClick={handleNova}
              disabled={criarMutation.isPending}
              className="flex items-center gap-2 rounded-full bg-lime-400 px-6 py-3 text-sm font-bold text-black shadow-[0_0_20px_rgba(163,230,53,0.3)] hover:bg-lime-300 hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100"
            >
              {criarMutation.isPending ? (
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-black border-t-transparent" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
              Nova Comanda
            </button>
          </div>
        </header>

        {/* Toolbar */}
        <div className="sticky top-4 z-20 mb-8 flex flex-col gap-4 rounded-[2rem] border border-zinc-800 bg-zinc-900/80 p-2 backdrop-blur-xl md:flex-row md:items-center md:justify-between shadow-2xl">
          <div className="flex rounded-[1.5rem] bg-black/40 p-1.5">
            <button
              onClick={() => setActiveTab("abertas")}
              className={`relative rounded-[1.2rem] px-6 py-2.5 text-sm font-bold transition-all ${activeTab === "abertas" ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"}`}
            >
              Abertas <span className="ml-1 opacity-60">({abertas.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("fechadas")}
              className={`relative rounded-[1.2rem] px-6 py-2.5 text-sm font-bold transition-all ${activeTab === "fechadas" ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"}`}
            >
              Fechadas <span className="ml-1 opacity-60">({fechadas.length})</span>
            </button>
          </div>

          <div className="relative px-2">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-zinc-500" />
              <select
                value={filtro}
                onChange={(e) => setFiltro(e.target.value)}
                className="bg-transparent text-sm font-medium text-zinc-300 focus:outline-none cursor-pointer appearance-none pr-8"
              >
                <option value="todas" className="bg-zinc-900">Todos os atendentes</option>
                <option value="minhas" className="bg-zinc-900">Minhas comandas</option>
                {atendentes.map((u) => (
                  <option key={u.id} value={u.id} className="bg-zinc-900">{u.nome}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 h-4 w-4 text-zinc-500 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-40 rounded-[2rem] border border-zinc-800 bg-zinc-900/50 animate-pulse" />
            ))}
          </div>
        ) : listaAtual.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-zinc-900 border border-zinc-800">
              <UtensilsCrossed className="h-8 w-8 text-zinc-600" />
            </div>
            <h3 className="text-xl font-bold text-white">Nenhuma comanda encontrada</h3>
            <p className="text-zinc-500">Não há comandas {activeTab} com este filtro.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {listaAtual.map((comanda) => (
              <ComandaCard
                key={comanda.id}
                data={comanda}
                onClick={() => navigate(`/comandas/${comanda.id}`)}
                responsavel={nomeMap.get(comanda.criada_por) ?? "—"}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">
              {estilo === "numero_mesa" ? "Número da Mesa" : "Nome do Cliente"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleModalConfirm(); }} className="space-y-6 pt-4">
            <Input
              value={modalValue}
              onChange={(e) => setModalValue(e.target.value)}
              placeholder={estilo === "numero_mesa" ? "Ex: 12" : "Ex: João da Silva"}
              autoFocus
              required
              className="h-14 rounded-2xl border-zinc-800 bg-zinc-900 px-4 text-lg text-white placeholder:text-zinc-600 focus-visible:ring-lime-400"
            />
            <button
              type="submit"
              disabled={criarMutation.isPending}
              className="w-full rounded-xl bg-lime-400 py-4 text-base font-bold text-black hover:bg-lime-300 disabled:opacity-50 transition-colors"
            >
              {criarMutation.isPending ? "Criando..." : "Confirmar e Abrir"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
