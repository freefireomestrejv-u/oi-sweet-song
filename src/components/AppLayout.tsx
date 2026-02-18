import { useState } from "react";
import { Menu, Sun, Moon, Building2 } from "lucide-react";
import { AppSidebar } from "@/components/AppSidebar";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

// Dark mode toggle — persisted in html class
function useDarkMode() {
  const [dark, setDark] = useState(() => {
    if (typeof window !== "undefined") {
      return document.documentElement.classList.contains("dark") ||
        window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  const toggle = () => {
    setDark(d => {
      const next = !d;
      if (next) document.documentElement.classList.add("dark");
      else document.documentElement.classList.remove("dark");
      return next;
    });
  };

  return { dark, toggle };
}

interface AppLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export function AppLayout({ children, title }: AppLayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { dark, toggle } = useDarkMode();
  const { usuario } = useAuth();
  const { isGrupo, unidadeAtiva } = useUnidades();
  const navigate = useNavigate();

  return (
    <div className="flex h-screen w-full bg-background overflow-hidden">
      <AppSidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile/Desktop header */}
        <header className="flex items-center gap-3 px-4 h-14 border-b border-border/60 bg-background/80 backdrop-blur-xl shrink-0">
          {/* Hamburger — mobile only */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 md:hidden"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="h-4 w-4" />
          </Button>

          {/* Page title / brand */}
          <div className="flex-1 min-w-0">
            {title ? (
              <h1 className="text-sm font-semibold text-foreground truncate">{title}</h1>
            ) : (
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Olá, {usuario?.nome.split(" ")[0]} 👋
                </p>
                {isGrupo && unidadeAtiva && (
                  <Badge variant="outline" className="text-xs">{unidadeAtiva.nome}</Badge>
                )}
              </div>
            )}
          </div>

          {/* Header actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isGrupo && (
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => navigate("/selecionar-unidade")} title="Trocar unidade">
                <Building2 className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={toggle} title="Alternar tema">
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        {/* Scrollable page content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
