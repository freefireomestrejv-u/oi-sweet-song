import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { CheckCircle2, ChevronRight, Tag, UtensilsCrossed, PartyPopper } from "lucide-react";

type Step = "categoria" | "produto" | "conclusao";

interface OnboardingWizardProps {
  estabelecimentoId: string;
  onComplete: () => void;
}

export default function OnboardingWizard({ estabelecimentoId, onComplete }: OnboardingWizardProps) {
  const { usuario } = useAuth();
  const [step, setStep] = useState<Step>("categoria");
  const [categoriaNome, setCategoriaNome] = useState("");
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [produtoNome, setProdutoNome] = useState("");
  const [produtoPreco, setProdutoPreco] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCriarCategoria = async () => {
    if (!categoriaNome.trim()) { toast.error("Informe o nome da categoria"); return; }
    setSaving(true);
    const { data, error } = await supabase
      .from("categorias")
      .insert({ nome: categoriaNome.trim(), estabelecimento_id: estabelecimentoId })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setCategoriaId(data.id);
    toast.success("Categoria criada!");
    setStep("produto");
  };

  const handleCriarProduto = async () => {
    if (!produtoNome.trim()) { toast.error("Informe o nome do produto"); return; }
    const preco = parseFloat(produtoPreco.replace(",", "."));
    if (isNaN(preco) || preco <= 0) { toast.error("Informe um preço válido"); return; }
    if (!categoriaId) return;
    setSaving(true);
    const { data, error } = await supabase
      .from("produtos")
      .insert({
        nome: produtoNome.trim(),
        preco_venda: preco,
        preco_custo: 0,
        categoria_id: categoriaId,
        estabelecimento_id: estabelecimentoId,
        controla_estoque: true,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Produto criado!");
    setStep("conclusao");
  };

  const handleConcluir = async () => {
    setSaving(true);
    await supabase
      .from("estabelecimentos")
      .update({ onboarding_concluido: true } as any)
      .eq("id", estabelecimentoId);
    setSaving(false);
    onComplete();
  };

  const steps: { key: Step; label: string; icon: React.ElementType }[] = [
    { key: "categoria", label: "Categoria", icon: Tag },
    { key: "produto", label: "Produto", icon: UtensilsCrossed },
    { key: "conclusao", label: "Concluído", icon: CheckCircle2 },
  ];
  const currentIdx = steps.findIndex(s => s.key === step);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 md:p-8 shadow-2xl">
        {/* Progress */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {steps.map((s, i) => {
            const Icon = s.icon;
            const done = i < currentIdx;
            const active = i === currentIdx;
            return (
              <div key={s.key} className="flex items-center gap-2">
                <div className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${done ? "bg-primary text-primary-foreground" : active ? "border-2 border-primary text-primary" : "border border-border text-muted-foreground"}`}>
                  {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                {i < steps.length - 1 && (
                  <ChevronRight className={`h-4 w-4 ${done ? "text-primary" : "text-muted-foreground"}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Step: Categoria */}
        {step === "categoria" && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold text-foreground">Crie sua primeira categoria</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Categorias organizam seu cardápio (ex: Lanches, Bebidas, Sobremesas)
              </p>
            </div>
            <Input
              placeholder="Nome da categoria"
              value={categoriaNome}
              onChange={e => setCategoriaNome(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleCriarCategoria()}
              autoFocus
              className="h-12 rounded-xl text-base"
            />
            <Button
              onClick={handleCriarCategoria}
              disabled={saving || !categoriaNome.trim()}
              className="w-full h-12 rounded-xl text-base font-bold"
            >
              {saving ? "Salvando..." : "Criar categoria"}
            </Button>
          </div>
        )}

        {/* Step: Produto */}
        {step === "produto" && (
          <div className="space-y-6">
            <div className="text-center">
              <h2 className="text-xl font-bold text-foreground">Agora, crie seu primeiro produto</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Adicione um item ao cardápio com nome e preço de venda
              </p>
            </div>
            <div className="space-y-3">
              <Input
                placeholder="Nome do produto"
                value={produtoNome}
                onChange={e => setProdutoNome(e.target.value)}
                autoFocus
                className="h-12 rounded-xl text-base"
              />
              <Input
                placeholder="Preço de venda (ex: 15,90)"
                value={produtoPreco}
                onChange={e => setProdutoPreco(e.target.value)}
                inputMode="decimal"
                className="h-12 rounded-xl text-base"
              />
            </div>
            <Button
              onClick={handleCriarProduto}
              disabled={saving || !produtoNome.trim() || !produtoPreco}
              className="w-full h-12 rounded-xl text-base font-bold"
            >
              {saving ? "Salvando..." : "Criar produto"}
            </Button>
          </div>
        )}

        {/* Step: Conclusão */}
        {step === "conclusao" && (
          <div className="space-y-6 text-center">
            <div className="flex justify-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-full bg-primary/10">
                <PartyPopper className="h-10 w-10 text-primary" />
              </div>
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Tudo pronto! 🎉</h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                Seu cardápio já tem uma categoria e um produto. Agora você pode explorar todas as funcionalidades do sistema: comandas, caixa, relatórios e muito mais.
              </p>
            </div>
            <Button
              onClick={handleConcluir}
              disabled={saving}
              className="w-full h-12 rounded-xl text-base font-bold"
            >
              {saving ? "Finalizando..." : "Começar a usar"}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
