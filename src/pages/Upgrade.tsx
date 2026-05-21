import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlano } from "@/hooks/usePlano";
import { Check, X, ArrowLeft, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface AssinaturaInfo {
  id: string;
  plano_id: string;
  periodo: string;
  plano_nome: string;
  preco_mensal: number;
}

const PLAN_ORDER: Record<string, number> = {
  "Início": 0,
  "Crescimento": 1,
  "Profissional": 2,
  "Business": 3,
};

const PLAN_EMOJI: Record<string, string> = {
  "Início": "",
  "Crescimento": "",
  "Profissional": "",
  "Business": "",
};

const PLAN_FEATURES: Record<string, { label: string; included: boolean; bold?: boolean }[]> = {
  "Início": [
    { label: "Cardápio Digital incluso", included: true },
    { label: "Vendas no balcão (PDV)", included: true },
    { label: "Caixa completo", included: true },
    { label: "Até 100 comandas por mês", included: true },
    { label: "Cardápio com até 30 produtos", included: true },
    { label: "Controle de gastos", included: true },
    { label: "Relatório de faturamento", included: true },
    { label: "Dashboard de vendas", included: true },
    { label: "Histórico de informações", included: false },
    { label: "Estoque e insumos", included: false },
    { label: "Funcionários", included: false },
    { label: "Consultor IA", included: false },
  ],
  "Crescimento": [
    { label: "Tudo do Início", included: true, bold: true },
    { label: "Cardápio Digital incluso", included: true },
    { label: "Comandas ilimitadas", included: true },
    { label: "Cardápio ilimitado", included: true },
    { label: "Histórico de informações", included: true },
    { label: "DRE completo", included: true },
    { label: "Central do Balcão e KDS de cozinha", included: true },
    { label: "Até 3 funcionários com permissões", included: true },
    { label: "Até 50 insumos e 30 fichas técnicas", included: true },
    { label: "Controle de estoque", included: true },
    { label: "Registro de compras", included: true },
    { label: "Até 3 promoções ativas", included: true },
    { label: "Consultor IA", included: false },
  ],
  "Profissional": [
    { label: "Tudo do Crescimento", included: true, bold: true },
    { label: "Cardápio Digital incluso", included: true },
    { label: "Funcionários ilimitados com cargos", included: true },
    { label: "Insumos e fichas técnicas ilimitados", included: true },
    { label: "Promoções ilimitadas", included: true },
    { label: "Metas de faturamento", included: true },
    { label: "Projeção de estoque", included: true },
    { label: "Mix ideal de lucro", included: true },
    { label: "Controle de validade e perdas", included: true },
    { label: "Relatórios exportáveis em PDF", included: true },
    { label: "Compras com leitura de nota por IA", included: true },
    { label: "Consultor IA ilimitado", included: true },
  ],
  "Business": [
    { label: "Tudo do Profissional", included: true, bold: true },
    { label: "Cardápio Digital incluso", included: true },
    { label: "Atendimento automático via WhatsApp", included: true },
    { label: "Unidades ilimitadas", included: true },
    { label: "Dashboard consolidado multi-unidade", included: true },
    { label: "Dashboard gerencial avançado", included: true },
    { label: "Importação de relatórios do iFood", included: true },
    { label: "Consultor IA com prioridade", included: true },
  ],
};

const PLAN_FOOTER: Record<string, string> = {
  "Início": "1 unidade · Suporte por email",
  "Crescimento": "1 unidade · Suporte WhatsApp comercial",
  "Profissional": "Até 3 unidades · Suporte WhatsApp prioritário",
  "Business": "Unidades ilimitadas · Suporte dedicado 24h",
};

export default function Upgrade() {
  const navigate = useNavigate();
  const { usuario } = useAuth();
  const { plano } = usePlano();
  const [assinatura, setAssinatura] = useState<AssinaturaInfo | null>(null);
  const [planos, setPlanos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  useEffect(() => {
    if (!usuario) return;
    const fetchData = async () => {
      setLoading(true);
      try {
        const { data: planosData } = await supabase
          .from("planos")
          .select("*")
          .eq("ativo", true)
          .order("preco_mensal", { ascending: true });

        const { data: userRecord } = await supabase
          .from("usuarios")
          .select("estabelecimento_id")
          .eq("id", usuario.id)
          .maybeSingle();

        if (userRecord) {
          const { data: estab } = await supabase
            .from("estabelecimentos")
            .select("id, parent_id")
            .eq("id", userRecord.estabelecimento_id)
            .maybeSingle();
          const rootId = estab?.parent_id || estab?.id;
          if (rootId) {
            const { data: assinaturaData } = await supabase
              .from("assinaturas")
              .select("id, plano_id, periodo, planos(nome, preco_mensal)")
              .eq("estabelecimento_id", rootId)
              .eq("status", "ativa")
              .maybeSingle() as any;
            if (assinaturaData) {
              setAssinatura({
                id: assinaturaData.id,
                plano_id: assinaturaData.plano_id,
                periodo: assinaturaData.periodo || "mensal",
                plano_nome: assinaturaData.planos?.nome || "",
                preco_mensal: assinaturaData.planos?.preco_mensal || 0,
              });
            }
          }
        }
        setPlanos(planosData || []);
      } catch (err) {
        console.error("Error fetching upgrade data:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [usuario]);

  const getPrice = (preco_mensal: number, periodo: string) => {
    if (periodo === "anual") return Math.round(preco_mensal * 12 * 0.8);
    return preco_mensal;
  };

  const getMonthlyDisplay = (preco_mensal: number, periodo: string) => {
    if (periodo === "anual") return Math.round(preco_mensal * 0.8);
    return preco_mensal;
  };

  const currentPeriodo = assinatura?.periodo || "mensal";
  const currentPriceTotal = assinatura ? getPrice(assinatura.preco_mensal, currentPeriodo) : 0;
  const currentPlanOrder = PLAN_ORDER[assinatura?.plano_nome || "Início"] ?? 0;

  const handleUpgrade = async (targetPlano: any) => {
    if (!assinatura || !usuario) return;
    const targetPriceTotal = getPrice(targetPlano.preco_mensal, currentPeriodo);
    const diffValue = targetPriceTotal - currentPriceTotal;
    if (diffValue <= 0) {
      toast.error("Não é possível fazer downgrade por aqui.");
      return;
    }
    setCheckoutLoading(targetPlano.id);
    try {
      const response = await fetch(
        `https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/mercadopago-upgrade`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          },
          body: JSON.stringify({
            novo_plano_id: targetPlano.id,
            assinatura_id: assinatura.id,
            valor_diferenca: diffValue,
            periodo: currentPeriodo,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) { toast.error(data.error || "Erro ao gerar pagamento"); return; }
      if (data.checkout_url) { window.location.href = data.checkout_url; } else { toast.error("Erro ao gerar link de pagamento"); }
    } catch (err) {
      console.error("Upgrade checkout error:", err);
      toast.error("Erro de conexão. Tente novamente.");
    } finally {
      setCheckoutLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-400" />
      </div>
    );
  }

  const displayPlans = planos.sort((a: any, b: any) => (PLAN_ORDER[a.nome] ?? 99) - (PLAN_ORDER[b.nome] ?? 99));

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <div className="border-b border-white/5 bg-black/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            className="text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
          <div className="flex-1" />
          <span className="text-xs text-zinc-600 font-medium">
            Plano atual: <strong className="text-orange-400">{assinatura?.plano_nome || "Nenhum"}</strong>
            {currentPeriodo === "anual" && <span className="ml-1 text-zinc-500">(anual)</span>}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-12 sm:py-20">
        <div className="text-center mb-12 sm:mb-16">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-400 mb-3">
            Upgrade de plano
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tighter mb-3">
            Desbloqueie mais funcionalidades
          </h1>
          <p className="text-sm text-zinc-500 font-medium max-w-md mx-auto">
            Pague apenas a diferença proporcional para fazer o upgrade do seu plano.
          </p>
        </div>

        {/* Plans grid */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 max-w-7xl mx-auto items-start">
          {displayPlans.map((p: any) => {
            const planOrder = PLAN_ORDER[p.nome] ?? 99;
            const isCurrent = p.nome === assinatura?.plano_nome;
            const isUpgrade = planOrder > currentPlanOrder;
            const features = PLAN_FEATURES[p.nome] || [];
            const footer = PLAN_FOOTER[p.nome] || "";

            const targetPriceTotal = getPrice(p.preco_mensal, currentPeriodo);
            const diffValue = targetPriceTotal - currentPriceTotal;
            const monthlyDisplay = getMonthlyDisplay(p.preco_mensal, currentPeriodo);

            return (
              <div
                key={p.id}
                className={`relative rounded-3xl p-[1px] transition-all duration-500 ${
                  isCurrent
                    ? "bg-gradient-to-b from-orange-500/60 via-orange-500/20 to-transparent"
                    : isUpgrade
                    ? "bg-gradient-to-b from-white/10 via-white/5 to-transparent hover:from-orange-500/30"
                    : "bg-gradient-to-b from-white/5 via-white/3 to-transparent opacity-60"
                }`}
              >
                <div className={`relative rounded-3xl p-6 text-left flex flex-col h-full ${
                  isCurrent ? "bg-zinc-950" : "bg-[#0e0e0e]"
                }`}>
                  {isCurrent && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[9px] font-black uppercase tracking-[0.2em] rounded-full shadow-[0_0_30px_rgba(249,115,22,0.3)]">
                      Seu plano
                    </div>
                  )}

                  <div className={isCurrent ? "mt-3" : ""}>
                    <div className="flex items-center gap-2 mb-4">
                      <h3 className={`text-xs font-black uppercase tracking-[0.2em] ${
                        isCurrent ? "text-orange-400" : "text-zinc-400"
                      }`}>
                        {p.nome}
                      </h3>
                    </div>

                    <div className="flex items-baseline gap-1 mb-1">
                      <span className="text-[10px] text-zinc-500 font-bold self-start mt-2">R$</span>
                      <span className="text-3xl font-black text-white tracking-tighter">
                        {monthlyDisplay}
                      </span>
                      <span className="text-zinc-600 text-[10px] font-black uppercase tracking-widest ml-1">/mês</span>
                    </div>
                    {currentPeriodo === "anual" && (
                      <p className="text-[10px] text-zinc-600 mb-1">
                        R$ {targetPriceTotal} cobrado anualmente
                      </p>
                    )}

                    {isUpgrade && diffValue > 0 && (
                      <div className="rounded-xl bg-orange-500/10 border border-orange-500/20 px-3 py-2 mt-3 mb-4">
                        <p className="text-[10px] text-zinc-400 font-medium">
                          Diferença: <strong className="text-orange-400">R$ {diffValue}</strong>
                        </p>
                      </div>
                    )}

                    <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent my-4" />
                  </div>

                  {/* Features */}
                  <ul className="space-y-2 mb-4 flex-grow">
                    {features.map((f) => (
                      <li
                        key={f.label}
                        className={`text-[11px] font-semibold flex items-start gap-2 ${
                          f.included ? "text-zinc-300" : "text-zinc-700"
                        }`}
                      >
                        <div className={`w-3.5 h-3.5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                          f.included ? "bg-orange-500/10" : "bg-red-500/10"
                        }`}>
                          {f.included ? (
                            <Check size={9} className="text-orange-400" />
                          ) : (
                            <X size={9} className="text-red-400/50" />
                          )}
                        </div>
                        <span className={f.bold ? "font-black text-orange-400" : ""}>{f.label}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="text-[9px] text-zinc-600 font-bold mb-3 flex items-center gap-1">
                    <MapPin size={9} /> {footer}
                  </p>

                  {/* CTA */}
                  {isCurrent ? (
                    <Button disabled className="w-full h-10 bg-zinc-800 text-zinc-500 font-bold cursor-default text-[10px]">
                      Plano Atual
                    </Button>
                  ) : isUpgrade ? (
                    <Button
                      onClick={() => handleUpgrade(p)}
                      disabled={!!checkoutLoading}
                      className="w-full h-10 bg-orange-500 text-white hover:bg-orange-400 font-black text-[10px] uppercase tracking-[0.1em]"
                    >
                      {checkoutLoading === p.id ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : null}
                      {checkoutLoading === p.id ? "Gerando..." : "Fazer Upgrade"}
                    </Button>
                  ) : (
                    <Button disabled className="w-full h-10 bg-zinc-900 text-zinc-600 font-bold cursor-default text-[10px]">
                      Plano inferior
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
