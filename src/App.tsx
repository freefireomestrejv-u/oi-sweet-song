import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider, keepPreviousData } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { usePermissoes, PermissoesProvider } from "@/hooks/usePermissoes";
import { AuthProvider, useAuth } from "@/hooks/useAuth";
import { useUnidades, UnidadesProvider } from "@/hooks/useUnidades";
import { PlanoProvider } from "@/hooks/usePlano";
import { SidebarStateProvider } from "@/contexts/SidebarStateContext";
import { ThemeProvider } from "next-themes";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/AppLayout";
import PremiumLoader from "@/components/PremiumLoader";
import PageSkeleton from "@/components/PageSkeleton";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { ChamadaListener } from "@/components/ChamadaListener";
import PlanoGuard from "@/components/PlanoGuard";
import React, { Suspense, useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { usePrefetchCriticalData } from "@/hooks/usePrefetchCriticalData";

// ── Lazy-loaded pages ──
const Login = React.lazy(() => import("./pages/Login"));
const Cadastro = React.lazy(() => import("./pages/Cadastro"));
const LandingPage = React.lazy(() => import("./pages/LandingPage"));
const ResetPassword = React.lazy(() => import("./pages/ResetPassword"));
const PagamentoSucesso = React.lazy(() => import("./pages/PagamentoSucesso"));
const Upgrade = React.lazy(() => import("./pages/Upgrade"));
const SelecionarUnidade = React.lazy(() => import("./pages/SelecionarUnidade"));
const Cozinha = React.lazy(() => import("./pages/Cozinha"));
const CentralBalcao = React.lazy(() => import("./pages/CentralBalcao"));
const Dashboard = React.lazy(() => import("./pages/Dashboard"));
const DashboardConsolidado = React.lazy(() => import("./pages/DashboardConsolidado"));
const Cardapio = React.lazy(() => import("./pages/Cardapio"));
const Comandas = React.lazy(() => import("./pages/Comandas"));
const ComandaDetalhe = React.lazy(() => import("./pages/ComandaDetalhe"));
const NovaComanda = React.lazy(() => import("./pages/NovaComanda"));
const Caixa = React.lazy(() => import("./pages/Caixa"));
const Relatorios = React.lazy(() => import("./pages/Relatorios"));
const Estoque = React.lazy(() => import("./pages/Estoque"));
const Insumos = React.lazy(() => import("./pages/Insumos"));
const Configuracoes = React.lazy(() => import("./pages/Configuracoes"));
const Preparos = React.lazy(() => import("./pages/Preparos"));
const Producao = React.lazy(() => import("./pages/Producao"));

const GastosFinanceiros = React.lazy(() => import("./pages/GastosFinanceiros"));
const HistoricoFinanceiro = React.lazy(() => import("./pages/HistoricoFinanceiro"));
const ProjecaoEstoque = React.lazy(() => import("./pages/ProjecaoEstoque"));
const MixIdeal = React.lazy(() => import("./pages/MixIdeal"));
const Metas = React.lazy(() => import("./pages/Metas"));
const DRE = React.lazy(() => import("./pages/DRE"));
const VendasRapidas = React.lazy(() => import("./pages/VendasRapidas"));
const Funcionarios = React.lazy(() => import("./pages/Funcionarios"));
const CargosPage = React.lazy(() => import("./pages/CargosPage"));
const Promocoes = React.lazy(() => import("./pages/Promocoes"));
const CardapioDigitalAdmin = React.lazy(() => import("./pages/CardapioDigitalAdmin"));
const CardapioDigitalPublico = React.lazy(() => import("./pages/CardapioDigitalPublico"));
const ConsultorIA = React.lazy(() => import("./pages/ConsultorIA"));
const Compras = React.lazy(() => import("./pages/Compras"));
const Notas = React.lazy(() => import("./pages/Notas"));
const Chamadas = React.lazy(() => import("./pages/Chamadas"));
const Alteracoes = React.lazy(() => import("./pages/Alteracoes"));
const ImportarIfood = React.lazy(() => import("./pages/ImportarIfood"));
const Fiado = React.lazy(() => import("./pages/Fiado"));
const CardapioDigitalLanding = React.lazy(() => import("./pages/CardapioDigitalLanding"));
const LandingEspetinho = React.lazy(() => import("./pages/LandingEspetinho"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const ExtratoPublico = React.lazy(() => import("./pages/ExtratoPublico"));
const OnboardingWizard = React.lazy(() => import("./components/OnboardingWizard"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,       // 5 min — no refetch on navigation
      gcTime: 1000 * 60 * 10,          // 10 min — keep unused cache
      refetchOnWindowFocus: false,
      retry: 1,
      placeholderData: keepPreviousData, // show old data instantly while refetching
    },
  },
});

const PageFallback = () => <PageSkeleton />;

function HomeRedirect() {
  const { usuario, user, loading } = useAuth();
  const { podeVerModulo, loading: permLoading } = usePermissoes();
  const { estabelecimentoAtivoId } = useUnidades();
  const [onboardingState, setOnboardingState] = useState<{ checked: boolean; needed: boolean; step: number }>({ checked: false, needed: false, step: 1 });

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  // Prefetch critical data as soon as user is authenticated
  usePrefetchCriticalData(estabId);

  useEffect(() => {
    if (!usuario || usuario.tipo !== "admin" || !estabId) {
      setOnboardingState({ checked: true, needed: false, step: 1 });
      return;
    }
    supabase
      .from("estabelecimentos")
      .select("onboarding_concluido, onboarding_step")
      .eq("id", estabId)
      .single()
      .then(({ data }) => {
        const concluido = (data as any)?.onboarding_concluido === true;
        const step = (data as any)?.onboarding_step ?? 1;
        setOnboardingState({ checked: true, needed: !concluido, step: step < 1 ? 1 : step });
      });
  }, [usuario, estabId]);

  if (loading || (user && !usuario) || (usuario && usuario.tipo !== "admin" && permLoading) || (usuario && usuario.tipo === "admin" && !onboardingState.checked)) {
    return <PageFallback />;
  }
  if (!usuario) return (
    <Suspense fallback={<PageFallback />}>
      <LandingPage />
    </Suspense>
  );

  // Admin needs onboarding
  if (usuario.tipo === "admin" && onboardingState.needed) {
    return (
      <Suspense fallback={<PageFallback />}>
        <OnboardingWizard
          estabelecimentoId={estabId!}
          initialStep={onboardingState.step}
          onComplete={() => setOnboardingState({ checked: true, needed: false, step: 8 })}
        />
      </Suspense>
    );
  }

  // Funcionários nunca veem o dashboard — redirecionar para primeiro módulo disponível
  if (usuario.tipo !== "admin") {
    const moduloRotas: { modulo: string; path: string }[] = [
      { modulo: "comandas", path: "/comandas" },
      { modulo: "central_balcao", path: "/central-balcao" },
      { modulo: "producao", path: "/producao" },
      { modulo: "vendas_rapidas", path: "/vendas-rapidas" },
      { modulo: "caixa", path: "/caixa" },
      { modulo: "cardapio", path: "/cardapio" },
      { modulo: "financeiro", path: "/gastos-financeiros" },
      { modulo: "relatorios", path: "/relatorios" },
      { modulo: "estoque", path: "/estoque" },
      { modulo: "insumos", path: "/insumos" },
      { modulo: "preparos", path: "/preparos" },
    ];
    const primeiro = moduloRotas.find(m => podeVerModulo(m.modulo));
    if (primeiro) {
      return <Navigate to={primeiro.path} replace />;
    }
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="text-center space-y-2">
            <p className="text-lg font-semibold text-white/80">Você não possui módulos habilitados.</p>
            <p className="text-sm text-zinc-500">Solicite ao administrador.</p>
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <Suspense fallback={<PageFallback />}>
        <Dashboard />
      </Suspense>
    </AppLayout>
  );
}

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="dark" storageKey="vaibly-theme">
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <PermissoesProvider>
              <PlanoProvider>
              <UnidadesProvider>
              <SidebarStateProvider>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    {/* ── Pages without sidebar ── */}
                    <Route path="/landing" element={<LandingPage />} />
                    <Route path="/cardapio-digital" element={<CardapioDigitalLanding />} />
                    <Route path="/espetinho" element={<LandingEspetinho />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/cadastro" element={<Cadastro />} />
                    <Route path="/pagamento-sucesso" element={<PagamentoSucesso />} />
                    <Route path="/upgrade" element={<ProtectedRoute><Upgrade /></ProtectedRoute>} />
                    <Route path="/selecionar-unidade" element={<ProtectedRoute><SelecionarUnidade /></ProtectedRoute>} />
                    <Route path="/cozinha" element={<ProtectedRoute><PlanoGuard><Cozinha /></PlanoGuard></ProtectedRoute>} />
                    <Route path="/central-balcao" element={<ProtectedRoute><PlanoGuard><CentralBalcao /></PlanoGuard></ProtectedRoute>} />
                    <Route path="/cardapio-digital-admin" element={<ProtectedRoute><PlanoGuard><CardapioDigitalAdmin /></PlanoGuard></ProtectedRoute>} />

                    {/* ── Pages with persistent sidebar layout ── */}
                    <Route path="/" element={<HomeRedirect />} />
                    <Route element={<ProtectedRoute><PlanoGuard><AppLayout /></PlanoGuard></ProtectedRoute>}>
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route path="/dashboard-consolidado" element={<DashboardConsolidado />} />
                      <Route path="/cardapio" element={<Cardapio />} />
                      <Route path="/comandas" element={<Comandas />} />
                      <Route path="/comandas/nova" element={<NovaComanda />} />
                      <Route path="/comandas/:id" element={<ComandaDetalhe />} />
                      <Route path="/caixa" element={<Caixa />} />
                      <Route path="/relatorios" element={<Relatorios />} />
                      <Route path="/estoque" element={<Estoque />} />
                      <Route path="/insumos" element={<Insumos />} />
                      <Route path="/configuracoes" element={<Configuracoes />} />
                      <Route path="/preparos" element={<Preparos />} />
                      <Route path="/producao" element={<Producao />} />
                      
                      <Route path="/gastos-financeiros" element={<GastosFinanceiros />} />
                      <Route path="/historico-financeiro" element={<HistoricoFinanceiro />} />
                      <Route path="/projecao-estoque" element={<ProjecaoEstoque />} />
                      <Route path="/mix-ideal" element={<MixIdeal />} />
                      <Route path="/metas" element={<Metas />} />
                      <Route path="/dre" element={<DRE />} />
                      <Route path="/vendas-rapidas" element={<VendasRapidas />} />
                      <Route path="/funcionarios" element={<Funcionarios />} />
                      <Route path="/cargos" element={<CargosPage />} />
                      <Route path="/promocoes" element={<Promocoes />} />
                      
                      <Route path="/consultor-ia" element={<ConsultorIA />} />
                      <Route path="/compras" element={<Compras />} />
                      <Route path="/notas" element={<Notas />} />
                      <Route path="/chamadas" element={<Chamadas />} />
                      <Route path="/alteracoes" element={<Alteracoes />} />
                      <Route path="/importar-ifood" element={<ImportarIfood />} />
                      <Route path="/fiado" element={<Fiado />} />
                    </Route>
                    {/* Public digital menu (no auth required) */}
                    <Route path="/cardapio-digital/:slug" element={<CardapioDigitalPublico />} />
                    <Route path="/extrato/:clienteId" element={<ExtratoPublico />} />
                    <Route path="*" element={<NotFound />} />
                  </Routes>
                </Suspense>
                <ChamadaListener />
                <SpeedInsights />
              </SidebarStateProvider>
              </UnidadesProvider>
              </PlanoProvider>
            </PermissoesProvider>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ThemeProvider>
);

export default App;
