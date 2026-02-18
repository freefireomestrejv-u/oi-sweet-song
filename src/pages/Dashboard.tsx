import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  BookOpen, ClipboardList, LogOut, Settings, Wallet,
  BarChart3, Package, Boxes, FlaskConical, ChevronRight, UtensilsCrossed, ConciergeBell, ChefHat, LayoutDashboard, Receipt, Building2, Globe, Target,
} from "lucide-react";

export default function Dashboard() {
  const { usuario, loading, signOut } = useAuth();
  const { unidades, unidadeAtiva, isGrupo } = useUnidades();
  const navigate = useNavigate();
  const [producaoOpen, setProducaoOpen] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Painel</h1>
          {isGrupo && unidadeAtiva && (
            <p className="text-xs text-muted-foreground">{unidadeAtiva.nome}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isGrupo && (
            <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => navigate("/selecionar-unidade")}>
              <Building2 className="h-3.5 w-3.5" />
              Trocar
            </Button>
          )}
          <span className="text-sm text-muted-foreground hidden sm:block">{usuario.nome}</span>
          <Button variant="ghost" size="icon" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-3">

        {/* Dashboard Consolidado — apenas quando tem múltiplas unidades */}
        {isAdmin && isGrupo && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors border-primary/30" onClick={() => navigate("/dashboard-consolidado")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <Globe className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">Visão Consolidada</span>
                  <Badge variant="outline" className="text-xs">Grupo</Badge>
                </div>
                <p className="text-sm text-muted-foreground">Métricas de todas as unidades</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {!isBalconista && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/comandas")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <ClipboardList className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Comandas</span>
                <p className="text-sm text-muted-foreground">Abrir, gerenciar e fechar comandas</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Cardápio */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/cardapio")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <BookOpen className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Cardápio</span>
                <p className="text-sm text-muted-foreground">Categorias e produtos</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}


        {/* Painel de Produção — admin e atendente */}
        {!isBalconista && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/producao")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <ChefHat className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Painel de Produção</span>
                <p className="text-sm text-muted-foreground">Controle de preparo e envio por item (cozinha/bar)</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Central do Balcão — admin e balconista */}
        {(isAdmin || isBalconista) && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/central-balcao")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <ConciergeBell className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Central do Balcão</span>
                <p className="text-sm text-muted-foreground">Recebimento em tempo real e impressão manual</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Caixa */}
        <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/caixa")}>
          <CardContent className="flex items-center gap-4 py-4 px-4">
            <Wallet className="h-6 w-6 text-primary shrink-0" />
            <div className="flex-1">
              <span className="font-semibold text-foreground">Caixa</span>
              <p className="text-sm text-muted-foreground">Abertura, controle de turno e fechamento de caixa</p>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </CardContent>
        </Card>

        {/* Gestão de Gastos */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/gastos-financeiros")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <Receipt className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Gestão de Gastos</span>
                <p className="text-sm text-muted-foreground">Gastos fixos, variáveis e histórico financeiro mensal</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Estoque */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/estoque")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <Package className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Estoque</span>
                <p className="text-sm text-muted-foreground">Controle de estoque por produto</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Produção Interna (grupo expansível) */}
        {isAdmin && (
          <Card className="overflow-hidden">
            <CardContent className="p-0">
              <button
                className="w-full flex items-center gap-4 py-4 px-4 hover:bg-accent/50 transition-colors text-left"
                onClick={() => setProducaoOpen(o => !o)}
              >
                <Boxes className="h-6 w-6 text-primary shrink-0" />
                <div className="flex-1">
                  <span className="font-semibold text-foreground">Produção Interna</span>
                  <p className="text-sm text-muted-foreground">Insumos e preparos com cálculo de custo</p>
                </div>
                <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${producaoOpen ? "rotate-90" : ""}`} />
              </button>

              {producaoOpen && (
                <div className="border-t">
                  <button
                    className="w-full flex items-center gap-4 py-3 px-6 hover:bg-accent/50 transition-colors text-left"
                    onClick={() => navigate("/insumos")}
                  >
                    <Boxes className="h-5 w-5 text-muted-foreground shrink-0" />
                    <div className="flex-1">
                      <span className="text-sm font-medium text-foreground">Insumos</span>
                      <p className="text-xs text-muted-foreground">Matérias-primas e ingredientes</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                  <div className="h-px bg-border mx-4" />
                  <button
                    className="w-full flex items-center gap-4 py-3 px-6 hover:bg-accent/50 transition-colors text-left"
                    onClick={() => navigate("/preparos")}
                  >
                    <FlaskConical className="h-5 w-5 text-muted-foreground shrink-0" />
                    <div className="flex-1">
                      <span className="text-sm font-medium text-foreground">Preparos</span>
                      <p className="text-xs text-muted-foreground">Receitas e custo de produção</p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Metas & Projeção */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors border-primary/20 bg-primary/5" onClick={() => navigate("/metas")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <Target className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-foreground">Metas & Projeção</span>
                  <Badge variant="outline" className="text-xs">Novo</Badge>
                </div>
                <p className="text-sm text-muted-foreground">Defina metas, acompanhe projeções e simule cenários</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Dashboard Gerencial */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/dashboard-gerencial")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <LayoutDashboard className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Dashboard Gerencial</span>
                <p className="text-sm text-muted-foreground">Resumo em tempo real, pico de vendas e cancelamentos</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Relatórios */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/relatorios")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <BarChart3 className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Relatórios</span>
                <p className="text-sm text-muted-foreground">Faturamento, produtos mais vendidos e performance</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

        {/* Configurações */}
        {isAdmin && (
          <Card className="cursor-pointer hover:bg-accent/50 transition-colors" onClick={() => navigate("/configuracoes")}>
            <CardContent className="flex items-center gap-4 py-4 px-4">
              <Settings className="h-6 w-6 text-primary shrink-0" />
              <div className="flex-1">
                <span className="font-semibold text-foreground">Configurações</span>
                <p className="text-sm text-muted-foreground">Estilo de comanda e preferências</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        )}

      </div>
    </div>
  );
}
