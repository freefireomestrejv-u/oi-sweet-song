import { useAuth } from "@/hooks/useAuth";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { BookOpen, ClipboardList, LogOut, Settings, Wallet, BarChart3, Package } from "lucide-react";

export default function Dashboard() {
  const { usuario, loading, signOut } = useAuth();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const modules = [
    {
      label: "Comandas",
      icon: ClipboardList,
      path: "/comandas",
      description: "Abrir, gerenciar e fechar comandas",
    },
    {
      label: "Cardápio",
      icon: BookOpen,
      path: "/cardapio",
      description: "Categorias e produtos",
      adminOnly: true,
    },
    {
      label: "Caixa",
      icon: Wallet,
      path: "/caixa",
      description: "Abertura, controle de turno e fechamento de caixa",
    },
    {
      label: "Estoque",
      icon: Package,
      path: "/estoque",
      description: "Controle de estoque por produto",
      adminOnly: true,
    },
    {
      label: "Relatórios",
      icon: BarChart3,
      path: "/relatorios",
      description: "Faturamento, produtos mais vendidos e performance por atendente",
      adminOnly: true,
    },
    {
      label: "Configurações",
      icon: Settings,
      path: "/configuracoes",
      description: "Estilo de comanda e preferências",
      adminOnly: true,
    },
  ];

  const visibleModules = modules.filter(
    (m) => !m.adminOnly || usuario.tipo === "admin"
  );

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center justify-between">
        <h1 className="text-xl font-bold text-foreground">Painel</h1>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">{usuario.nome}</span>
          <Button variant="ghost" size="icon" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-3">
        {visibleModules.map((m) => (
          <Card
            key={m.path}
            className="cursor-pointer hover:bg-accent/50 transition-colors"
            onClick={() => navigate(m.path)}
          >
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <m.icon className="h-6 w-6 text-primary shrink-0" />
              <div>
                <span className="font-semibold text-foreground">{m.label}</span>
                <p className="text-sm text-muted-foreground">{m.description}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
