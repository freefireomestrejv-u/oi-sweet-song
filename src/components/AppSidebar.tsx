import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  BookOpen, ClipboardList, Settings, Wallet,
  BarChart3, Package, Boxes, FlaskConical,
  ConciergeBell, ChefHat, LayoutDashboard, Receipt,
  Globe, Target, TrendingUp, ChevronDown, ChevronRight,
  LogOut, Building2, Sun, Moon, Home,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// ── Types ──────────────────────────────────────────────────
interface MenuItem {
  icon: React.ElementType;
  label: string;
  path: string;
  badge?: string;
  highlight?: boolean;
}
interface MenuGroup {
  label: string;
  items: MenuItem[];
}

// ── Sidebar Item ───────────────────────────────────────────
function SidebarItem({
  icon: Icon,
  label,
  path,
  badge,
  highlight,
  collapsed,
  onClick,
}: MenuItem & { collapsed: boolean; onClick?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = location.pathname === path || (path !== "/" && location.pathname.startsWith(path));

  const handleClick = () => {
    navigate(path);
    onClick?.();
  };

  return (
    <button
      onClick={handleClick}
      title={collapsed ? label : undefined}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150 group relative",
        isActive
          ? "bg-primary/10 text-primary font-semibold"
          : highlight
          ? "text-foreground hover:bg-primary/5"
          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
        collapsed && "justify-center px-2"
      )}
    >
      <Icon className={cn("h-4 w-4 shrink-0", isActive ? "text-primary" : highlight ? "text-primary/70" : "")} />
      {!collapsed && (
        <>
          <span className="text-sm flex-1 truncate">{label}</span>
          {badge && (
            <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4 shrink-0">{badge}</Badge>
          )}
        </>
      )}
      {isActive && !collapsed && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
      )}
    </button>
  );
}

