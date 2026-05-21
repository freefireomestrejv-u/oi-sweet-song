import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, Settings, Wallet, Save, ChevronDown, ChevronUp, CreditCard, ListChecks, CalendarDays, Sun, Moon, Monitor } from "lucide-react";
import { useTheme } from "next-themes";
import AdicionaisConfig from "@/components/configuracoes/AdicionaisConfig";

// ── Design System ──────────────────────────────────────────

const CardOS = ({ children, className = "", ...rest }: { children: React.ReactNode; className?: string; [key: string]: any }) => (
  <div className={`rounded-[2rem] flex flex-col relative overflow-hidden bg-card border border-border text-card-foreground ${className}`} {...rest}>
    {children}
  </div>
);

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "outline" | "ghost"; size?: "default" | "sm" | "icon" }) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = { default: "h-12 px-6 py-2 text-sm", sm: "h-10 px-5 text-xs", icon: "h-10 w-10" };
  const variants = {
    default: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_15px_hsl(var(--primary)/0.2)]",
    outline: "border border-border bg-transparent text-foreground hover:bg-secondary",
    ghost: "text-muted-foreground hover:text-foreground hover:bg-secondary",
  };
  return <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>{children}</button>;
};

const InputOS = ({ className = "", ...props }: React.InputHTMLAttributes<HTMLInputElement>) => (
  <input className={`flex h-12 w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all ${className}`} {...props} />
);

const LabelOS = ({ children }: { children: React.ReactNode }) => (
  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 block">{children}</label>
);

const HelpText = ({ children }: { children: React.ReactNode }) => (
  <p className="text-[11px] text-muted-foreground mt-2 leading-relaxed font-medium">{children}</p>
);

// ── Collapsible Section Card ──

