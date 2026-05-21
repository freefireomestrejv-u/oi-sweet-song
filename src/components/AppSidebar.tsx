import { useState } from "react";
import { motion } from "framer-motion";
import { useSidebarState } from "@/contexts/SidebarStateContext";
import { useLocation, useNavigate } from "react-router-dom";
import logoVaibly from "@/assets/logo-vaibly.png";
import {
  ChevronDown, ChevronRight, LogOut, PanelLeftClose, PanelLeftOpen,
  LayoutGrid, BarChart2, Target,
  ScrollText, BellRing, Flame, Banknote, Phone,
  UtensilsCrossed, PiggyBank, LineChart,
  PackageSearch, Boxes, FlaskConical,
  SlidersHorizontal, Store, Plus, Check, Loader2, Globe, Lock, Sparkles, Receipt, Smartphone,
  Users, Shield, Percent, BrainCircuit, ShoppingCart, Search, X, StickyNote, RotateCcw,
  HandCoins,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { usePermissoes } from "@/hooks/usePermissoes";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent } from "@/components/ui/sheet";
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
  modulo?: string;
}
interface MenuGroup {
  label: string;
  items: MenuItem[];
}
interface SubMenuItem {
  label: string;
  path: string;
  parentLabel: string;
  parentPath: string;
  modulo?: string;
}

// ── Sub-items for search ──
const SUB_ITEMS: SubMenuItem[] = [
  { label: "Perdas", path: "/estoque?tab=perdas", parentLabel: "Estoque", parentPath: "/estoque", modulo: "estoque" },
  { label: "Categorias", path: "/cardapio?tab=categorias", parentLabel: "Cardápio", parentPath: "/cardapio", modulo: "cardapio" },
  { label: "Produtos", path: "/cardapio?tab=produtos", parentLabel: "Cardápio", parentPath: "/cardapio", modulo: "cardapio" },
  { label: "Validade", path: "/estoque?tab=estoque", parentLabel: "Estoque", parentPath: "/estoque", modulo: "estoque" },
  { label: "Ficha Técnica", path: "/cardapio?tab=produtos", parentLabel: "Cardápio", parentPath: "/cardapio", modulo: "cardapio" },
  { label: "Histórico Financeiro", path: "/historico-financeiro", parentLabel: "Financeiro", parentPath: "/gastos-financeiros", modulo: "gastos" },
];