// ── Collapsible sub-group ──────────────────────────────────
function SubGroup({
  icon: Icon,
  label,
  items,
  collapsed,
  onNavigate,
}: {
  icon: React.ElementType;
  label: string;
  items: MenuItem[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const anyActive = items.some(i => location.pathname.startsWith(i.path));
  const [open, setOpen] = useState(anyActive);

  if (collapsed) {
    return (
      <>
        {items.map(item => (
          <SidebarItem key={item.path} {...item} collapsed={collapsed} onClick={onNavigate} />
        ))}
      </>
    );
  }

  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        className={cn(
          "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all duration-150",
          anyActive ? "text-primary font-semibold" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="text-sm flex-1">{label}</span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <div className="ml-4 mt-0.5 border-l border-border pl-3 space-y-0.5">
          {items.map(item => (
            <button
              key={item.path}
              onClick={() => { navigate(item.path); onNavigate?.(); }}
              className={cn(
                "w-full flex items-center gap-2.5 px-2 py-2 rounded-md text-left text-sm transition-colors",
                location.pathname === item.path
                  ? "text-primary font-medium"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="h-3.5 w-3.5 shrink-0" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Sidebar Content ────────────────────────────────────────
function SidebarContent({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { usuario, signOut } = useAuth();
  const { unidades, unidadeAtiva, isGrupo } = useUnidades();
  const navigate = useNavigate();

  if (!usuario) return null;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";

  // Build groups based on permissions
  const groups: (MenuGroup | "subgroup")[] = [];

  // VISÃO GERAL
  const visaoItems: MenuItem[] = [{ icon: Home, label: "Dashboard", path: "/" }];
  if (isAdmin && isGrupo) visaoItems.push({ icon: Globe, label: "Visão Consolidada", path: "/dashboard-consolidado", badge: "Grupo", highlight: true });
  if (isAdmin) visaoItems.push({ icon: LayoutDashboard, label: "Dashboard Gerencial", path: "/dashboard-gerencial" });
  if (isAdmin) visaoItems.push({ icon: Target, label: "Metas & Projeção", path: "/metas", badge: "Novo", highlight: true });
  groups.push({ label: "Visão Geral", items: visaoItems });

  // OPERAÇÕES
  const opItems: MenuItem[] = [];
  if (!isBalconista) opItems.push({ icon: ClipboardList, label: "Comandas", path: "/comandas" });
  if (isAdmin || isBalconista) opItems.push({ icon: ConciergeBell, label: "Central do Balcão", path: "/central-balcao" });
  if (!isBalconista) opItems.push({ icon: ChefHat, label: "Painel de Produção", path: "/producao" });
  opItems.push({ icon: Wallet, label: "Caixa", path: "/caixa" });
  if (opItems.length > 0) groups.push({ label: "Operações", items: opItems });

  // CARDÁPIO
  if (isAdmin) groups.push({ label: "Cardápio", items: [{ icon: BookOpen, label: "Cardápio", path: "/cardapio" }] });

  // FINANCEIRO
  const finItems: MenuItem[] = [];
  if (isAdmin) finItems.push({ icon: Receipt, label: "Gestão de Gastos", path: "/gastos-financeiros" });
  if (isAdmin) finItems.push({ icon: BarChart3, label: "Relatórios", path: "/relatorios" });
  if (finItems.length > 0) groups.push({ label: "Financeiro", items: finItems });

  // ESTOQUE & PRODUÇÃO
  const estItems: MenuItem[] = [];
  if (isAdmin) estItems.push({ icon: Package, label: "Estoque", path: "/estoque" });
  if (isAdmin) estItems.push({ icon: Boxes, label: "Insumos", path: "/insumos" });
  if (isAdmin) estItems.push({ icon: FlaskConical, label: "Preparos", path: "/preparos" });
  if (estItems.length > 0) groups.push({ label: "Estoque & Produção", items: estItems });

  // CONFIGURAÇÕES
  if (isAdmin) groups.push({ label: "Sistema", items: [{ icon: Settings, label: "Configurações", path: "/configuracoes" }] });

  return (
    <div className="flex flex-col h-full">
      {/* Logo / Brand */}
      <div className={cn("flex items-center gap-3 px-4 py-5 border-b border-border/60 shrink-0", collapsed && "justify-center px-2")}>
        <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center shrink-0">
          <TrendingUp className="h-4 w-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground leading-none truncate">RestaurantOS</p>
            {isGrupo && unidadeAtiva && (
              <p className="text-xs text-muted-foreground truncate mt-0.5">{unidadeAtiva.nome}</p>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-4">
        {(groups as MenuGroup[]).map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <SidebarItem key={item.path} {...item} collapsed={collapsed} onClick={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className={cn("border-t border-border/60 p-3 shrink-0 space-y-1", collapsed && "flex flex-col items-center")}>
        {isGrupo && (
          <button
            onClick={() => { navigate("/selecionar-unidade"); onNavigate?.(); }}
            title={collapsed ? "Trocar unidade" : undefined}
            className={cn(
              "flex items-center gap-2.5 px-3 py-2 rounded-lg w-full text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors",
              collapsed && "justify-center px-2 w-auto"
            )}
          >
            <Building2 className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Trocar unidade</span>}
          </button>
        )}
        <button
          onClick={signOut}
          title={collapsed ? "Sair" : undefined}
          className={cn(
            "flex items-center gap-2.5 px-3 py-2 rounded-lg w-full text-sm text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors",
            collapsed && "justify-center px-2 w-auto"
          )}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
        {!collapsed && (
          <p className="text-xs text-muted-foreground px-3 py-1 truncate">{usuario.nome} · {usuario.tipo}</p>
        )}
      </div>
    </div>
  );
}

// ── Main exported component ────────────────────────────────
export function AppSidebar({
  mobileOpen,
  onMobileClose,
}: {
  mobileOpen: boolean;
  onMobileClose: () => void;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      {/* ── Mobile overlay ── */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* ── Mobile drawer ── */}
      <aside
        className={cn(
          "fixed top-0 left-0 h-full z-50 w-72 bg-card border-r border-border shadow-2xl transition-transform duration-300 ease-in-out md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <SidebarContent collapsed={false} onNavigate={onMobileClose} />
      </aside>

      {/* ── Desktop sidebar ── */}
      <aside
        className={cn(
          "hidden md:flex flex-col h-screen sticky top-0 bg-card border-r border-border transition-all duration-200 shrink-0",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div className="absolute -right-3 top-[72px] z-10">
          <button
            onClick={() => setCollapsed(c => !c)}
            className="h-6 w-6 rounded-full bg-background border border-border shadow-sm flex items-center justify-center hover:bg-muted transition-colors"
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", collapsed ? "" : "rotate-180")} />
          </button>
        </div>
        <SidebarContent collapsed={collapsed} />
      </aside>
    </>
  );
}
