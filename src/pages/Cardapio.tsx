import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import CategoriasTab from "@/components/cardapio/CategoriasTab";
import ProdutosTab from "@/components/cardapio/ProdutosTab";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";

export default function Cardapio() {
  const { usuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground">Cardápio</h1>
      </header>

      <div className="max-w-4xl mx-auto p-4">
        <Tabs defaultValue="produtos">
          <TabsList>
            {isAdmin && <TabsTrigger value="categorias">Categorias</TabsTrigger>}
            <TabsTrigger value="produtos">Produtos</TabsTrigger>
          </TabsList>

          {isAdmin && (
            <TabsContent value="categorias">
              <CategoriasTab estabelecimentoId={usuario.estabelecimento_id} />
            </TabsContent>
          )}

          <TabsContent value="produtos">
            <ProdutosTab
              estabelecimentoId={usuario.estabelecimento_id}
              isAdmin={isAdmin}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
