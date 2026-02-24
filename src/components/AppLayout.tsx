import { useState } from "react";
import { Menu, Building2 } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SidebarStateProvider } from "@/contexts/SidebarStateContext";
import { SpeedInsights } from "@vercel/speed-insights/react";

interface AppLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function AppLayout({ children, title }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { usuario } = useAuth();
  const { isGrupo, unidadeAtiva } = useUnidades();
  const navigate = useNavigate();

  return (
    <SidebarStateProvider>
      <div className="flex h-screen w-full bg-background overflow-hidden">
        <AppSidebar
          mobileOpen={mobileOpen}
          onMobileClose={() => setMobileOpen(false)}
        />

        {/* Main content */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Header */}
          <header className="flex items-center gap-3 px-4 h-14 border-b border-border/60 bg-background/80 backdrop-blur-xl shrink-0">

            {/* Hambúrguer — só mobile */}
            <button
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shrink-0 z-10"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Título / saudação */}
            <div className="flex-1 min-w-0">
              {title ? (
                <h1 className="text-sm font-semibold text-foreground truncate">{title}</h1>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <p className="text-sm font-semibold text-foreground truncate">
                    Bem-vindo, {usuario?.nome.split(" ")[0]}
                  </p>
                  {isGrupo && unidadeAtiva && (
                    <Badge variant="outline" className="text-xs shrink-0">
                      {unidadeAtiva.nome}
                    </Badge>
                  )}
                </div>
              )}
            </div>

            {/* Ações do header */}
            {isGrupo && (
              <button
                className="flex h-9 w-9 items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors shrink-0"
                onClick={() => navigate("/selecionar-unidade")}
                title="Trocar unidade"
              >
                <Building2 className="h-4 w-4" />
              </button>
            )}
          </header>

          {/* Conteúdo */}
          <main className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom,0px)]">
            {children}
          </main>
        </div>
      </div>
      <SpeedInsights />
    </SidebarStateProvider>
  );
}