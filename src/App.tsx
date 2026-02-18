import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import ProtectedRoute from "@/components/ProtectedRoute";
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
import GastosFinanceiros from "./pages/GastosFinanceiros";
import HistoricoFinanceiro from "./pages/HistoricoFinanceiro";
import ProjecaoEstoque from "./pages/ProjecaoEstoque";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

function HomeRedirect() {
  const { usuario, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  return <Dashboard />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Cadastro />} />
            <Route
              path="/cardapio"
              element={
                <ProtectedRoute>
                  <Cardapio />
                </ProtectedRoute>
              }
            />
            <Route
              path="/comandas"
              element={
                <ProtectedRoute>
                  <Comandas />
                </ProtectedRoute>
              }
            />
            <Route
              path="/comandas/:id"
              element={
                <ProtectedRoute>
                  <ComandaDetalhe />
                </ProtectedRoute>
              }
            />
            <Route
              path="/caixa"
              element={
                <ProtectedRoute>
                  <Caixa />
                </ProtectedRoute>
              }
            />
            <Route
              path="/relatorios"
              element={
                <ProtectedRoute>
                  <Relatorios />
                </ProtectedRoute>
              }
            />
            <Route
              path="/estoque"
              element={
                <ProtectedRoute>
                  <Estoque />
                </ProtectedRoute>
              }
            />
            <Route
              path="/insumos"
              element={
                <ProtectedRoute>
                  <Insumos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/configuracoes"
              element={
                <ProtectedRoute>
                  <Configuracoes />
                </ProtectedRoute>
              }
            />
            <Route
              path="/preparos"
              element={
                <ProtectedRoute>
                  <Preparos />
                </ProtectedRoute>
              }
            />
            <Route
              path="/cozinha"
              element={
                <ProtectedRoute>
                  <Cozinha />
                </ProtectedRoute>
              }
            />
            <Route
              path="/central-balcao"
              element={
                <ProtectedRoute>
                  <CentralBalcao />
                </ProtectedRoute>
              }
            />
            <Route
              path="/producao"
              element={
                <ProtectedRoute>
                  <Producao />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard-gerencial"
              element={
                <ProtectedRoute>
                  <DashboardGerencial />
                </ProtectedRoute>
              }
            />
            <Route
              path="/gastos-financeiros"
              element={
                <ProtectedRoute>
                  <GastosFinanceiros />
                </ProtectedRoute>
              }
            />
            <Route
              path="/historico-financeiro"
              element={
                <ProtectedRoute>
                  <HistoricoFinanceiro />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projecao-estoque"
              element={
                <ProtectedRoute>
                  <ProjecaoEstoque />
                </ProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <HomeRedirect />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
