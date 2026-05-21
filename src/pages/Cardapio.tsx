import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import CategoriasTab from "@/components/cardapio/CategoriasTab";
import ProdutosTab from "@/components/cardapio/ProdutosTab";
import { ArrowLeft, Tag, UtensilsCrossed, Upload } from "lucide-react";
import { UsageBadge } from "@/components/UsageBadge";
import { Button } from "@/components/ui/button";

export default function Cardapio() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(window.location.search);
  const initialTab = searchParams.get("tab") === "categorias" ? "categorias" : "produtos";
  const [activeTab, setActiveTab] = useState(initialTab);
  

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  // No blocking spinner — ProtectedRoute already handles auth loading

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";

  return (
    <div className="min-h-full bg-background p-4 font-sans text-foreground sm:p-6 lg:p-8 selection:bg-orange-400 selection:text-black relative">
      
      <div className="mx-auto max-w-[1400px]">

        {/* Header */}
        <header className="mb-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate("/")}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-3xl font-bold leading-tight text-foreground">Cardápio</h1>
              <p className="text-xs text-muted-foreground">Gerencie seus produtos e categorias</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <UsageBadge chave="produtos" />
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate("/importar-ifood")}
                className="gap-2"
              >
                <Upload className="h-4 w-4" />
                Importar iFood
              </Button>
            )}
          </div>
        </header>

        {/* Tabs */}
        <div className="sticky top-4 z-20 mb-8 flex rounded-[2rem] border border-border bg-card/80 p-2 backdrop-blur-xl shadow-2xl">
          <div className="flex w-full rounded-[1.5rem] bg-muted/40 p-1.5">
            <button
              onClick={() => setActiveTab("produtos")}
              className={`flex-1 flex items-center justify-center gap-2 rounded-[1.2rem] px-6 py-3 text-sm font-bold transition-all ${activeTab === "produtos" ? "bg-secondary text-foreground shadow-lg" : "text-muted-foreground hover:text-foreground"}`}
              data-tour="tab-produtos"
            >
              <UtensilsCrossed className={`h-4 w-4 ${activeTab === "produtos" ? "text-orange-400" : ""}`} />
              Produtos
            </button>

            {isAdmin && (
              <button
                onClick={() => setActiveTab("categorias")}
                className={`flex-1 flex items-center justify-center gap-2 rounded-[1.2rem] px-6 py-3 text-sm font-bold transition-all ${activeTab === "categorias" ? "bg-secondary text-foreground shadow-lg" : "text-muted-foreground hover:text-foreground"}`}
                data-tour="tab-categorias"
              >
                <Tag className={`h-4 w-4 ${activeTab === "categorias" ? "text-orange-400" : ""}`} />
                Categorias
              </button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="rounded-[2.5rem] border border-border bg-card/30 p-4 md:p-8 backdrop-blur-sm min-h-[500px]" data-tour="conteudo-cardapio">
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
