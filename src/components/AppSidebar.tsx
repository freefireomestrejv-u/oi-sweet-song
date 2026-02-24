import { useState } from "react";
import { useSidebarState } from "@/contexts/SidebarStateContext";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ChevronDown, ChevronRight, LogOut, PanelLeftClose, PanelLeftOpen,
  LayoutGrid, BarChart2, Gauge, Target,
  ScrollText, BellRing, Flame, Banknote,
  UtensilsCrossed, PiggyBank, LineChart,
  PackageSearch, Boxes, FlaskConical,
  SlidersHorizontal, Store, Plus, Check, Loader2, Globe, Lock, Sparkles, Receipt,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

// ── Types ──────────────────────────────────────────────────────────────────

interface MenuItem {
  icon: React.ElementType;
  label: string;
  path: string;
  badge?: string;
  highlight?: boolean;
  modulo?: string; // módulo do plano necessário
}
interface MenuGroup {
  label: string;
  items: MenuItem[];
}

// ── Sidebar Nav Item ───────────────────────────────────────────────────────

function SidebarItem({
  icon: Icon, label, path, badge, highlight, collapsed, onClick, locked, onLockedClick,
}: MenuItem & { collapsed: boolean; onClick?: () => void; locked?: boolean; onLockedClick?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const isActive = !locked && (location.pathname === path || (path !== "/" && location.pathname.startsWith(path)));

  const handleClick = () => {
    if (locked) {
      onLockedClick?.();
      return;
    }
    navigate(path);
    onClick?.();
  };

  return (
    <button
      onClick={handleClick}
      title={collapsed ? label : undefined}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200 group relative",
        locked
          ? "text-zinc-600 cursor-pointer hover:bg-zinc-800/50"
          : isActive
          ? "bg-lime-400 text-black font-bold shadow-[0_0_15px_rgba(163,230,53,0.3)]"
          : highlight
          ? "text-zinc-100 hover:bg-zinc-800"
          : "text-zinc-400 hover:bg-zinc-800 hover:text-white",
        collapsed && "justify-center px-2"
      )}
    >
      <Icon className={cn(
        "h-5 w-5 shrink-0",
        locked
          ? "text-zinc-600"
          : isActive ? "text-black" : "group-hover:text-lime-400 transition-colors"
      )} />
      {!collapsed && (
        <>
          <span className={cn("text-sm flex-1 truncate", locked && "text-zinc-600")}>{label}</span>
          {locked ? (
            <Lock className="h-3.5 w-3.5 text-zinc-600" />
          ) : badge ? (
            <span className={cn(
              "text-[10px] font-bold px-1.5 py-0.5 rounded-md",
              isActive ? "bg-black/20 text-black" : "bg-lime-400/20 text-lime-400"
            )}>
              {badge}
            </span>
          ) : null}
        </>
      )}
    </button>
  );
}

// ── Upgrade Modal ──────────────────────────────────────────────────────────

function UpgradeModal({ open, onClose, moduloLabel }: { open: boolean; onClose: () => void; moduloLabel: string }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-2xl bg-lime-400/10 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-lime-400" />
            </div>
            <DialogTitle className="text-white text-lg">Recurso Premium</DialogTitle>
          </div>
          <DialogDescription className="text-zinc-400">
            O módulo <strong className="text-white">{moduloLabel}</strong> não está disponível no seu plano atual. Faça upgrade para desbloquear.
          </DialogDescription>
        </DialogHeader>
        <div className="py-3 space-y-2">
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Check className="h-4 w-4 text-lime-400" /> Acesse todos os módulos
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Check className="h-4 w-4 text-lime-400" /> Comandas completas
          </div>
          <div className="flex items-center gap-2 text-sm text-zinc-300">
            <Check className="h-4 w-4 text-lime-400" /> Controle de estoque e insumos
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} className="border-zinc-800 bg-transparent text-white hover:bg-zinc-900">
            Fechar
          </Button>
          <Button onClick={onClose} className="bg-lime-400 text-black hover:bg-lime-300 font-bold">
            Ver Planos
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Units Panel ────────────────────────────────────────────────────────────