const SectionCard = ({ icon: Icon, title, subtitle, children, isOpen, onToggle, dataTour }: {
  icon: React.ElementType;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  isOpen: boolean;
  onToggle: () => void;
  dataTour?: string;
}) => {
  return (
    <CardOS data-tour={dataTour}>
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center gap-4 p-6 lg:p-8 text-left cursor-pointer hover:bg-secondary/50 transition-colors"
      >
        <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20 shrink-0">
          <Icon className="h-6 w-6 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-extrabold text-foreground tracking-tight">{title}</h2>
          <p className="text-xs font-medium text-muted-foreground mt-0.5">{subtitle}</p>
        </div>
        <div className="shrink-0 text-muted-foreground">
          {isOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </div>
      </button>
      {isOpen && (
        <div className="px-6 lg:px-8 pb-6 lg:pb-8 space-y-5 border-t border-border">
          <div className="pt-5">{children}</div>
        </div>
      )}
    </CardOS>
  );
};

// ── Custom Select ──

const COMANDA_OPTIONS = [
  { value: "numero_sequencial", label: "Geração sequencial automática" },
  { value: "numero_mesa", label: "Atribuir ao número da mesa" },
  { value: "nome_cliente", label: "Identificar pelo nome do cliente" },
  { value: "hibrido", label: "Híbrido (Mesas + Balcão)" },
];

const CustomSelect = ({ options, value, onChange, disabled }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; disabled?: boolean }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.value === value) ?? options[0];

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
        className="flex h-12 w-full items-center justify-between rounded-xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground focus:outline-none focus:border-primary transition-all cursor-pointer disabled:opacity-50"
      >
        <span>{selected.label}</span>
        <svg className={`w-4 h-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} fill="none" viewBox="0 0 20 20">
          <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 8l4 4 4-4" />
        </svg>
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full rounded-xl border border-border bg-card shadow-xl overflow-hidden">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
              className={`flex w-full items-center px-4 py-3 text-sm font-bold transition-all cursor-pointer ${
                opt.value === value ? "bg-primary/10 text-primary" : "text-foreground hover:bg-secondary"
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

const MOMENTO_OPTIONS = [
  { value: "antes", label: "Antes de adicionar os itens" },
  { value: "depois", label: "Depois de adicionar os itens" },
];

type SectionKey = "comandas" | "ciclo" | "taxas" | "adicionais" | "aparencia";

// ── Theme Section ──

function ThemeSection({ isOpen, onToggle, estabelecimentoId }: { isOpen: boolean; onToggle: () => void; estabelecimentoId?: string }) {
  const { theme, setTheme } = useTheme();
  const options = [
    { value: "dark", label: "Escuro", icon: Moon },
    { value: "light", label: "Claro", icon: Sun },
    { value: "system", label: "Sistema", icon: Monitor },
  ];

  const handleSetTheme = async (value: string) => {
    setTheme(value);
    if (estabelecimentoId) {
      await supabase.from("estabelecimentos").update({ tema: value } as any).eq("id", estabelecimentoId);
    }
  };

  return (
    <SectionCard
      icon={Sun}
      title="Aparência"
      subtitle="Escolha o tema visual do sistema: escuro, claro ou automático conforme o seu dispositivo."
      isOpen={isOpen}
      onToggle={onToggle}
    >
      <div>
        <LabelOS>Tema</LabelOS>
        <div className="grid grid-cols-3 gap-3">
          {options.map(opt => (
            <button
              key={opt.value}
              onClick={() => handleSetTheme(opt.value)}
              className={`flex flex-col items-center gap-2 rounded-2xl border p-4 transition-all cursor-pointer ${
                theme === opt.value
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-secondary/50 text-muted-foreground hover:bg-secondary"
              }`}
            >
              <opt.icon className="h-6 w-6" />
              <span className="text-xs font-bold">{opt.label}</span>
            </button>
          ))}
        </div>
        <HelpText>
          O tema "Sistema" acompanha a preferência do seu navegador/dispositivo automaticamente.
        </HelpText>
      </div>
    </SectionCard>
  );
}

// ── Main Component ─────────────────────────────────────────

export default function Configuracoes() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();

  const [diaFechamento, setDiaFechamento] = useState<string>("1");
  const [initialDia, setInitialDia] = useState<string>("1");
  const [savingDia, setSavingDia] = useState(false);

  // Taxas state
  const [taxaCredito, setTaxaCredito] = useState("");
  const [taxaDebito, setTaxaDebito] = useState("");
  const [initialCredito, setInitialCredito] = useState("");
  const [initialDebito, setInitialDebito] = useState("");
  const [taxasLoaded, setTaxasLoaded] = useState(false);
  const [savingTaxas, setSavingTaxas] = useState(false);

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const [openSection, setOpenSection] = useState<SectionKey | null>(null);
  const toggleSection = (key: SectionKey) => setOpenSection(prev => prev === key ? null : key);
  const { data: estabelecimento, isLoading: loadingEstab } = useQuery({
    queryKey: ["estabelecimento", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("estabelecimentos")
        .select("*")
        .eq("id", estabId!)
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Load financial config
  useEffect(() => {
    if (!estabId) return;
    supabase
      .from("configuracoes_financeiras")
      .select("id, dia_fechamento, taxa_credito_percentual, taxa_debito_percentual")
      .eq("estabelecimento_id", estabId)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          const d = String((data as any).dia_fechamento ?? 1);
          setDiaFechamento(d);
          setInitialDia(d);
          const c = String((data as any).taxa_credito_percentual ?? 0);
          const db = String((data as any).taxa_debito_percentual ?? 0);
          setTaxaCredito(c);
          setTaxaDebito(db);
          setInitialCredito(c);
          setInitialDebito(db);
        }
        setTaxasLoaded(true);
      });
  }, [estabId]);

  const taxasDirty = taxasLoaded && (taxaCredito !== initialCredito || taxaDebito !== initialDebito);
  const diaDirty = diaFechamento !== initialDia;

  const updateEstabMutation = useMutation({
    mutationFn: async (estilo: string) => {
      const updateData: any = { estilo_comanda: estilo };
      if (estilo === "hibrido") {
        updateData.sub_modo_balcao = estabelecimento?.sub_modo_balcao ?? "numero_sequencial";
      }
      const { error } = await supabase.from("estabelecimentos").update(updateData).eq("id", estabId!);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento", estabId] });
      toast.success("Configuração salva!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const updateMomentoMutation = useMutation({
    mutationFn: async (momento: string) => {
      const { error } = await supabase.from("estabelecimentos").update({ momento_identificacao: momento } as any).eq("id", estabId!);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento", estabId] });
      toast.success("Configuração salva!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveDiaFechamento = async () => {
    const dia = parseInt(diaFechamento);
    if (isNaN(dia) || dia < 1 || dia > 28) { toast.error("O dia deve ser entre 1 e 28."); return; }
    setSavingDia(true);
    try {
      const { data: existing } = await supabase.from("configuracoes_financeiras").select("id").eq("estabelecimento_id", estabId!).maybeSingle();
      if (existing) {
        const { error } = await supabase.from("configuracoes_financeiras").update({ dia_fechamento: dia } as any).eq("id", (existing as any).id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("configuracoes_financeiras").insert({ estabelecimento_id: estabId!, dia_fechamento: dia } as any);
        if (error) throw error;
      }
      setInitialDia(diaFechamento);
      toast.success("Dia de fechamento salvo.");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSavingDia(false);
    }
  };

  const saveTaxas = async () => {
    const cred = parseFloat(taxaCredito.replace(",", "."));
    const deb = parseFloat(taxaDebito.replace(",", "."));
    if (isNaN(cred) || isNaN(deb) || cred < 0 || deb < 0 || cred > 100 || deb > 100) {
      toast.error("As taxas devem ser entre 0 e 100."); return;
    }
    setSavingTaxas(true);
    try {
      const { data: existing } = await supabase.from("configuracoes_financeiras").select("id").eq("estabelecimento_id", estabId!).maybeSingle();
      if (existing) {
        const { error } = await supabase.from("configuracoes_financeiras").update({ taxa_credito_percentual: cred, taxa_debito_percentual: deb } as any).eq("id", (existing as any).id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("configuracoes_financeiras").insert({ estabelecimento_id: estabId!, taxa_credito_percentual: cred, taxa_debito_percentual: deb } as any);
        if (error) throw error;
      }
      setInitialCredito(taxaCredito);
      setInitialDebito(taxaDebito);
      toast.success("Taxas salvas.");
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar.");
    } finally {
      setSavingTaxas(false);
    }
  };

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-primary/30 selection:text-primary pb-20 relative">

      {/* Header */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10 px-6 py-4 flex items-center gap-4">
        <Link to="/">
          <ButtonOS variant="outline" size="icon" className="h-10 w-10 shrink-0 rounded-xl">
            <ArrowLeft className="h-5 w-5" />
          </ButtonOS>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">Configurações</h1>
          <p className="text-[11px] font-medium text-muted-foreground mt-0.5">Ajuste o comportamento do sistema de acordo com a realidade do seu estabelecimento.</p>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4">

        {/* ── 1. Operação / Comandas ── */}
        <SectionCard
          icon={Settings}
          title="Comandas e Mesas"
          subtitle="Define como o sistema identifica cada atendimento. Isso afeta a forma como os pedidos são abertos e organizados."
          isOpen={openSection === "comandas"}
          onToggle={() => toggleSection("comandas")}
          dataTour="config-estabelecimento"
        >
          {loadingEstab ? (
            <div className="h-12 w-full bg-white/5 rounded-2xl animate-pulse" />
          ) : (
            <div className="space-y-6">
              <div>
                <LabelOS>Padrão de Abertura de Comanda</LabelOS>
                <CustomSelect
                  options={COMANDA_OPTIONS}
                  value={estabelecimento?.estilo_comanda ?? "numero_sequencial"}
                  onChange={(v: string) => updateEstabMutation.mutate(v)}
                  disabled={updateEstabMutation.isPending}
                />
                <HelpText>
                  Escolha como cada novo atendimento será registrado. Se você usa mesas fixas, selecione "Atribuir ao número da mesa". Se o atendimento é por ordem de chegada, use "Geração sequencial automática". Se quiser mesas e balcão ao mesmo tempo, use "Híbrido".
                </HelpText>
              </div>

              {(estabelecimento?.estilo_comanda === "numero_mesa" || estabelecimento?.estilo_comanda === "nome_cliente") && (
                <div className="rounded-2xl bg-secondary/40 border border-border p-5 space-y-4">
                  <div>
                    <LabelOS>
                      Quando pedir {estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente" : "o número da mesa"}?
                    </LabelOS>
                    <CustomSelect
                      options={MOMENTO_OPTIONS}
                      value={estabelecimento?.momento_identificacao ?? "antes"}
                      onChange={(v: string) => updateMomentoMutation.mutate(v)}
                      disabled={updateMomentoMutation.isPending}
                    />
                    <HelpText>
                      {estabelecimento?.momento_identificacao === "depois"
                        ? "O atendente adiciona os itens primeiro e só depois informa " + (estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente." : "o número da mesa.")
                        : "O atendente informa " + (estabelecimento?.estilo_comanda === "nome_cliente" ? "o nome do cliente" : "o número da mesa") + " antes de adicionar qualquer item. Isso é útil para organizar o atendimento desde o início."
                      }
                    </HelpText>
                  </div>
                </div>
              )}

              {(estabelecimento?.estilo_comanda === "numero_mesa" || estabelecimento?.estilo_comanda === "hibrido") && (
                <div className="rounded-2xl bg-secondary/40 border border-border p-5 space-y-4">
                  <div>
                    <LabelOS>Quantidade de Mesas</LabelOS>
                    <InputOS
                      type="number"
                      min={1}
                      max={200}
                      value={estabelecimento?.total_mesas ?? ""}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        if (!isNaN(val) && val >= 0 && val <= 200) {
                          supabase.from("estabelecimentos").update({ total_mesas: val } as any).eq("id", estabId!).then(({ error }) => {
                            if (error) toast.error(error.message);
                            else queryClient.invalidateQueries({ queryKey: ["estabelecimento", estabId] });
                          });
                        }
                      }}
                      placeholder="Ex: 20"
                      className="text-center font-bold max-w-[140px]"
                    />
                    <HelpText>
                      Informe quantas mesas físicas o seu estabelecimento possui. Esse número é usado para gerar o mapa visual de mesas na tela de comandas, permitindo que você veja quais mesas estão ocupadas ou livres.
                    </HelpText>
                  </div>
                </div>
              )}

              {estabelecimento?.estilo_comanda === "hibrido" && (
                <div className="rounded-2xl bg-secondary/40 border border-border p-5 space-y-4">
                  <div>
                    <LabelOS>Sub-modo do Balcão</LabelOS>
                    <CustomSelect
                      options={[
                        { value: "numero_sequencial", label: "Sequencial Automático (1, 2, 3...)" },
                        { value: "nome_cliente", label: "Nome do Cliente" },
                      ]}
                      value={estabelecimento?.sub_modo_balcao ?? "numero_sequencial"}
                      onChange={(v) => {
                        supabase.from("estabelecimentos").update({ sub_modo_balcao: v } as any).eq("id", estabId!).then(({ error }) => {
                          if (error) toast.error(error.message);
                          else queryClient.invalidateQueries({ queryKey: ["estabelecimento", estabId] });
                        });
                      }}
                    />
                    <HelpText>
                      Para pedidos de balcão (sem mesa), como você quer identificá-los?
                    </HelpText>
                  </div>
                </div>
              )}
            </div>
          )}
        </SectionCard>

        {/* ── 2. Financeiro / Ciclo ── */}
        <SectionCard
          icon={CalendarDays}
          title="Ciclo Financeiro"
          subtitle="Escolha o melhor dia para fechar o caixa mensal e reiniciar a contagem de lucros."
          isOpen={openSection === "ciclo"}
          onToggle={() => toggleSection("ciclo")}
        >
          <div className="space-y-4">
            <div>
              <LabelOS>Dia de fechamento do mês</LabelOS>
              <div className="flex gap-3 items-center">
                <InputOS
                  type="number"
                  min={1}
                  max={28}
                  value={diaFechamento}
                  onChange={(e) => setDiaFechamento(e.target.value)}
                  className="max-w-[100px] text-center font-bold"
                />
                <span className="text-sm text-zinc-400">de cada mês</span>
              </div>
              <HelpText>
                Nesse dia, o sistema fecha o ciclo financeiro automaticamente (ou sugere fechar) e gera o relatório mensal. O próximo ciclo começa no dia seguinte. (Máx: dia 28 para evitar problemas com fevereiro).
              </HelpText>
            </div>
            {diaDirty && (
              <div className="flex justify-end pt-2">
                <ButtonOS size="sm" onClick={saveDiaFechamento} disabled={savingDia}>
                  {savingDia ? "Salvando..." : "Salvar Dia"}
                </ButtonOS>
              </div>
            )}
          </div>
        </SectionCard>

        {/* ── 3. Financeiro / Taxas ── */}
        <SectionCard
          icon={CreditCard}
          title="Taxas de Cartão"
          subtitle="Configure as taxas cobradas pela maquininha para que o lucro líquido seja calculado corretamente."
          isOpen={openSection === "taxas"}
          onToggle={() => toggleSection("taxas")}
        >
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <LabelOS>Taxa Crédito (%)</LabelOS>
                <div className="relative">
                  <InputOS
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={taxaCredito}
                    onChange={(e) => setTaxaCredito(e.target.value)}
                    placeholder="Ex: 3.5"
                    className="pr-8"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">%</span>
                </div>
              </div>
              <div>
                <LabelOS>Taxa Débito (%)</LabelOS>
                <div className="relative">
                  <InputOS
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={taxaDebito}
                    onChange={(e) => setTaxaDebito(e.target.value)}
                    placeholder="Ex: 1.5"
                    className="pr-8"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 font-bold">%</span>
                </div>
              </div>
            </div>
            <HelpText>
              Essas taxas serão descontadas automaticamente de todos os pagamentos feitos via Crédito ou Débito para calcular seu lucro real no DRE.
            </HelpText>
            {taxasDirty && (
              <div className="flex justify-end pt-2">
                <ButtonOS size="sm" onClick={saveTaxas} disabled={savingTaxas}>
                  {savingTaxas ? "Salvando..." : "Salvar Taxas"}
                </ButtonOS>
              </div>
            )}
          </div>
        </SectionCard>

        {/* ── 4. Adicionais / Custos Operacionais ── */}
        <SectionCard
          icon={ListChecks}
          title="Itens Operacionais & Adicionais"
          subtitle="Configure itens extras que podem ser adicionados aos pedidos (com ou sem custo), como embalagens, complementos ou observações padronizadas."
          isOpen={openSection === "adicionais"}
          onToggle={() => toggleSection("adicionais")}
        >
          <AdicionaisConfig />
        </SectionCard>

        {/* ── 5. Aparência / Tema ── */}
        <ThemeSection isOpen={openSection === "aparencia"} onToggle={() => toggleSection("aparencia")} estabelecimentoId={estabelecimentoAtivoId} />

      </main>
    </div>
  );
}