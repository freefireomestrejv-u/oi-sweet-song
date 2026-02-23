import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import CategoriasTab from "@/components/cardapio/CategoriasTab";
import ProdutosTab from "@/components/cardapio/ProdutosTab";
import OnboardingWizard from "@/components/OnboardingWizard";
import { ArrowLeft, Tag, UtensilsCrossed } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export default function Cardapio() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("produtos");
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  useEffect(() => {
    if (!usuario || usuario.tipo !== "admin" || !estabId) {
      setOnboardingChecked(true);
      return;
    }
    const check = async () => {
      const [estabRes, catRes] = await Promise.all([
        supabase.from("estabelecimentos").select("onboarding_concluido").eq("id", estabId).maybeSingle(),
        supabase.from("categorias").select("id", { count: "exact", head: true }).eq("estabelecimento_id", estabId),
      ]);
      const concluido = (estabRes.data as any)?.onboarding_concluido === true;
      const temCategorias = (catRes.count ?? 0) > 0;
      setShowOnboarding(!concluido && !temCategorias);
      setOnboardingChecked(true);
    };
    check();
  }, [usuario, estabId]);

  if (loading || !onboardingChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#09090b]">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-lime-400 border-t-transparent" />
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  if (showOnboarding && estabId) {
    return (
      <OnboardingWizard
        estabelecimentoId={estabId}
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  const isAdmin = usuario.tipo === "admin";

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
              <h1 className="text-3xl font-bold leading-tight text-white">Cardápio</h1>
              <p className="text-xs text-zinc-500">Gerencie seus produtos e categorias</p>
            </div>
          </div>
        </header>

        {/* Tabs */}
        <div className="sticky top-4 z-20 mb-8 flex rounded-[2rem] border border-zinc-800 bg-zinc-900/80 p-2 backdrop-blur-xl shadow-2xl">
          <div className="flex w-full rounded-[1.5rem] bg-black/40 p-1.5">
            <button
              onClick={() => setActiveTab("produtos")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-[1.2rem] px-6 py-3 text-sm font-bold transition-all ${activeTab === "produtos" ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"}`}
            >
              <UtensilsCrossed className={`h-4 w-4 ${activeTab === "produtos" ? "text-lime-400" : ""}`} />
              Produtos
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab("categorias")}
                className={`flex-1 flex items-center justify-center gap-2 rounded-[1.2rem] px-6 py-3 text-sm font-bold transition-all ${activeTab === "categorias" ? "bg-zinc-800 text-white shadow-lg" : "text-zinc-500 hover:text-zinc-300"}`}
              >
                <Tag className={`h-4 w-4 ${activeTab === "categorias" ? "text-lime-400" : ""}`} />
                Categorias
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="rounded-[2.5rem] border border-zinc-800 bg-zinc-900/30 p-4 md:p-8 backdrop-blur-sm min-h-[500px]">
          {activeTab === "produtos" && (
            <ProdutosTab
              estabelecimentoId={estabId ?? usuario.estabelecimento_id}
              isAdmin={isAdmin}
            />
          )}
          {isAdmin && activeTab === "categorias" && (
            <CategoriasTab estabelecimentoId={estabId ?? usuario.estabelecimento_id} />
          )}
        </div>

      </div>
    </div>
  );
}
