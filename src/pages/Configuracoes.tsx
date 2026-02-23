import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Settings, Wallet, Save, CheckCircle2 } from "lucide-react";
import AdicionaisConfig from "@/components/configuracoes/AdicionaisConfig";
import CargosConfig from "@/components/configuracoes/CargosConfig";
import UsuariosConfig from "@/components/configuracoes/UsuariosConfig";

// ── Design System ──────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark" }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "outline" }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    outline: "bg-transparent border border-white/10 text-white",
  };
  return (
    <div className={`rounded-[2rem] p-6 lg:p-8 flex flex-col relative overflow-hidden ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "outline" | "ghost"; size?: "default" | "sm" | "icon" }) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = { default: "h-12 px-6 py-2 text-sm", sm: "h-10 px-5 text-xs", icon: "h-10 w-10" };
  const variants = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_15px_rgba(163,230,53,0.2)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
};

const InputOS = ({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input
    className={`flex h-12 w-full rounded-2xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm text-white focus:outline-none focus:border-[#a3e635] focus:ring-1 focus:ring-[#a3e635] transition-all ${className}`}
    {...props}
  />
);

const LabelOS = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <label className={`text-[10px] font-bold uppercase tracking-widest text-zinc-500 mb-2 block ${className}`}>
    {children}
  </label>
);

const MOMENTO_OPTIONS = [
  { value: "antes", label: "Antes de adicionar os itens" },
  { value: "depois", label: "Depois de adicionar os itens" },
];

const MomentoSelect = ({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = MOMENTO_OPTIONS.find((o) => o.value === value) ?? MOMENTO_OPTIONS[0];

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className="flex h-12 w-full items-center justify-between rounded-xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all cursor-pointer disabled:opacity-50"
      >
        <span>{selected.label}</span>
        <svg className={`w-4 h-4 text-zinc-500 transition-transform ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 20 20">
          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 8l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-white/10 bg-[#141414] shadow-xl overflow-hidden">
          {MOMENTO_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`flex w-full items-center px-4 py-3 text-sm font-bold transition-all cursor-pointer ${
                opt.value === value
                  ? "bg-[#a3e635]/10 text-[#a3e635]"
                  : "text-white hover:bg-white/5"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────

export default function Configuracoes() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const [diaFechamento, setDiaFechamento] = useState<string>("1");
  const [savingDia, setSavingDia] = useState(false);

  const { data: estabelecimento, isLoading: loadingEstab } = useQuery({
    queryKey: ["estabelecimento", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("estabelecimentos")
        .select("*")
        .eq("id", usuario!.estabelecimento_id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!usuario) return;
    supabase
      .from("configuracoes_financeiras")
      .select("id, dia_fechamento")
      .eq("estabelecimento_id", usuario.estabelecimento_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setDiaFechamento(String((data as any).dia_fechamento ?? 1));
      });
  }, [usuario]);

  const updateEstabMutation = useMutation({
    mutationFn: async (estilo: string) => {
      const { error } = await supabase
        .from("estabelecimentos")
        .update({ estilo_comanda: estilo })
        .eq("id", usuario!.estabelecimento_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento"] });
      toast.success("Configuração salva com sucesso!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMomentoMutation = useMutation({
    mutationFn: async (momento: string) => {
      const { error } = await (supabase as any)
        .from("estabelecimentos")
        .update({ momento_identificacao: momento })
        .eq("id", usuario!.estabelecimento_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento"] });
      toast.success("Configuração salva com sucesso!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveDiaFechamento = async () => {
    const dia = parseInt(diaFechamento);
    if (isNaN(dia) || dia < 1 || dia > 28) {
      toast.error("O dia deve ser entre 1 e 28.");
      return;
    }
    setSavingDia(true);
    try {
      const { data: existing } = await supabase
        .from("configuracoes_financeiras")
        .select("id")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from("configuracoes_financeiras")
          .update({ dia_fechamento: dia } as any)
          .eq("id", (existing as any).id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("configuracoes_financeiras")
          .insert({ estabelecimento_id: usuario!.estabelecimento_id, dia_fechamento: dia } as any);
        if (error) throw error;
      }
      toast.success("Dia de fecho guardado.");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSavingDia(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center text-zinc-500 font-bold uppercase tracking-widest">
      A Carregar...
    </div>
  );
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] pb-20">

      {/* ── Header ── */}
      <header className="border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 border-white/10 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-white tracking-tight">Definições do Sistema</h1>
          <p className="text-[10px] font-medium text-zinc-500 uppercase tracking-widest mt-0.5">Administração Global</p>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">

        {/* ── Geral & Financeiro ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

          {/* Operação */}
          <CardOS className="flex flex-col h-full justify-between">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20">
                  <Settings className="h-6 w-6 text-[#a3e635]" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white tracking-tight">Operação</h2>
                  <p className="text-xs font-medium text-zinc-500">Configuração de comandas e mesas.</p>
                </div>
              </div>

              {loadingEstab ? (
                <div className="h-12 w-full bg-white/5 rounded-2xl animate-pulse" />
              ) : (
              <div className="space-y-4 bg-black/20 p-5 rounded-[1.5rem] border border-white/5">
                  <div>
                    <LabelOS>Padrão de Abertura de Comanda</LabelOS>
                    <select
                      value={estabelecimento?.estilo_comanda ?? "numero_sequencial"}
                      onChange={(e) => updateEstabMutation.mutate(e.target.value)}
                      disabled={updateEstabMutation.isPending}
                      className="flex h-12 w-full rounded-xl border border-white/10 bg-[#0a0a0a] px-4 py-2 text-sm font-bold text-white focus:outline-none focus:border-[#a3e635] transition-all appearance-none cursor-pointer disabled:opacity-50"
                      style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' fill=\'none\' viewBox=\'0 0 20 20\'%3E%3Cpath stroke=\'%2371717a\' stroke-linecap=\'round\' stroke-linejoin=\'round\' stroke-width=\'1.5\' d=\'M6 8l4 4 4-4\'/%3E%3C/svg%3E")', backgroundPosition: 'right 0.75rem center', backgroundRepeat: 'no-repeat', backgroundSize: '1.2em 1.2em' }}
                    >
                      <option value="numero_sequencial" className="bg-[#141414]">Geração Sequencial Automática</option>
                      <option value="numero_mesa" className="bg-[#141414]">Atribuir ao Número da Mesa</option>
                      <option value="nome_cliente" className="bg-[#141414]">Identificar pelo Nome do Cliente</option>
                    </select>
                  </div>

                  {(estabelecimento?.estilo_comanda === "numero_mesa" || estabelecimento?.estilo_comanda === "nome_cliente") && (
                    <div>
                      <LabelOS>
                        Quando pedir {estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente" : "o número da mesa"}?
                      </LabelOS>
                      <MomentoSelect
                        value={estabelecimento?.momento_identificacao ?? "antes"}
                        onChange={(v: string) => updateMomentoMutation.mutate(v)}
                        disabled={updateMomentoMutation.isPending}
                      />
                      <p className="text-[10px] text-zinc-500 mt-2 leading-relaxed">
                        {estabelecimento?.momento_identificacao === "depois"
                          ? "O atendente adiciona os itens primeiro e só depois informa " + (estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente." : "o número da mesa.")
                          : "O atendente informa " + (estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente" : "o número da mesa") + " antes de adicionar os itens."
                        }
                      </p>
                    </div>
                  )}

                  <div className="flex items-start gap-2 text-zinc-500 pt-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#a3e635]/70" />
                    <p className="text-[10px] uppercase tracking-widest font-bold leading-relaxed">
                      Determina a lógica principal usada pela equipa no momento em que registam um novo cliente no salão.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardOS>

          {/* Financeiro */}
          <CardOS className="flex flex-col h-full justify-between">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20">
                  <Wallet className="h-6 w-6 text-[#a3e635]" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-white tracking-tight">Financeiro</h2>
                  <p className="text-xs font-medium text-zinc-500">Ciclos, fechos e métricas.</p>
                </div>
              </div>

              <div className="space-y-4 bg-black/20 p-5 rounded-[1.5rem] border border-white/5">
                <div>
                  <LabelOS>Dia de Fecho do Mês</LabelOS>
                  <div className="flex gap-3">
                    <InputOS
                      type="number"
                      min={1}
                      max={28}
                      value={diaFechamento}
                      onChange={(e) => setDiaFechamento(e.target.value)}
                      className="w-24 text-center text-lg font-bold"
                      placeholder="1"
                    />
                    <ButtonOS onClick={saveDiaFechamento} disabled={savingDia} className="flex-1 gap-2">
                      <Save className="h-4 w-4" />
                      {savingDia ? "A Guardar..." : "Guardar Ciclo"}
                    </ButtonOS>
                  </div>
                </div>
                <div className="flex items-start gap-2 text-zinc-500 pt-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#a3e635]/70" />
                  <p className="text-[10px] uppercase tracking-widest font-bold leading-relaxed">
                    Neste dia exato, o sistema compila o relatório mensal e transita todas as despesas fixas para o período seguinte.
                  </p>
                </div>
              </div>
            </div>
          </CardOS>
        </div>

        {/* ── Módulos Externos ── */}
        <div className="grid grid-cols-1 gap-4">
          <CardOS className="p-6 flex flex-col border border-dashed border-white/20 hover:border-white/40 transition-colors">
            <AdicionaisConfig />
          </CardOS>
          <CardOS className="p-6 flex flex-col border border-dashed border-white/20 hover:border-white/40 transition-colors">
            <CargosConfig />
          </CardOS>
          <CardOS className="p-6 flex flex-col border border-dashed border-white/20 hover:border-white/40 transition-colors">
            <UsuariosConfig />
          </CardOS>
        </div>

      </main>
    </div>
  );
}
