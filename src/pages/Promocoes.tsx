import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Plus, Percent, Check, Search, Clock, CalendarIcon, X, Trash2 } from "lucide-react";
import { formatBRL } from "@/utils/format";
import { UsageBadge } from "@/components/UsageBadge";
import { format, addHours, addMinutes, differenceInMinutes, differenceInHours, isPast } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import { ptBR } from "date-fns/locale";

type Promocao = {
  id: string;
  percentual_desconto: number;
  abrangencia: string;
  inicio_em: string;
  fim_em: string;
  status: string;
  criado_em: string;
  promocao_produtos?: { produto_id: string }[];
};

export default function Promocoes() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();
  const { data: cardapio = [] } = useCardapioAtivo();
  const { podeCriar } = useLimitePlano();

  const [wizardOpen, setWizardOpen] = useState(false);
  const [step, setStep] = useState(1);

  // Wizard state
  const [percentual, setPercentual] = useState("");
  const [abrangencia, setAbrangencia] = useState<"todos" | "especificos">("todos");
  const [produtosSel, setProdutosSel] = useState<Set<string>>(new Set());
  const [searchProduto, setSearchProduto] = useState("");
  const [duracao, setDuracao] = useState<"horas" | "minutos" | "personalizado">("horas");
  const [duracaoValor, setDuracaoValor] = useState("");
  const [dataInicio, setDataInicio] = useState<Date | undefined>(undefined);
  const [dataFim, setDataFim] = useState<Date | undefined>(undefined);
  const [horaInicio, setHoraInicio] = useState("00:00");
  const [horaFim, setHoraFim] = useState("23:59");
  const [isSaving, setIsSaving] = useState(false);

  // Filter
  const [filterTab, setFilterTab] = useState<"ativas" | "historico">("ativas");

  const { data: promocoes = [], isLoading } = useQuery({
    queryKey: ["promocoes", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("promocoes")
        .select("*, promocao_produtos(produto_id)")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .order("criado_em", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Promocao[];
    },
  });

  // Auto-expire check
  const ativas = promocoes.filter(p => p.status === "ativa" && !isPast(new Date(p.fim_em)));
  const expiradas = promocoes.filter(p => p.status === "ativa" && isPast(new Date(p.fim_em)));
  const encerradas = promocoes.filter(p => p.status === "encerrada" || p.status === "expirada");

  // Mark expired ones
  useEffect(() => {
    if (expiradas.length === 0) return;
    const expireIds = expiradas.map(p => p.id);
    supabase
      .from("promocoes")
      .update({ status: "expirada" } as any)
      .in("id", expireIds)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["promocoes"] });
      });
  }, [expiradas.length]);

  const allProdutos = cardapio.flatMap(c => c.produtos);

  const resetWizard = () => {
    setStep(1);
    setPercentual("");
    setAbrangencia("todos");
    setProdutosSel(new Set());
    setSearchProduto("");
    setDuracao("horas");
    setDuracaoValor("");
    setDataInicio(undefined);
    setDataFim(undefined);
    setHoraInicio("00:00");
    setHoraFim("23:59");
  };

  const handleSave = async () => {
    const ativas = promocoes.filter((p: any) => p.status === "ativa");
    if (!podeCriar("max_promocoes", ativas.length)) return;
    const pct = parseFloat(percentual);
    if (!pct || pct <= 0 || pct > 100) {
      toast.error("Percentual inválido");
      return;
    }

    let inicioEm = getDataBrasilia();
    let fimEm: Date;

    if (duracao === "horas") {
      const hrs = parseInt(duracaoValor);
      if (!hrs || hrs <= 0) { toast.error("Informe as horas"); return; }
      fimEm = addHours(inicioEm, hrs);
    } else if (duracao === "minutos") {
      const mins = parseInt(duracaoValor);
      if (!mins || mins <= 0) { toast.error("Informe os minutos"); return; }
      fimEm = addMinutes(inicioEm, mins);
    } else {
      if (!dataInicio || !dataFim) { toast.error("Selecione as datas"); return; }
      const [hi, mi] = horaInicio.split(":").map(Number);
      const [hf, mf] = horaFim.split(":").map(Number);
      inicioEm = new Date(dataInicio);
      inicioEm.setHours(hi, mi, 0, 0);
      fimEm = new Date(dataFim);
      fimEm.setHours(hf, mf, 0, 0);
      if (fimEm <= inicioEm) { toast.error("Data final deve ser posterior à inicial"); return; }
    }

    if (abrangencia === "especificos" && produtosSel.size === 0) {
      toast.error("Selecione pelo menos um produto");
      return;
    }

    setIsSaving(true);
    try {
      const { data: promo, error } = await supabase
        .from("promocoes")
        .insert({
          estabelecimento_id: estabelecimentoAtivoId!,
          criado_por: usuario!.id,
          percentual_desconto: pct,
          abrangencia,
          inicio_em: inicioEm.toISOString(),
          fim_em: fimEm!.toISOString(),
        } as any)
        .select()
        .single();
      if (error) throw error;

      if (abrangencia === "especificos" && produtosSel.size > 0) {
        const rows = Array.from(produtosSel).map(pid => ({
          promocao_id: (promo as any).id,
          produto_id: pid,
        }));
        const { error: ppError } = await supabase.from("promocao_produtos").insert(rows as any);
        if (ppError) throw ppError;
      }

      queryClient.invalidateQueries({ queryKey: ["promocoes"] });
      toast.success("Promoção ativada!");
      setWizardOpen(false);
      resetWizard();
    } catch (err: any) {
      toast.error(err.message || "Erro ao criar promoção");
    } finally {
      setIsSaving(false);
    }
  };

  const encerrarPromocao = async (id: string) => {
    const { error } = await supabase.from("promocoes").update({ status: "encerrada" } as any).eq("id", id);
    if (error) { toast.error("Erro ao encerrar"); return; }
    queryClient.invalidateQueries({ queryKey: ["promocoes"] });
    toast.success("Promoção encerrada");
  };

  const getTempoRestante = (fimEm: string) => {
    const fim = new Date(fimEm);
    const agora = getDataBrasilia();
    if (isPast(fim)) return "Expirada";
    const mins = differenceInMinutes(fim, agora);
    if (mins < 60) return `${mins}min restantes`;
    const hrs = differenceInHours(fim, agora);
    if (hrs < 24) return `${hrs}h restantes`;
    return `${Math.floor(hrs / 24)}d restantes`;
  };

  const getNomeProduto = (pid: string) => {
    return allProdutos.find(p => p.id === pid)?.nome ?? "Produto removido";
  };

  const filteredProdutos = allProdutos.filter(p =>
    p.nome.toLowerCase().includes(searchProduto.toLowerCase())
  );

  const displayed = filterTab === "ativas" ? ativas : [...encerradas, ...expiradas.map(p => ({ ...p, status: "expirada" }))];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Promoções</h1>
          <p className="text-sm text-muted-foreground">Gerencie descontos e promoções do seu cardápio</p>
        </div>
        <div className="flex items-center gap-3">
          <UsageBadge chave="promocoes" />
          <Button onClick={() => { resetWizard(); setWizardOpen(true); }} className="gap-2">
            <Plus className="h-4 w-4" /> Nova Promoção
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setFilterTab("ativas")}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-medium transition-all",
            filterTab === "ativas" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"
          )}
        >
          Ativas ({ativas.length})
        </button>
        <button
          onClick={() => setFilterTab("historico")}
          className={cn(
            "px-4 py-2 rounded-full text-sm font-medium transition-all",
            filterTab === "historico" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"
          )}
        >
          Histórico
        </button>
      </div>

      {/* List */}
      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando...</p>
      ) : displayed.length === 0 ? (
        <div className="text-center py-12">
          <Percent className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-muted-foreground">
            {filterTab === "ativas" ? "Nenhuma promoção ativa" : "Nenhuma promoção no histórico"}
          </p>
        </div>
      ) : (
        <div className="grid gap-3">
          {displayed.map(p => (
            <div key={p.id} className="rounded-xl border bg-card p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant={p.status === "ativa" ? "default" : "secondary"}>
                    {p.status === "ativa" ? getTempoRestante(p.fim_em) : p.status === "encerrada" ? "Encerrada" : "Expirada"}
                  </Badge>
                  <span className="text-lg font-bold text-foreground">{p.percentual_desconto}% OFF</span>
                </div>
                {p.status === "ativa" && !isPast(new Date(p.fim_em)) && (
                  <Button variant="outline" size="sm" onClick={() => encerrarPromocao(p.id)} className="text-destructive border-destructive/30 hover:bg-destructive/10">
                    Encerrar
                  </Button>
                )}
              </div>
              <div className="text-xs text-muted-foreground space-y-0.5">
                <p>
                  {p.abrangencia === "todos"
                    ? "Todos os itens"
                    : `${p.promocao_produtos?.length ?? 0} itens específicos`}
                </p>
                <p>
                  {format(new Date(p.inicio_em), "dd/MM HH:mm", { locale: ptBR })} — {format(new Date(p.fim_em), "dd/MM HH:mm", { locale: ptBR })}
                </p>
                {p.abrangencia === "especificos" && p.promocao_produtos && p.promocao_produtos.length > 0 && (
                  <p className="text-muted-foreground/70 truncate">
                    {p.promocao_produtos.slice(0, 3).map(pp => getNomeProduto(pp.produto_id)).join(", ")}
                    {p.promocao_produtos.length > 3 && ` +${p.promocao_produtos.length - 3}`}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Wizard Dialog */}
      <Dialog open={wizardOpen} onOpenChange={v => { if (!v) { setWizardOpen(false); resetWizard(); } }}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {step === 1 && "Percentual de desconto"}
              {step === 2 && "Abrangência"}
              {step === 3 && "Duração"}
              {step === 4 && "Confirmar promoção"}
            </DialogTitle>
          </DialogHeader>

          {/* Step 1 */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">Qual o percentual de desconto?</p>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={percentual}
                  onChange={e => setPercentual(e.target.value)}
                  placeholder="30"
                  className="text-2xl font-bold text-center"
                  autoFocus
                />
                <span className="text-2xl font-bold text-muted-foreground">%</span>
              </div>
            </div>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid gap-2">
                <button
                  onClick={() => setAbrangencia("todos")}
                  className={cn(
                    "p-4 rounded-xl border text-left transition-all",
                    abrangencia === "todos" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                  )}
                >
                  <p className="font-medium text-foreground">Todos os itens do cardápio</p>
                  <p className="text-xs text-muted-foreground">O desconto vale para todos os produtos</p>
                </button>
                <button
                  onClick={() => setAbrangencia("especificos")}
                  className={cn(
                    "p-4 rounded-xl border text-left transition-all",
                    abrangencia === "especificos" ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                  )}
                >
                  <p className="font-medium text-foreground">Itens específicos</p>
                  <p className="text-xs text-muted-foreground">Selecione quais produtos terão desconto</p>
                </button>
              </div>

              {abrangencia === "especificos" && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      value={searchProduto}
                      onChange={e => setSearchProduto(e.target.value)}
                      placeholder="Buscar produto..."
                      className="pl-9"
                    />
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1">
                    {filteredProdutos.map(p => {
                      const sel = produtosSel.has(p.id);
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            setProdutosSel(prev => {
                              const next = new Set(prev);
                              sel ? next.delete(p.id) : next.add(p.id);
                              return next;
                            });
                          }}
                          className={cn(
                            "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all",
                            sel ? "bg-primary/10 text-foreground" : "hover:bg-muted text-muted-foreground"
                          )}
                        >
                          <span className="truncate">{p.nome}</span>
                          {sel && <Check className="h-4 w-4 text-primary shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                  {produtosSel.size > 0 && (
                    <p className="text-xs text-muted-foreground">{produtosSel.size} produto(s) selecionado(s)</p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3 */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="grid gap-2">
                {(["horas", "minutos", "personalizado"] as const).map(opt => (
                  <button
                    key={opt}
                    onClick={() => setDuracao(opt)}
                    className={cn(
                      "p-3 rounded-xl border text-left text-sm font-medium transition-all",
                      duracao === opt ? "border-primary bg-primary/5 text-foreground" : "border-border text-muted-foreground hover:border-primary/30"
                    )}
                  >
                    {opt === "horas" && "Por horas"}
                    {opt === "minutos" && "Por minutos"}
                    {opt === "personalizado" && "Período personalizado"}
                  </button>
                ))}
              </div>

              {(duracao === "horas" || duracao === "minutos") && (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    value={duracaoValor}
                    onChange={e => setDuracaoValor(e.target.value)}
                    placeholder={duracao === "horas" ? "2" : "30"}
                    autoFocus
                  />
                  <span className="text-sm text-muted-foreground shrink-0">
                    {duracao === "horas" ? "hora(s) a partir de agora" : "minuto(s) a partir de agora"}
                  </span>
                </div>
              )}

              {duracao === "personalizado" && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground font-medium">Data início</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dataInicio ? format(dataInicio, "dd/MM/yy") : "Selecionar"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={dataInicio} onSelect={setDataInicio} className={cn("p-3 pointer-events-auto")} />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground font-medium">Hora início</label>
                      <Input type="time" value={horaInicio} onChange={e => setHoraInicio(e.target.value)} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground font-medium">Data fim</label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {dataFim ? format(dataFim, "dd/MM/yy") : "Selecionar"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={dataFim} onSelect={setDataFim} className={cn("p-3 pointer-events-auto")} />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground font-medium">Hora fim</label>
                      <Input type="time" value={horaFim} onChange={e => setHoraFim(e.target.value)} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4 - Confirmation */}
          {step === 4 && (
            <div className="space-y-3">
              <div className="rounded-xl border bg-muted/30 p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Desconto</span>
                  <span className="font-bold text-foreground">{percentual}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Abrangência</span>
                  <span className="font-medium text-foreground">
                    {abrangencia === "todos" ? "Todos os itens" : `${produtosSel.size} itens`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Duração</span>
                  <span className="font-medium text-foreground">
                    {duracao === "horas" && `${duracaoValor}h`}
                    {duracao === "minutos" && `${duracaoValor}min`}
                    {duracao === "personalizado" && dataInicio && dataFim &&
                      `${format(dataInicio, "dd/MM")} ${horaInicio} — ${format(dataFim, "dd/MM")} ${horaFim}`
                    }
                  </span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">A promoção será ativada imediatamente após a confirmação.</p>
            </div>
          )}

          <DialogFooter className="flex gap-2">
            {step > 1 && (
              <Button variant="outline" onClick={() => setStep(s => s - 1)}>Voltar</Button>
            )}
            {step < 4 ? (
              <Button
                onClick={() => {
                  if (step === 1 && (!percentual || parseFloat(percentual) <= 0 || parseFloat(percentual) > 100)) {
                    toast.error("Informe um percentual válido (1-100)");
                    return;
                  }
                  if (step === 2 && abrangencia === "especificos" && produtosSel.size === 0) {
                    toast.error("Selecione pelo menos um produto");
                    return;
                  }
                  setStep(s => s + 1);
                }}
              >
                Próximo
              </Button>
            ) : (
              <Button onClick={handleSave} disabled={isSaving}>
                {isSaving ? "Ativando..." : "Confirmar e Ativar"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
