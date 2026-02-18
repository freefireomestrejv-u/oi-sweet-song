import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  // Navigation & system
  ChevronDown, ChevronRight, LogOut, Menu,
  // Dashboard / overview
  LayoutGrid, BarChart2, Gauge, Target,
  // Operations
  ScrollText, BellRing, Flame, Banknote,
  // Menu / catalog
  UtensilsCrossed,
  // Financial
  PiggyBank, LineChart,
  // Stock & production
  PackageSearch, Boxes, FlaskConical,
  // Settings
  SlidersHorizontal,
  // Units
  Store, Plus, Check, Loader2, Globe,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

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

// ── Sidebar Nav Item ───────────────────────────────────────
function SidebarItem({
  icon: Icon, label, path, badge, highlight, collapsed, onClick,
}: MenuItem & { collapsed: boolean; onClick?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = location.pathname === path || (path !== "/" && location.pathname.startsWith(path));

  return (
    <button
      onClick={() => { navigate(path); onClick?.(); }}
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
          {badge && <Badge variant="secondary" className="text-xs px-1.5 py-0 h-4 shrink-0">{badge}</Badge>}
        </>
      )}
      {isActive && !collapsed && (
        <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-primary rounded-r-full" />
      )}
    </button>
  );
}

// ── Units panel (inline in sidebar) ───────────────────────
function UnitsPanel({ collapsed }: { collapsed: boolean }) {
  const { usuario } = useAuth();
  const { unidades, unidadeAtiva, selecionarUnidade, recarregar } = useUnidades();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [nomeNova, setNomeNova] = useState("");
  const [criando, setCriando] = useState(false);

  const isAdmin = usuario?.tipo === "admin";

  const handleCriar = async () => {
    if (!nomeNova.trim() || !usuario) return;
    setCriando(true);
    try {
      const { data: meuEstab } = await supabase
        .from("estabelecimentos")
        .select("id, parent_id")
        .eq("id", usuario.estabelecimento_id)
        .single();
      const rootId = (meuEstab as any)?.parent_id ?? meuEstab?.id;
      const { error } = await supabase.rpc("criar_unidade_filha" as any, {
        p_nome: nomeNova.trim(),
        p_parent_id: rootId,
      });
      if (error) throw error;
      toast.success("Unidade criada!");
      setOpenDialog(false);
      setNomeNova("");
      recarregar();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao criar unidade");
    } finally {
      setCriando(false);
    }
  };

  if (collapsed) {
    return (
      <button
        onClick={() => navigate("/selecionar-unidade")}
        title="Gerenciar unidades"
        className="flex items-center justify-center px-2 py-2.5 rounded-lg text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-all w-full"
      >
        <Store className="h-4 w-4 shrink-0" />
      </button>
    );
  }

  return (
    <>
      <div className="rounded-lg border border-border/60 overflow-hidden bg-background/40">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/40"
        >
          <Store className="h-4 w-4 shrink-0 text-muted-foreground" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-foreground truncate">{unidadeAtiva?.nome ?? "Unidade"}</p>
            <p className="text-xs text-muted-foreground">
              {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}
            </p>
          </div>
          {open ? <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
        </button>

        {open && (
          <div className="border-t border-border/60 divide-y divide-border/40">
            {unidades.map(u => (
              <button
                key={u.id}
                onClick={() => selecionarUnidade(u)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors",
                  unidadeAtiva?.id === u.id
                    ? "bg-primary/5 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/40"
                )}
              >
                {unidadeAtiva?.id === u.id
                  ? <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                  : <Store className="h-3.5 w-3.5 shrink-0" />
                }
                <span className="flex-1 truncate">{u.nome}</span>
                {!u.parent_id && unidades.length > 1 && (
                  <span className="text-xs text-muted-foreground">Matriz</span>
                )}
              </button>
            ))}

            {isAdmin && (
              <button
                onClick={() => setOpenDialog(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-sm text-primary hover:bg-primary/5 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Nova unidade</span>
              </button>
            )}
          </div>
        )}
      </div>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>Nova Unidade</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Nome da unidade</Label>
              <Input
                value={nomeNova}
                onChange={e => setNomeNova(e.target.value)}
                placeholder="Ex: Filial Centro"
                onKeyDown={e => e.key === "Enter" && handleCriar()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)}>Cancelar</Button>
            <Button onClick={handleCriar} disabled={criando || !nomeNova.trim()}>
              {criando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Criando...</> : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Sidebar Content ────────────────────────────────────────
function SidebarContent({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { usuario, signOut } = useAuth();
  const { isGrupo } = useUnidades();
  const navigate = useNavigate();

  if (!usuario) return null;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";

  const groups: MenuGroup[] = [];

  // VISÃO GERAL
  const visaoItems: MenuItem[] = [
    { icon: LayoutGrid, label: "Dashboard", path: "/" },
  ];
  if (isAdmin && isGrupo) visaoItems.push({ icon: Globe, label: "Visão Consolidada", path: "/dashboard-consolidado", badge: "Grupo", highlight: true });
  if (isAdmin) visaoItems.push({ icon: Gauge, label: "Dashboard Gerencial", path: "/dashboard-gerencial" });
  if (isAdmin) visaoItems.push({ icon: Target, label: "Metas & Projeção", path: "/metas", badge: "Novo", highlight: true });
  groups.push({ label: "Visão Geral", items: visaoItems });

  // OPERAÇÕES
  const opItems: MenuItem[] = [];
  if (!isBalconista) opItems.push({ icon: ScrollText, label: "Comandas", path: "/comandas" });
  if (isAdmin || isBalconista) opItems.push({ icon: BellRing, label: "Central do Balcão", path: "/central-balcao" });
  if (!isBalconista) opItems.push({ icon: Flame, label: "Painel de Produção", path: "/producao" });
  opItems.push({ icon: Banknote, label: "Caixa", path: "/caixa" });
  if (opItems.length > 0) groups.push({ label: "Operações", items: opItems });

  // CARDÁPIO
  if (isAdmin) groups.push({ label: "Cardápio", items: [{ icon: UtensilsCrossed, label: "Cardápio", path: "/cardapio" }] });

  // FINANCEIRO
  const finItems: MenuItem[] = [];
  if (isAdmin) finItems.push({ icon: PiggyBank, label: "Gestão de Gastos", path: "/gastos-financeiros" });
  if (isAdmin) finItems.push({ icon: LineChart, label: "Relatórios", path: "/relatorios" });
  if (finItems.length > 0) groups.push({ label: "Financeiro", items: finItems });

  // ESTOQUE & PRODUÇÃO
  const estItems: MenuItem[] = [];
  if (isAdmin) estItems.push({ icon: PackageSearch, label: "Estoque", path: "/estoque" });
  if (isAdmin) estItems.push({ icon: Boxes, label: "Insumos", path: "/insumos" });
  if (isAdmin) estItems.push({ icon: FlaskConical, label: "Preparos", path: "/preparos" });
  if (estItems.length > 0) groups.push({ label: "Estoque & Produção", items: estItems });

  // SISTEMA
  if (isAdmin) groups.push({ label: "Sistema", items: [{ icon: SlidersHorizontal, label: "Configurações", path: "/configuracoes" }] });

  return (
    <div className="flex flex-col h-full">
      {/* Brand */}
      <div className={cn("flex items-center gap-3 px-4 py-5 border-b border-border/60 shrink-0", collapsed && "justify-center px-2")}>
        <div className="h-8 w-8 rounded-xl bg-primary flex items-center justify-center shrink-0">
          <BarChart2 className="h-4 w-4 text-primary-foreground" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground leading-none truncate">RestaurantOS</p>
            <p className="text-xs text-muted-foreground mt-0.5">Gestão inteligente</p>
          </div>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-5">
        {/* Units switcher — shown to all if grupo, or to admins always */}
        {(isGrupo || isAdmin) && (
          <div className="space-y-1.5">
            {!collapsed && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5">
                Unidade Ativa
              </p>
            )}
            <UnitsPanel collapsed={collapsed} />
          </div>
        )}

        {groups.map(group => (
          <div key={group.label}>
            {!collapsed && (
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-1.5">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(item => (
                <SidebarItem key={item.path} {...item} collapsed={collapsed} onClick={onNavigate} />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className={cn("border-t border-border/60 p-3 shrink-0 space-y-1", collapsed && "flex flex-col items-center gap-1")}>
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
          <p className="text-xs text-muted-foreground px-3 py-0.5 truncate">{usuario.nome} · {usuario.tipo}</p>
        )}
      </div>
    </div>
  );
}

// ── Exported component ─────────────────────────────────────
export function AppSidebar({ mobileOpen, onMobileClose }: { mobileOpen: boolean; onMobileClose: () => void }) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <>
      {/* Mobile overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm md:hidden" onClick={onMobileClose} />
      )}

      {/* Mobile drawer */}
      <aside className={cn(
        "fixed top-0 left-0 h-full z-50 w-72 bg-card border-r border-border shadow-2xl transition-transform duration-300 ease-in-out md:hidden",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <SidebarContent collapsed={false} onNavigate={onMobileClose} />
      </aside>

      {/* Desktop sidebar */}
      <aside className={cn(
        "hidden md:flex flex-col h-screen sticky top-0 bg-card border-r border-border transition-all duration-200 shrink-0",
        collapsed ? "w-16" : "w-64"
      )}>
        <div className="absolute -right-3 top-[72px] z-10">
          <button
            onClick={() => setCollapsed(c => !c)}
            className="h-6 w-6 rounded-full bg-background border border-border shadow-sm flex items-center justify-center hover:bg-muted transition-colors"
            title={collapsed ? "Expandir menu" : "Recolher menu"}
          >
            <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform duration-200", collapsed ? "" : "rotate-180")} />
          </button>
        </div>
        <SidebarContent collapsed={collapsed} />
      </aside>
    </>
  );
}
