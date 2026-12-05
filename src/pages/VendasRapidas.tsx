import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { toast } from "sonner";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Search,
  Receipt,
  AlertCircle,
  TrendingUp,
  ChevronRight,
  X,
  History,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { VendaRapidaPagamentoModal } from "@/components/vendas/VendaRapidaPagamentoModal";
import { HistoricoVendasRapidas } from "@/components/vendas/HistoricoVendasRapidas";
import { CurrencyInput } from "@/components/ui/currency-input";
import { useCheckPermissao } from "@/hooks/useCheckPermissao";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import { useQuery } from "@tanstack/react-query";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from "@/components/ui/drawer";

interface CartItem {
  produto_id: string;
  nome: string;
  preco: number;
  quantidade: number;
  custo?: number;
}

export default function VendasRapidas() {
  const { data: categorias, isLoading: loadingCardapio } = useCardapioAtivo();
  const { data: caixaAtivo } = useCaixaAtivo();
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const checkPermissao = useCheckPermissao();
  const { podeCriar } = useLimitePlano();

  const [view, setView] = useState<"pdv" | "historico">("pdv");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [busca, setBusca] = useState("");
  const [catSelecionada, setCatSelecionada] = useState<string | null>(null);
  const [pagamentoModalOpen, setPagamentoModalOpen] = useState(false);
  const [resumoOpen, setResumoOpen] = useState(false);

  const { data: comandasDoMes = 0 } = useQuery({
    queryKey: ["comandas-count-mes-vr", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
      const { count } = await (supabase as any)
        .from("comandas")
        .select("id", { count: "exact", head: true })
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .gte("created_at", start);
      return count ?? 0;
    },
  });

  const todosProdutos = useMemo(() => {
    if (!categorias) return [];
    return categorias.flatMap((c) =>
      c.produtos.map((p) => ({ ...p, categoria: c.nome, categoria_id: c.id }))
    );
  }, [categorias]);

  const produtosFiltrados = useMemo(() => {
    let lista = todosProdutos;
    if (catSelecionada) lista = lista.filter((p) => p.categoria_id === catSelecionada);
    if (busca.trim()) {
      const q = busca.toLowerCase();
      lista = lista.filter((p) => p.nome.toLowerCase().includes(q));
    }
    return lista;
  }, [todosProdutos, catSelecionada, busca]);

  const total = cart.reduce((s, i) => s + i.preco * i.quantidade, 0);
  const totalItens = cart.reduce((s, i) => s + i.quantidade, 0);

  const addToCart = (produto: { id: string; nome: string; preco_venda: number; preco_custo?: number }) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.produto_id === produto.id);
      if (existing) {
        return prev.map((i) =>
          i.produto_id === produto.id ? { ...i, quantidade: i.quantidade + 1 } : i
        );
      }
      return [
        ...prev,
        {
          produto_id: produto.id,
          nome: produto.nome,
          preco: produto.preco_venda,
          quantidade: 1,
          custo: produto.preco_custo && produto.preco_custo > 0 ? produto.preco_custo : undefined,
        },
      ];
    });
  };

  const updateQty = (produtoId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.produto_id === produtoId ? { ...i, quantidade: i.quantidade + delta } : i))
        .filter((i) => i.quantidade > 0)
    );
  };

  const updateCusto = (produtoId: string, custo: number | undefined) => {
    setCart((prev) =>
      prev.map((i) => (i.produto_id === produtoId ? { ...i, custo } : i))
    );
  };

  const removeFromCart = (produtoId: string) => {
    setCart((prev) => prev.filter((i) => i.produto_id !== produtoId));
  };

  const handleRegistrar = () => {
    if (!checkPermissao("vendas_rapidas", "registrar")) return;
    if (!podeCriar("max_comandas_mes", comandasDoMes)) return;
    if (cart.length === 0) return toast.error("Adicione ao menos um item.");
    if (!usuario || !estabelecimentoAtivoId) return toast.error("Usuário não identificado.");
    if (!caixaAtivo) return toast.error("Abra o caixa antes de registrar vendas.");
    setResumoOpen(false);
    setPagamentoModalOpen(true);
  };

  const fmt = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const calcMargem = (preco: number, custo: number) => {
    if (preco <= 0) return 0;
    return ((preco - custo) / preco) * 100;
  };

  // No blocking spinner — content renders immediately

  // ── Shared Cart Items Renderer ──
  const renderCartItems = () => (
    <div className="space-y-2">
      {cart.map((item) => {
        const margem = item.custo != null ? calcMargem(item.preco, item.custo) : null;
        return (
          <div key={item.produto_id} className="p-3 rounded-2xl bg-[#141414] border border-white/5 group space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-white truncate">{item.nome}</p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  {fmt(item.preco)} × {item.quantidade} ={" "}
                  <span className="text-orange-400 font-extrabold">{fmt(item.preco * item.quantidade)}</span>
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => updateQty(item.produto_id, -1)} className="h-8 w-8 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-extrabold w-7 text-center text-white tabular-nums">{item.quantidade}</span>
                <button onClick={() => updateQty(item.produto_id, 1)} className="h-8 w-8 rounded-xl bg-zinc-900 border border-white/5 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button onClick={() => removeFromCart(item.produto_id)} className="h-8 w-8 rounded-xl flex items-center justify-center text-zinc-600 hover:text-red-400 hover:bg-red-400/10 transition-colors ml-0.5">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Cost / Margin row */}
            {item.custo == null ? (
              <button
                onClick={() => updateCusto(item.produto_id, 0)}
                className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-zinc-600 hover:text-zinc-400 transition-colors"
              >
                <TrendingUp className="h-3 w-3" />
                Informar custo
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 shrink-0">Custo:</span>
                <CurrencyInput
                  value={item.custo || 0}
                  onChange={(v) => updateCusto(item.produto_id, v)}
                  className="h-7 w-24 rounded-lg text-xs px-2"
                />
                {item.custo > 0 && (
                  <span className={cn(
                    "text-[10px] font-extrabold tabular-nums",
                    margem! >= 30 ? "text-orange-400" : margem! >= 15 ? "text-amber-400" : "text-red-400"
                  )}>
                    {margem!.toFixed(1)}% margem
                  </span>
                )}
                <button
                  onClick={() => updateCusto(item.produto_id, undefined)}
                  className="ml-auto text-zinc-700 hover:text-zinc-400 transition-colors"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  if (view === "historico") {
    return (
      <div className="min-h-full bg-background text-foreground font-sans selection:bg-orange-400/30 selection:text-orange-400">
        <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 py-4 flex items-center gap-4">
          <button
            onClick={() => setView("pdv")}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-foreground tracking-tight">Histórico de Vendas</h1>
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">
              Vendas rápidas registradas
            </p>
          </div>
        </header>

        <div className="max-w-[1100px] mx-auto p-4 sm:p-6">
          <HistoricoVendasRapidas
            estabelecimentoId={estabelecimentoAtivoId}
            usuarioId={usuario?.id ?? null}
            isAdmin={usuario?.tipo === "admin"}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-background text-foreground font-sans selection:bg-orange-400/30 selection:text-orange-400 relative">

      {/* ── Header ── */}
      <header className="border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 py-4 flex items-center gap-4">
        <button
          onClick={() => navigate("/")}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-muted text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-bold text-foreground tracking-tight">Venda Rápida</h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">PDV Simplificado</p>
        </div>
        <button
          onClick={() => setView("historico")}
          className="flex h-10 items-center gap-2 rounded-full border border-border bg-muted px-4 text-xs font-bold uppercase tracking-widest text-muted-foreground hover:bg-accent hover:text-foreground transition-colors shrink-0"
        >
          <History className="h-4 w-4" />
          <span className="hidden sm:inline">Histórico</span>
        </button>
      </header>

      {/* ── Caixa Bloqueio ── */}
      {!caixaAtivo && (
        <div className="mx-4 sm:mx-6 mt-4 flex flex-col items-center gap-4 p-6 rounded-2xl bg-red-500/5 border border-red-500/15 text-center">
          <div className="h-14 w-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <AlertCircle className="h-7 w-7 text-red-400" />
          </div>
          <div>
          <p className="text-sm font-extrabold text-foreground mb-1">Caixa fechado</p>
            <p className="text-xs text-muted-foreground">Abra o caixa antes de registrar vendas.</p>
          </div>
          <button
            onClick={() => navigate("/caixa")}
            className="h-10 px-6 rounded-xl bg-orange-500 text-white text-xs font-extrabold uppercase tracking-widest hover:bg-orange-400 transition-all"
          >
            Abrir Caixa
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-0 lg:gap-0 max-w-[1600px] mx-auto">

        {/* ── LEFT — Product Selection ── */}
        <div className="flex-1 p-4 sm:p-6 space-y-5">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              data-tour="busca-produto"
              placeholder="Buscar produto..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="w-full h-12 rounded-2xl border border-border bg-card pl-11 pr-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-orange-500/50 focus:ring-1 focus:ring-orange-500/30 transition-all"
            />
          </div>

          <div className="flex gap-2 flex-wrap justify-center" data-tour="categorias">
            <button
              onClick={() => setCatSelecionada(null)}
              className={cn(
                "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all",
                catSelecionada === null
                  ? "bg-orange-500 text-white shadow-[0_0_20px_rgba(249,115,22,0.15)]"
                  : "bg-muted border border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
              )}
            >
              Todos
            </button>
            {categorias?.map((c) => (
              <button
                key={c.id}
                onClick={() => setCatSelecionada(c.id)}
                className={cn(
                  "px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-all",
                  catSelecionada === c.id
                  ? "bg-orange-500 text-white shadow-[0_0_20px_rgba(249,115,22,0.15)]"
                  : "bg-muted border border-border text-muted-foreground hover:text-foreground hover:border-primary/30"
                )}
              >
                {c.nome}
              </button>
            ))}
          </div>

          <ScrollArea className="h-[calc(100vh-18rem)] lg:pb-0">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 pb-20 lg:pb-0">
              {produtosFiltrados.map((p) => {
                const inCart = cart.find((i) => i.produto_id === p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => addToCart(p)}
                    className={cn(
                      "group relative flex flex-col items-start gap-2 p-4 rounded-[1.5rem] border transition-all text-left overflow-hidden",
                      inCart
                        ? "border-orange-500/30 bg-orange-500/5 shadow-[0_0_30px_rgba(249,115,22,0.08)]"
                        : "border-border bg-card hover:border-primary/20 hover:bg-accent"
                    )}
                  >
                    <div className="absolute inset-0 bg-gradient-to-br from-orange-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{p.categoria}</span>
                    <span className="text-sm font-bold text-foreground leading-tight line-clamp-2">{p.nome}</span>
                    <span className="text-lg font-extrabold text-orange-400 mt-auto">{fmt(p.preco_venda)}</span>
                    {inCart && (
                      <span className="absolute top-3 right-3 bg-orange-500 text-white text-[11px] font-extrabold h-6 min-w-6 px-1.5 rounded-full flex items-center justify-center shadow-lg">
                        {inCart.quantidade}
                      </span>
                    )}
                  </button>
                );
              })}
              {produtosFiltrados.length === 0 && (
                <div className="col-span-full flex flex-col items-center justify-center py-20 text-zinc-600">
                  <Search className="h-10 w-10 mb-3 opacity-30" />
                  <p className="text-sm font-bold">Nenhum produto encontrado</p>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* ── RIGHT — Cart Panel (Desktop only) ── */}
        <div className="hidden lg:flex w-[400px] xl:w-[420px] shrink-0 lg:border-l border-border bg-card flex-col min-h-full sticky top-0">

          <div className="p-5 pb-4 border-b border-border">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center">
                  <ShoppingCart className="h-5 w-5 text-orange-400" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-foreground tracking-tight">Carrinho</h2>
                  <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                    {totalItens === 0 ? "Vazio" : `${totalItens} ${totalItens === 1 ? "item" : "itens"}`}
                  </p>
                </div>
              </div>
              {cart.length > 0 && (
                <button onClick={() => setCart([])} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-red-400 transition-colors">
                  Limpar
                </button>
              )}
            </div>
          </div>

          <ScrollArea className="flex-1 min-h-0">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                <div className="h-16 w-16 rounded-[2rem] bg-muted border border-border flex items-center justify-center mb-4">
                  <ShoppingCart className="h-7 w-7 text-muted-foreground" />
                </div>
                <p className="text-sm font-bold text-muted-foreground">Toque nos produtos para adicionar</p>
              </div>
            ) : (
              <div className="p-4">
                {renderCartItems()}
              </div>
            )}
          </ScrollArea>

          {/* Footer: Total + CTA */}
          <div className="mt-auto border-t border-border p-5 space-y-4 bg-background">
            <div className="rounded-2xl bg-card border border-border p-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Total</span>
              <span className="text-2xl font-extrabold text-orange-400 tabular-nums whitespace-nowrap">{fmt(total)}</span>
            </div>

            <button
              onClick={handleRegistrar}
              disabled={cart.length === 0 || !caixaAtivo}
              className={cn(
                "w-full h-14 rounded-2xl font-extrabold text-base transition-all flex items-center justify-center gap-2",
                cart.length > 0 && caixaAtivo
                  ? "bg-orange-500 text-white hover:bg-orange-400 shadow-[0_0_30px_rgba(249,115,22,0.2)] active:scale-[0.98]"
                  : "bg-muted text-muted-foreground cursor-not-allowed"
              )}
            >
              <Receipt className="h-5 w-5" /> {!caixaAtivo ? "Caixa Fechado" : "Registrar Venda"}
            </button>
          </div>
        </div>
      </div>

      {/* ── Mobile Fixed Bottom Bar ── */}
      {cart.length > 0 && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0a0a0a]/95 backdrop-blur-md" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">
                {totalItens} {totalItens === 1 ? "item" : "itens"}
              </span>
              <span className="text-xl font-extrabold text-orange-400 tabular-nums">{fmt(total)}</span>
            </div>
            <button
              onClick={() => setResumoOpen(true)}
              className="shrink-0 h-12 px-6 rounded-2xl font-extrabold text-sm bg-orange-500 text-white hover:bg-orange-400 shadow-[0_0_20px_rgba(249,115,22,0.2)] active:scale-[0.98] transition-all flex items-center gap-2"
            >
              Continuar <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* ── Mobile Cart Summary Drawer ── */}
      <Drawer open={resumoOpen} onOpenChange={setResumoOpen}>
        <DrawerContent className="bg-[#0a0a0a] border-white/10 max-h-[85vh]">
          <DrawerHeader className="border-b border-white/5 pb-4">
            <div className="flex items-center justify-between">
              <DrawerTitle className="text-white font-extrabold text-lg">Resumo do Pedido</DrawerTitle>
              <button onClick={() => setResumoOpen(false)} className="h-8 w-8 rounded-xl flex items-center justify-center text-zinc-500 hover:text-white hover:bg-zinc-800 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500 mt-1">
              {totalItens} {totalItens === 1 ? "item" : "itens"}
            </p>
          </DrawerHeader>

          <ScrollArea className="flex-1 min-h-0 max-h-[45vh] px-4 py-4">
            {renderCartItems()}
          </ScrollArea>

          <div className="border-t border-white/5 p-4 space-y-3" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}>
            <div className="rounded-2xl bg-[#141414] border border-white/5 p-4 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-zinc-500">Total</span>
              <span className="text-2xl font-extrabold text-orange-400 tabular-nums">{fmt(total)}</span>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => { setResumoOpen(false); setCart([]); }}
                className="flex-1 h-12 rounded-2xl font-bold text-sm border border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-all"
              >
                Limpar
              </button>
              <button
                onClick={handleRegistrar}
                disabled={!caixaAtivo}
                className={cn(
                  "flex-[2] h-12 rounded-2xl font-extrabold text-sm transition-all flex items-center justify-center gap-2",
                  caixaAtivo
                    ? "bg-orange-500 text-white hover:bg-orange-400 shadow-[0_0_20px_rgba(249,115,22,0.2)] active:scale-[0.98]"
                    : "bg-zinc-800 text-zinc-500 cursor-not-allowed"
                )}
              >
                <Receipt className="h-4 w-4" /> {caixaAtivo ? "Registrar Venda" : "Caixa Fechado"}
              </button>
            </div>
          </div>
        </DrawerContent>
      </Drawer>

      {/* ── Payment Modal ── */}
      {usuario && estabelecimentoAtivoId && (
        <VendaRapidaPagamentoModal
          open={pagamentoModalOpen}
          onOpenChange={setPagamentoModalOpen}
          itens={cart}
          total={total}
          estabelecimentoId={estabelecimentoAtivoId}
          usuarioId={usuario.id}
          caixaId={caixaAtivo?.id ?? null}
          onSuccess={() => setCart([])}
        />
      )}
    </div>
  );
}