// ── Route-to-chunk map for prefetching on hover ──
const PREFETCH_MAP: Record<string, () => Promise<any>> = {
  "/": () => import("@/pages/Dashboard"),
  "/dashboard": () => import("@/pages/Dashboard"),
  "/comandas": () => import("@/pages/Comandas"),
  "/cardapio": () => import("@/pages/Cardapio"),
  "/caixa": () => import("@/pages/Caixa"),
  "/estoque": () => import("@/pages/Estoque"),
  "/insumos": () => import("@/pages/Insumos"),
  "/preparos": () => import("@/pages/Preparos"),
  "/producao": () => import("@/pages/Producao"),
  "/vendas-rapidas": () => import("@/pages/VendasRapidas"),
  "/gastos-financeiros": () => import("@/pages/GastosFinanceiros"),
  "/relatorios": () => import("@/pages/Relatorios"),
  "/dre": () => import("@/pages/DRE"),
  "/metas": () => import("@/pages/Metas"),
  "/configuracoes": () => import("@/pages/Configuracoes"),
  "/funcionarios": () => import("@/pages/Funcionarios"),
  "/promocoes": () => import("@/pages/Promocoes"),
  "/consultor-ia": () => import("@/pages/ConsultorIA"),
  "/compras": () => import("@/pages/Compras"),
  "/central-balcao": () => import("@/pages/CentralBalcao"),
  "/importar-ifood": () => import("@/pages/ImportarIfood"),
};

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
    // Close sidebar IMMEDIATELY (especially on mobile) so it doesn't hang
    onClick?.();
    // Navigate synchronously — Suspense fallback handles loading
    navigate(path);
  };

  // Prefetch the chunk when the user hovers the item
  const handleMouseEnter = () => {
    const loader = PREFETCH_MAP[path];
    if (loader && !locked) loader();
  };

  return (
    <button
      onClick={handleClick}
      onMouseEnter={handleMouseEnter}
      title={collapsed ? label : undefined}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-200 group relative",
        locked
          ? "text-muted-foreground/50 cursor-pointer hover:bg-muted/50"
          : isActive
          ? "bg-gradient-to-r from-orange-500 to-amber-500 text-white font-bold shadow-[0_0_15px_rgba(249,115,22,0.3)]"
          : highlight
          ? "text-sidebar-foreground hover:bg-sidebar-accent"
          : "text-sidebar-foreground hover:bg-sidebar-accent",
        collapsed && "justify-center px-2"
      )}
    >
      <Icon className={cn(
        "h-5 w-5 shrink-0",
        locked
          ? "text-muted-foreground/50"
          : isActive ? "text-white" : "group-hover:text-orange-400 transition-colors"
      )} />
      {!collapsed && (
        <>
          <span className={cn("text-sm flex-1 truncate", locked && "text-muted-foreground/50")}>{label}</span>
          {locked ? (
            <Lock className="h-3.5 w-3.5 text-muted-foreground/50" />
          ) : badge ? (
            <span className={cn(
              "text-[10px] font-bold px-1.5 py-0.5 rounded-md",
              isActive ? "bg-white/20 text-white" : "bg-orange-500/20 text-orange-400"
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
  const navigate = useNavigate();
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm border-border bg-card text-card-foreground sm:rounded-[2rem]">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-2xl bg-orange-500/10 flex items-center justify-center">
              <Sparkles className="h-5 w-5 text-orange-400" />
            </div>
            <DialogTitle className="text-foreground text-lg">Recurso Premium</DialogTitle>
          </div>
          <DialogDescription className="text-muted-foreground">
            O módulo <strong className="text-foreground">{moduloLabel}</strong> não está disponível no seu plano atual. Faça upgrade para desbloquear.
          </DialogDescription>
        </DialogHeader>
        <div className="py-3 space-y-2">
          <div className="flex items-center gap-2 text-sm text-foreground/80">
            <Check className="h-4 w-4 text-orange-400" /> Acesse todos os módulos
          </div>
          <div className="flex items-center gap-2 text-sm text-foreground/80">
            <Check className="h-4 w-4 text-orange-400" /> Comandas completas
          </div>
          <div className="flex items-center gap-2 text-sm text-foreground/80">
            <Check className="h-4 w-4 text-orange-400" /> Controle de estoque e insumos
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={() => { onClose(); navigate("/upgrade"); }} className="bg-orange-500 text-white hover:bg-orange-400 font-bold">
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
  const { unidades, unidadeAtiva, selecionarUnidade, recarregar, isUnidadeBloqueada, maxUnidades } = useUnidades();
  const { plano } = usePlano();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [openDialog, setOpenDialog] = useState(false);
  const [nomeNova, setNomeNova] = useState("");
  const [criando, setCriando] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [upgradeModalType, setUpgradeModalType] = useState<"bloqueada" | "limite">("bloqueada");

  const isAdmin = usuario?.tipo === "admin";
  const atingiuLimite = maxUnidades != null && maxUnidades < 999 && unidades.length >= maxUnidades;
  const isInicio = plano?.nome === "Início" || plano?.nome === "Crescimento";
  const isProfissional = plano?.nome === "Profissional";

  const openUpgradeModal = (type: "bloqueada" | "limite") => {
    setUpgradeModalType(type);
    setUpgradeModalOpen(true);
  };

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
        aria-label="Gerenciar unidades"
        className="flex items-center justify-center px-2 py-2.5 rounded-xl text-muted-foreground hover:bg-sidebar-accent hover:text-foreground transition-all w-full border border-transparent hover:border-border"
      >
        <Store className="h-5 w-5 shrink-0" />
      </button>
    );
  }

  const upgradeTitle = upgradeModalType === "limite" ? "Limite de unidades atingido" : "Unidade Bloqueada";
  const upgradeMessage = upgradeModalType === "limite"
    ? isProfissional
      ? "Você já atingiu o limite de 3 unidades do plano Profissional. Para criar mais unidades, faça upgrade para o plano Business."
      : "Seu plano atual permite apenas 1 unidade. Faça upgrade para criar mais unidades."
    : "Esta unidade está disponível apenas nos planos Profissional e Business. Faça upgrade para acessar.";

  return (
    <>
      <div className="rounded-2xl border border-border bg-muted/50 overflow-hidden mb-4">
        <button
          onClick={() => setOpen(o => !o)}
          className="w-full flex items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-sidebar-accent"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-500/10 text-orange-400">
            <Store className="h-4 w-4 shrink-0" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-foreground truncate">{unidadeAtiva?.nome ?? "Unidade"}</p>
            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">
              {unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}
            </p>
          </div>
          {open
            ? <ChevronDown className="h-4 w-4 text-muted-foreground" />
            : <ChevronRight className="h-4 w-4 text-muted-foreground" />
          }
        </button>

        {open && (
          <div className="border-t border-border divide-y divide-border/50 bg-background/30">
            {unidades.map(u => {
              const bloqueada = isUnidadeBloqueada(u);
              return (
                <button
                  key={u.id}
                  onClick={() => {
                    if (bloqueada) {
                      openUpgradeModal("bloqueada");
                      return;
                    }
                    selecionarUnidade(u);
                  }}
                  className={cn(
                    "w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm transition-colors",
                    bloqueada
                      ? "text-muted-foreground/50 cursor-pointer hover:bg-muted/30"
                      : unidadeAtiva?.id === u.id
                      ? "bg-orange-500/5 text-orange-400 font-medium"
                      : "text-sidebar-foreground hover:text-foreground hover:bg-sidebar-accent"
                  )}
                >
                  {bloqueada
                    ? <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                    : unidadeAtiva?.id === u.id
                    ? <Check className="h-3.5 w-3.5 shrink-0 text-orange-400" />
                    : <div className="h-3.5 w-3.5" />
                  }
                  <span className={cn("flex-1 truncate", bloqueada && "text-muted-foreground/50")}>{u.nome}</span>
                  {bloqueada && (
                    <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">Bloqueada</span>
                  )}
                  {!bloqueada && !u.parent_id && unidades.length > 1 && (
                    <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">Matriz</span>
                  )}
                </button>
              );
            })}

            {isAdmin && (
              <button
                onClick={() => {
                  if (atingiuLimite) {
                    openUpgradeModal("limite");
                    return;
                  }
                  setOpenDialog(true);
                }}
                className={cn(
                  "w-full flex items-center gap-2.5 px-3 py-2.5 text-left text-sm transition-colors font-medium",
                  isInicio && atingiuLimite
                    ? "text-muted-foreground/50 cursor-pointer hover:bg-muted/30"
                    : "text-orange-400 hover:bg-orange-500/5"
                )}
              >
                {isInicio && atingiuLimite
                  ? <Lock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/50" />
                  : <Plus className="h-3.5 w-3.5 shrink-0" />
                }
                <span>Nova unidade</span>
              </button>
            )}
          </div>
        )}
      </div>

      <Dialog open={openDialog} onOpenChange={setOpenDialog}>
        <DialogContent className="max-w-sm border-border bg-card text-card-foreground sm:rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="text-foreground">Nova Unidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-muted-foreground">Nome da unidade</Label>
              <Input
                value={nomeNova}
                onChange={e => setNomeNova(e.target.value)}
                placeholder="Ex: Filial Centro"
                onKeyDown={e => e.key === "Enter" && handleCriar()}
                className="border-border bg-background text-foreground focus-visible:ring-orange-500"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenDialog(false)}>
              Cancelar
            </Button>
            <Button onClick={handleCriar} disabled={criando || !nomeNova.trim()} className="bg-orange-500 text-white hover:bg-orange-400">
              {criando ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Criando...</> : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unit Upgrade Modal */}
      <Dialog open={upgradeModalOpen} onOpenChange={setUpgradeModalOpen}>
        <DialogContent className="max-w-sm border-border bg-card text-card-foreground sm:rounded-[2rem]">
          <DialogHeader>
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-2xl bg-orange-500/10 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-orange-400" />
              </div>
              <DialogTitle className="text-foreground text-lg">{upgradeTitle}</DialogTitle>
            </div>
            <DialogDescription className="text-muted-foreground">
              {upgradeMessage}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpgradeModalOpen(false)}>
              Voltar
            </Button>
            <Button onClick={() => { setUpgradeModalOpen(false); navigate("/upgrade"); }} className="bg-orange-500 text-white hover:bg-orange-400 font-bold">
              Fazer upgrade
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
  const { isGrupo, unidades } = useUnidades(); // Fixed destructuring
  const { temAcesso, plano } = usePlano();
  const { podeVerModulo } = usePermissoes();
  const navigate = useNavigate();
  const [upgradeModal, setUpgradeModal] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);

  if (!usuario) return null;

  const isAdmin = usuario.tipo === "admin";
  const isBalconista = usuario.tipo === "balconista";
  const isInicio = plano?.nome === "Início" || plano?.nome === "Essencial";

  const pode = (modulo: string) => isAdmin || podeVerModulo(modulo);
  // For "Início" plan, hide modules not included even for admins
  const planoTemModulo = (modulo: string) => !isInicio || temAcesso(modulo);

  const groups: MenuGroup[] = [];

  const visaoItems: MenuItem[] = [];
  if (isAdmin) visaoItems.push({ icon: LayoutGrid, label: "Dashboard", path: "/", modulo: "dashboard" });
  if (isAdmin && isGrupo && planoTemModulo("dashboard_consolidado")) visaoItems.push({ icon: Globe, label: "Visão Consolidada", path: "/dashboard-consolidado", badge: "Grupo", highlight: true, modulo: "dashboard_consolidado" });
  
  if (isAdmin && planoTemModulo("metas")) visaoItems.push({ icon: Target, label: "Metas & Projeção", path: "/metas", badge: "Novo", highlight: true, modulo: "metas" });
  if (visaoItems.length > 0) groups.push({ label: "Visão Geral", items: visaoItems });

  const opItems: MenuItem[] = [];
  if (!isBalconista && pode("comandas")) opItems.push({ icon: ScrollText, label: "Comandas", path: "/comandas", modulo: "comandas" });
  if (pode("central_balcao")) opItems.push({ icon: BellRing, label: "Central do Balcão", path: "/central-balcao", modulo: "central_balcao" });
  if (!isBalconista && pode("producao") && planoTemModulo("producao")) opItems.push({ icon: Flame, label: "Painel de Produção", path: "/producao", modulo: "producao" });
  if (!isBalconista && pode("vendas_rapidas") && planoTemModulo("vendas_rapidas")) opItems.push({ icon: Receipt, label: "Venda Rápida", path: "/vendas-rapidas", modulo: "vendas_rapidas" });
  if (pode("caixa")) opItems.push({ icon: Banknote, label: "Caixa", path: "/caixa", modulo: "caixa" });
  if (planoTemModulo("fiado")) opItems.push({ icon: HandCoins, label: "Fiado", path: "/fiado", modulo: "fiado" });
  if (opItems.length > 0) groups.push({ label: "Operações", items: opItems });

  if (pode("cardapio")) {
    const cardapioItems: MenuItem[] = [
      { icon: UtensilsCrossed, label: "Cardápio", path: "/cardapio", modulo: "cardapio" },
    ];
    if (planoTemModulo("promocoes")) cardapioItems.push({ icon: Percent, label: "Promoções", path: "/promocoes", modulo: "promocoes" });
    groups.push({ label: "Cardápio", items: cardapioItems });
  }

  const finItems: MenuItem[] = [];
  if (pode("financeiro")) finItems.push({ icon: PiggyBank, label: "Gestão de Gastos", path: "/gastos-financeiros", modulo: "gastos" });
  if (pode("financeiro")) finItems.push({ icon: BarChart2, label: "DRE", path: "/dre", modulo: "dre" });
  if (pode("relatorios") && planoTemModulo("relatorios_basicos")) finItems.push({ icon: LineChart, label: "Relatórios", path: "/relatorios", modulo: "relatorios_basicos" });
  if (planoTemModulo("compras")) finItems.push({ icon: ShoppingCart, label: "Compras", path: "/compras", modulo: "compras" });
  if (finItems.length > 0) groups.push({ label: "Financeiro", items: finItems });

  const estItems: MenuItem[] = [];
  if (pode("estoque")) estItems.push({ icon: PackageSearch, label: "Estoque", path: "/estoque", modulo: "estoque" });
  if (temAcesso("insumos") && pode("insumos")) estItems.push({ icon: Boxes, label: "Insumos", path: "/insumos", modulo: "insumos" });
  if (temAcesso("insumos") && pode("preparos")) estItems.push({ icon: FlaskConical, label: "Preparos", path: "/preparos", modulo: "preparos" });
  
  if (isAdmin && planoTemModulo("projecao_estoque")) estItems.push({ icon: LineChart, label: "Projeção por Estoque", path: "/projecao-estoque", modulo: "projecao_estoque" });
  if (isAdmin && planoTemModulo("mix_ideal")) estItems.push({ icon: Sparkles, label: "Aumente seu Lucro", path: "/mix-ideal", modulo: "mix_ideal" });
  if (estItems.length > 0) groups.push({ label: "Estoque & Produção", items: estItems });

  if (isAdmin && planoTemModulo("cardapio")) {
    const onlineItems: MenuItem[] = [
      { icon: Smartphone, label: "Cardápio Digital", path: "/cardapio-digital-admin", modulo: "cardapio" },
    ];
    onlineItems.push({ icon: UtensilsCrossed, label: "Importar iFood", path: "/importar-ifood", modulo: "ifood" });
    groups.push({ label: "Online", items: onlineItems });
  }

  if (isAdmin && planoTemModulo("consultor_ia")) {
    groups.push({ label: "Inteligência", items: [
      { icon: BrainCircuit, label: "Consultor IA", path: "/consultor-ia", badge: "Novo", highlight: true, modulo: "consultor_ia" },
    ] });
  }

  if (planoTemModulo("chamadas") || planoTemModulo("notas")) {
    const comItems: MenuItem[] = [];
    if (planoTemModulo("chamadas")) comItems.push({ icon: Phone, label: "Chamadas", path: "/chamadas", modulo: "chamadas" });
    if (planoTemModulo("notas")) comItems.push({ icon: StickyNote, label: "Notas", path: "/notas", modulo: "notas" });
    if (comItems.length > 0) groups.push({ label: "Comunicação", items: comItems });
  }

  if (isAdmin) {
    if (planoTemModulo("funcionarios") || planoTemModulo("cargos")) {
      const equipeItems: MenuItem[] = [];
      if (planoTemModulo("funcionarios")) equipeItems.push({ icon: Users, label: "Funcionários", path: "/funcionarios", modulo: "funcionarios" });
      if (planoTemModulo("cargos")) equipeItems.push({ icon: Shield, label: "Cargos", path: "/cargos", modulo: "cargos" });
      if (equipeItems.length > 0) groups.push({ label: "Equipe", items: equipeItems });
    }

    const sysItems: MenuItem[] = [];
    if (planoTemModulo("alteracoes")) sysItems.push({ icon: RotateCcw, label: "Alterações", path: "/alteracoes", modulo: "alteracoes" });
    sysItems.push({ icon: SlidersHorizontal, label: "Configurações", path: "/configuracoes", modulo: "configuracoes" });
    groups.push({ label: "Sistema", items: sysItems });
  }

  return (
    <div className="flex flex-col h-full bg-background text-foreground">
      {/* Brand + Toggle */}
      <div className={cn(
        "flex items-center gap-3 px-4 py-6 shrink-0",
        collapsed && "flex-col justify-center items-center px-2 gap-2"
      )}>
        <img src={logoVaibly} alt="Vaibly" className="h-9 w-9 rounded-2xl object-contain shrink-0" />
        {!collapsed && (
          <div className="min-w-0 flex-1">
            <p className="text-lg font-bold text-foreground leading-none tracking-tight">VAIBLY</p>
            <p className="text-xs text-muted-foreground mt-1 font-medium">Gestão Inteligente</p>
          </div>
        )}
        {onToggleCollapse && (
          <button
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expandir sidebar" : "Recolher sidebar"}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-orange-400 hover:bg-sidebar-accent transition-colors shrink-0"
          >
            {collapsed
              ? <PanelLeftOpen className="h-4 w-4" />
              : <PanelLeftClose className="h-4 w-4" />
            }
          </button>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overscroll-contain py-4 px-3 space-y-6" style={{ touchAction: "pan-y" }}>
        {/* Plan card */}
        {!collapsed && plano && plano.nome !== "Início" && (
          <div className="mb-1">
            <div className={cn(
              "rounded-2xl border p-4 space-y-3",
              plano.nome === "Business"
                ? "bg-gradient-to-br from-card to-background border-orange-500/20"
                : "bg-muted/50 border-border"
            )}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Seu Plano</span>
                <span className={cn(
                  "text-[10px] font-bold px-2 py-0.5 rounded-full border",
                  plano.nome === "Business"
                    ? "bg-orange-500/10 text-orange-400 border-orange-500/20"
                    : "bg-muted text-muted-foreground border-border"
                )}>
                  {plano.nome.toUpperCase()}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {plano.nome === "Business" ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 text-orange-400" />
                    <span className="text-orange-400/80 font-medium">Todos os recursos liberados</span>
                  </>
                ) : (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{unidades.length} {unidades.length === 1 ? "unidade" : "unidades"}</span>
                  </>
                )}
              </div>
              {plano.nome !== "Business" && (
                <button
                  onClick={() => navigate("/upgrade")}
                  className="w-full py-2 rounded-xl bg-foreground text-background text-xs font-bold hover:opacity-90 transition-colors"
                >
                  Fazer Upgrade
                </button>
              )}
            </div>
          </div>
        )}

        {/* Global Search */}
        {!collapsed && !isInicio && (
          <div className="relative mb-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Buscar (Ctrl+K)"
              value={searchQuery}
              onChange={e => {
                setSearchQuery(e.target.value);
                setSearchOpen(!!e.target.value);
              }}
              onFocus={() => setSearchOpen(!!searchQuery)}
              tabIndex={-1}
              className="w-full bg-muted/50 border border-border rounded-xl py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-orange-500/50 transition-colors"
            />
            {searchOpen && searchQuery && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-popover border border-border rounded-xl shadow-2xl z-50 overflow-hidden max-h-60 overflow-y-auto p-1">
                {SUB_ITEMS.filter(i => i.label.toLowerCase().includes(searchQuery.toLowerCase())).length === 0 ? (
                  <div className="p-3 text-center text-xs text-muted-foreground">Nenhum resultado</div>
                ) : (
                  SUB_ITEMS.filter(i => i.label.toLowerCase().includes(searchQuery.toLowerCase())).map((item, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        navigate(item.path);
                        setSearchQuery("");
                        setSearchOpen(false);
                      }}
                      className="w-full text-left px-3 py-2 rounded-lg hover:bg-accent flex flex-col gap-0.5 transition-colors"
                    >
                      <span className="text-sm text-foreground">{item.label}</span>
                      <span className="text-[10px] text-muted-foreground">{item.parentLabel}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* Menu Groups */}
        {groups.map((group, i) => (
          <div key={i} className="space-y-1">
            {!collapsed && (
              <h3 className="px-3 text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">
                {group.label}
              </h3>
            )}
            {group.items.map((item) => {
              const locked = item.modulo && !temAcesso(item.modulo) && !isAdmin;
              return (
                <SidebarItem
                  key={item.path}
                  {...item}
                  collapsed={collapsed}
                  locked={locked}
                  onLockedClick={locked ? () => setUpgradeModal(item.label) : undefined}
                  onClick={onNavigate}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* User Footer */}
      <div className="p-3 border-t border-border/50 bg-background">
        {!collapsed ? (
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-muted/50 border border-border">
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center text-white font-bold text-sm shrink-0">
              {usuario.email?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-foreground truncate">{usuario.email}</p>
              <p className="text-xs text-muted-foreground truncate capitalize">{usuario.tipo}</p>
            </div>
            <button
              onClick={() => signOut()}
              className="p-2 text-muted-foreground hover:text-red-400 transition-colors"
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              onClick={() => signOut()}
              className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center text-muted-foreground hover:text-red-400 transition-colors"
              title="Sair"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <UpgradeModal
        open={!!upgradeModal}
        onClose={() => setUpgradeModal(null)}
        moduloLabel={upgradeModal ?? ""}
      />
    </div>
  );
}

// ── Main Component Wrapper ─────────────────────────────────────────────────

export function AppSidebar({ onNavigate }: { onNavigate?: () => void; mobileOpen?: boolean; onMobileClose?: () => void }) {
  const { collapsed, setCollapsed, mobileOpen, setMobileOpen } = useSidebarState();
  const toggle = () => setCollapsed(!collapsed);

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 80 : 280 }}
      transition={{ duration: 0.2, ease: "easeInOut" }}
      className="hidden lg:flex flex-col border-r border-border h-screen sticky top-0 z-20 shrink-0"
    >
      {/* Units Panel at top inside the sidebar content for proper layout */}
      <div className="flex flex-col h-full">
        {/* Pass down the toggle handler */}
        <SidebarContent collapsed={collapsed} onNavigate={onNavigate} onToggleCollapse={toggle} />
        
        {/* Units Panel embedded */}
          <div className="px-3 pb-3 bg-background">
          <UnitsPanel collapsed={collapsed} />
        </div>
      </div>
    </motion.aside>
  );
}

// Mobile sidebar
export function MobileSidebar({ open, onOpenChange, mobileOpen, onMobileClose }: { open?: boolean; onOpenChange?: (open: boolean) => void; mobileOpen?: boolean; onMobileClose?: () => void }) {
  const isOpen = open ?? mobileOpen ?? false;
  const handleClose = () => {
    onOpenChange?.(false);
    onMobileClose?.();
  };

  return (
    <Sheet open={isOpen} onOpenChange={(v) => { if (!v) handleClose(); }}>
      <SheetContent side="left" className="p-0 border-r border-border bg-background w-[280px] sm:max-w-[280px] gap-0 [&>button]:hidden data-[state=closed]:duration-150">
        <div className="flex flex-col h-full overflow-y-auto">
          <SidebarContent collapsed={false} onNavigate={handleClose} />
          <div className="px-3 pb-3 bg-background">
            <UnitsPanel collapsed={false} />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export default AppSidebar;