import { Suspense } from "react";
import { Menu, Building2 } from "lucide-react";
import { AppSidebar, MobileSidebar } from "@/components/AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { useNavigate, Outlet } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { useSidebarState } from "@/contexts/SidebarStateContext";
import { SpeedInsights } from "@vercel/speed-insights/react";
import PageSkeleton from "@/components/PageSkeleton";

interface AppLayoutProps {
  children?: React.ReactNode;
  title?: string;
}

export function AppLayout({ children, title }: AppLayoutProps) {
  const { mobileOpen, setMobileOpen } = useSidebarState();
  const { usuario } = useAuth();
  const { isGrupo, unidadeAtiva } = useUnidades();
  const { plano } = usePlano();
  const navigate = useNavigate();

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <AppSidebar
        onNavigate={() => setMobileOpen(false)}
      />
      <MobileSidebar
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
        {/* Header — always visible, never pushed away */}
        <header className="flex items-center gap-4 px-4 h-14 border-b border-border/60 bg-background/80 backdrop-blur-xl shrink-0 relative z-20">

          {/* Hambúrguer — só mobile */}
          <button
            className="flex md:hidden h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0 z-10"
            onClick={() => setMobileOpen(true)}
            aria-label="Abrir menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Título / saudação */}
          <div className="flex-1 min-w-0">
            {title && (
              <h1 className="text-sm font-semibold text-foreground truncate">{title}</h1>
            )}
          </div>

          {/* Ações do header */}
          {isGrupo && plano?.nome !== "Início" && (
            <button
              className="flex h-9 w-9 items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors shrink-0"
              onClick={() => navigate("/selecionar-unidade")}
              aria-label="Trocar unidade"
            >
              <Building2 className="h-4 w-4" />
            </button>
          )}
        </header>

        {/* Conteúdo — sem animação para evitar tela preta no mobile */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-[calc(env(safe-area-inset-bottom,0px)+5rem)]">
          {children || (
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
