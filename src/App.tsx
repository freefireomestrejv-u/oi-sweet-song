import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { PermissoesProvider } from "@/hooks/usePermissoes";
import { UnidadesProvider } from "@/hooks/useUnidades";
import { PlanoProvider } from "@/hooks/usePlano";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import Login from "./pages/Login";
import Cadastro from "./pages/Cadastro";
import Cardapio from "./pages/Cardapio";
import Comandas from "./pages/Comandas";
import ComandaDetalhe from "./pages/ComandaDetalhe";
import Caixa from "./pages/Caixa";
import Relatorios from "./pages/Relatorios";
import Estoque from "./pages/Estoque";
import Insumos from "./pages/Insumos";
import Dashboard from "./pages/Dashboard";
import Configuracoes from "./pages/Configuracoes";
import Preparos from "./pages/Preparos";
import Cozinha from "./pages/Cozinha";
import CentralBalcao from "./pages/CentralBalcao";
import Producao from "./pages/Producao";
import DashboardGerencial from "./pages/DashboardGerencial";
import DashboardConsolidado from "./pages/DashboardConsolidado";
import GastosFinanceiros from "./pages/GastosFinanceiros";
import HistoricoFinanceiro from "./pages/HistoricoFinanceiro";
import ProjecaoEstoque from "./pages/ProjecaoEstoque";
import MixIdeal from "./pages/MixIdeal";
import Metas from "./pages/Metas";
import SelecionarUnidade from "./pages/SelecionarUnidade";
import NotFound from "./pages/NotFound";
import LandingPage from "./pages/LandingPage";
import ResetPassword from "./pages/ResetPassword";
import PremiumLoader from "@/components/PremiumLoader";
import DRE from "./pages/DRE";
import VendasRapidas from "./pages/VendasRapidas";
import PagamentoSucesso from "./pages/PagamentoSucesso";
import { SpeedInsights } from "@vercel/speed-insights/react";

const queryClient = new QueryClient();

function HomeRedirect() {
  const { usuario, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-full flex items-center justify-center">
        <PremiumLoader />
      </div>
    );
  }
  if (!usuario) return <LandingPage />;
  return <Dashboard />;
}

// Wrapper: pages that DON'T use the sidebar layout
const NO_SIDEBAR_PATHS = ["/login", "/cadastro", "/selecionar-unidade", "/cozinha", "/central-balcao"];

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <PermissoesProvider>
            <UnidadesProvider>
            <PlanoProvider>
              <Routes>
                {/* ── Pages without sidebar ── */}
                <Route path="/landing" element={<LandingPage />} />
                <Route path="/login" element={<Login />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/cadastro" element={<Cadastro />} />
                <Route path="/pagamento-sucesso" element={<PagamentoSucesso />} />
                <Route path="/selecionar-unidade" element={<ProtectedRoute><SelecionarUnidade /></ProtectedRoute>} />
                <Route path="/cozinha" element={<ProtectedRoute><Cozinha /></ProtectedRoute>} />
                <Route path="/central-balcao" element={<ProtectedRoute><CentralBalcao /></ProtectedRoute>} />

                {/* ── Pages with sidebar ── */}
                <Route path="/" element={<HomeRedirect />} />
                <Route path="/dashboard" element={<ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>} />
                <Route path="/dashboard-consolidado" element={<ProtectedRoute><AppLayout><DashboardConsolidado /></AppLayout></ProtectedRoute>} />
                <Route path="/cardapio" element={<ProtectedRoute><AppLayout><Cardapio /></AppLayout></ProtectedRoute>} />
                <Route path="/comandas" element={<ProtectedRoute><AppLayout><Comandas /></AppLayout></ProtectedRoute>} />
                <Route path="/comandas/:id" element={<ProtectedRoute><AppLayout><ComandaDetalhe /></AppLayout></ProtectedRoute>} />
                <Route path="/caixa" element={<ProtectedRoute><AppLayout><Caixa /></AppLayout></ProtectedRoute>} />
                <Route path="/relatorios" element={<ProtectedRoute><AppLayout><Relatorios /></AppLayout></ProtectedRoute>} />
                <Route path="/estoque" element={<ProtectedRoute><AppLayout><Estoque /></AppLayout></ProtectedRoute>} />
                <Route path="/insumos" element={<ProtectedRoute><AppLayout><Insumos /></AppLayout></ProtectedRoute>} />
                <Route path="/configuracoes" element={<ProtectedRoute><AppLayout><Configuracoes /></AppLayout></ProtectedRoute>} />
                <Route path="/preparos" element={<ProtectedRoute><AppLayout><Preparos /></AppLayout></ProtectedRoute>} />
                <Route path="/producao" element={<ProtectedRoute><AppLayout><Producao /></AppLayout></ProtectedRoute>} />
                <Route path="/dashboard-gerencial" element={<ProtectedRoute><AppLayout><DashboardGerencial /></AppLayout></ProtectedRoute>} />
                <Route path="/gastos-financeiros" element={<ProtectedRoute><AppLayout><GastosFinanceiros /></AppLayout></ProtectedRoute>} />
                <Route path="/historico-financeiro" element={<ProtectedRoute><AppLayout><HistoricoFinanceiro /></AppLayout></ProtectedRoute>} />
                <Route path="/projecao-estoque" element={<ProtectedRoute><AppLayout><ProjecaoEstoque /></AppLayout></ProtectedRoute>} />
                <Route path="/mix-ideal" element={<ProtectedRoute><AppLayout><MixIdeal /></AppLayout></ProtectedRoute>} />
                <Route path="/metas" element={<ProtectedRoute><AppLayout><Metas /></AppLayout></ProtectedRoute>} />
                <Route path="/dre" element={<ProtectedRoute><AppLayout><DRE /></AppLayout></ProtectedRoute>} />
                <Route path="/vendas-rapidas" element={<ProtectedRoute><AppLayout><VendasRapidas /></AppLayout></ProtectedRoute>} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </PlanoProvider>
            </UnidadesProvider>
          </PermissoesProvider>
        </AuthProvider>
      </BrowserRouter>
      <SpeedInsights />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