function UnitsPanel({ collapsed }: { collapsed: boolean }) {
  const { usuario } = useAuth();
  const { unidades, unidadeAtiva, selecionarUnidade, recarregar } = useUnidades();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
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
        className="flex items-center justify-center px-2 py-2.5 rounded-xl text-zinc-400 hover:bg-zinc-800 hover:text-white transition-all w-full border border-transparent hover:border-zinc-700"
      >
        <Store className="h-5 w-5 shrink-0" />
      </button>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/50 overflow-hidden mb-4">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-zinc-800/50"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-lime-400/10 text-lime-400">
            <Store className="h-4 w-4 shrink-0" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white truncate">{unidadeAtiva?.nome ?? "Unidade"}</p>
            <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
              {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}
            </p>
          </div>
          {open
            ? <ChevronDown className="h-4 w-4 text-zinc-500" />
            : <ChevronRight className="h-4 w-4 text-zinc-500" />
          }
        </button>

        {open && (
          <div className="border-t border-zinc-800 divide-y divide-zinc-800/50 bg-zinc-950/30">
            {unidades.map(u => (
              <button
                key={u.id}
                onClick={() => selecionarUnidade(u)}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm transition-colors",
                  unidadeAtiva?.id === u.id
                    ? "bg-lime-400/5 text-lime-400 font-medium"
                    : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
                )}
              >
                {unidadeAtiva?.id === u.id
                  ? <Check className="h-3.5 w-3.5 shrink-0 text-lime-400" />
                  : <div className="h-3.5 w-3.5" />
                }
                <span className="flex-1 truncate">{u.nome}</span>
                {!u.parent_id && unidades.length > 1 && (
                  <span className="text-[10px] bg-zinc-800 text-zinc-400 px-1.5 py-0.5 rounded">Matriz</span>
                )}
              </button>
            ))}

            {isAdmin && (
              <button
                onClick={() => setOpenDialog(true)}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm text-lime-400 hover:bg-lime-400/5 transition-colors font-medium"
              >
                <Plus className="h-3.5 w-3.5 shrink-0" />
                <span>Nova unidade</span>
              </button>
            )}
          </div>
        )}
      </div>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="max-w-sm border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="text-white">Nova Unidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-zinc-400">Nome da unidade</Label>
              <Input
                value={nomeNova}
                onChange={e => setNomeNova(e.target.value)}
                placeholder="Ex: Filial Centro"
                onKeyDown={e => e.key === "Enter" && handleCriar()}
                className="border-zinc-800 bg-zinc-900 text-white focus-visible:ring-lime-400"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)} className="border-zinc-800 bg-transparent text-white hover:bg-zinc-900">
              Cancelar
            </Button>
            <Button onClick={handleCriar} disabled={criando || !nomeNova.trim()} className="bg-lime-400 text-black hover:bg-lime-300">
              {criando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Criando...</> : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// ── Sidebar Content ────────────────────────────────────────────────────────

function SidebarContent({
  collapsed, onNavigate, onToggleCollapse,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
}) {
  const { usuario, signOut } = useAuth();
  const { isGrupo } = useUnidades();
  const { temAcesso, plano } = usePlano();
  const [upgradeModal, setUpgradeModal] = useState<string | null>(null);

  if (!usuario) return null;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";

  const groups: MenuGroup[] = [];

  const visaoItems: MenuItem[] = [
    { icon: LayoutGrid, label: "Dashboard", path: "/", modulo: "dashboard" },
  ];
  if (isAdmin && isGrupo) visaoItems.push({ icon: Globe, label: "Visão Consolidada", path: "/dashboard-consolidado", badge: "Grupo", highlight: true, modulo: "dashboard_consolidado" });
  if (isAdmin) visaoItems.push({ icon: Gauge, label: "Dashboard Gerencial", path: "/dashboard-gerencial", modulo: "dashboard_gerencial" });
  if (isAdmin) visaoItems.push({ icon: Target, label: "Metas & Projeção", path: "/metas", badge: "Novo", highlight: true, modulo: "metas" });
  groups.push({ label: "Visão Geral", items: visaoItems });

  const opItems: MenuItem[] = [];
  if (!isBalconista) opItems.push({ icon: ScrollText, label: "Comandas", path: "/comandas", modulo: "comandas" });
  if (isAdmin || isBalconista) opItems.push({ icon: BellRing, label: "Central do Balcão", path: "/central-balcao", modulo: "central_balcao" });
  if (!isBalconista) opItems.push({ icon: Flame, label: "Painel de Produção", path: "/producao", modulo: "comandas" });
  if (!isBalconista) opItems.push({ icon: Receipt, label: "Venda Rápida", path: "/vendas-rapidas", modulo: "vendas_rapidas" });
  opItems.push({ icon: Banknote, label: "Caixa", path: "/caixa", modulo: "caixa" });
  if (opItems.length > 0) groups.push({ label: "Operações", items: opItems });

  if (isAdmin) groups.push({ label: "Cardápio", items: [{ icon: UtensilsCrossed, label: "Cardápio", path: "/cardapio", modulo: "cardapio" }] });

  const finItems: MenuItem[] = [];
  if (isAdmin) finItems.push({ icon: PiggyBank, label: "Gestão de Gastos", path: "/gastos-financeiros", modulo: "gastos" });
  if (isAdmin) finItems.push({ icon: BarChart2, label: "DRE", path: "/dre", modulo: "dre" });
  if (isAdmin) finItems.push({ icon: LineChart, label: "Relatórios", path: "/relatorios", modulo: "relatorios_basicos" });
  if (finItems.length > 0) groups.push({ label: "Financeiro", items: finItems });

  const estItems: MenuItem[] = [];
  if (isAdmin) estItems.push({ icon: PackageSearch, label: "Estoque", path: "/estoque", modulo: "estoque" });
  if (isAdmin) estItems.push({ icon: Boxes, label: "Insumos", path: "/insumos", modulo: "insumos" });
  if (isAdmin) estItems.push({ icon: FlaskConical, label: "Preparos", path: "/preparos", modulo: "preparos" });
  if (estItems.length > 0) groups.push({ label: "Estoque & Produção", items: estItems });

  if (isAdmin) groups.push({ label: "Sistema", items: [{ icon: SlidersHorizontal, label: "Configurações", path: "/configuracoes", modulo: "configuracoes" }] });

  return (
    <div className="flex flex-col h-full bg-[#09090b] text-zinc-100">
      {/* Brand + Toggle */}
      <div className={cn(
        "flex items-center gap-3 px-4 py-6 shrink-0",
        collapsed && "flex-col justify-center items-center px-2 gap-2"
      )}>
        <div className="h-9 w-9 rounded-2xl bg-lime-400 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(163,230,53,0.4)]">
          <BarChart2 className="h-5 w-5 text-black" />
        </div>
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-white leading-none tracking-tight">VAIBLY</p>
            <p className="text-xs text-zinc-500 mt-1 font-medium">Gestão Inteligente</p>
          </div>
        )}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            title={collapsed ? "Expandir sidebar" : "Recolher sidebar"}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-lime-400 hover:bg-zinc-800 transition-colors shrink-0"
          >
            {collapsed
              ? <PanelLeftOpen className="h-4 w-4" />
              : <PanelLeftClose className="h-4 w-4" />
            }
          </button>
        )}
      </div>

      {/* Plan badge */}
      {!collapsed && plano && (
        <div className="px-4 mb-3">
          <div className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold",
            plano.nome === "Business" ? "bg-amber-400/10 text-amber-400" :
            plano.nome === "Profissional" ? "bg-blue-400/10 text-blue-400" :
            "bg-zinc-800 text-zinc-400"
          )}>
            <Sparkles className="h-3 w-3" />
            Plano {plano.nome}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {(isGrupo || isAdmin) && (
          <div className="space-y-2">
            <UnitsPanel collapsed={collapsed} />
          </div>
        )}

        {groups.map(group => {
          // Filter: only show groups that have at least one visible item
          const visibleItems = group.items;
          if (visibleItems.length === 0) return null;
          
          return (
            <div key={group.label}>
              {!collapsed && (
                <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-3 mb-2">
                  {group.label}
                </p>
              )}
              <div className="space-y-1">
                {visibleItems.map(item => {
                  const locked = item.modulo ? !temAcesso(item.modulo) : false;
                  return (
                    <SidebarItem
                      key={item.path}
                      {...item}
                      collapsed={collapsed}
                      onClick={onNavigate}
                      locked={locked}
                      onLockedClick={() => setUpgradeModal(item.label)}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className={cn("border-t border-zinc-800 p-4 shrink-0 space-y-1 bg-zinc-900/20", collapsed && "flex flex-col items-center gap-1")}>
        <button
          onClick={signOut}
          title={collapsed ? "Sair" : undefined}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-xl w-full text-sm font-medium text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors",
            collapsed && "justify-center px-2 w-auto"
          )}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!collapsed && <span>Sair</span>}
        </button>
        {!collapsed && (
          <div className="px-3 pt-2">
            <div className="flex items-center gap-3 p-2 rounded-xl bg-zinc-900/50 border border-zinc-800">
              <div className="h-8 w-8 rounded-full bg-lime-400/20 text-lime-400 flex items-center justify-center font-bold text-xs">
                {usuario.nome.charAt(0)}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{usuario.nome}</p>
                <p className="text-[10px] text-zinc-500 capitalize">{usuario.tipo}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Upgrade Modal */}
      <UpgradeModal
        open={!!upgradeModal}
        onClose={() => setUpgradeModal(null)}
        moduloLabel={upgradeModal ?? ""}
      />
    </div>
  );
}

// ── Exported Component ─────────────────────────────────────────────────────

export function AppSidebar({ mobileOpen, onMobileClose }: { mobileOpen: boolean; onMobileClose: () => void }) {
  const { collapsed, setCollapsed } = useSidebarState();

  return (
    <>
      {/* Overlay mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm md:hidden animate-in fade-in"
          onClick={onMobileClose}
        />
      )}

      {/* Mobile drawer */}
      <aside className={cn(
        "fixed top-0 left-0 h-full z-50 w-72 bg-[#09090b] border-r border-zinc-800 shadow-2xl transition-transform duration-300 ease-in-out md:hidden",
        mobileOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <SidebarContent collapsed={false} onNavigate={onMobileClose} />
      </aside>

      {/* Desktop sidebar */}
      <aside className={cn(
        "hidden md:flex flex-col h-screen sticky top-0 bg-[#09090b] border-r border-zinc-800 transition-all duration-300 ease-in-out shrink-0 overflow-hidden",
        collapsed ? "w-16" : "w-72"
      )}>
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed(!collapsed)}
        />
      </aside>
    </>
  );
}
