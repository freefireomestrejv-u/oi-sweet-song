import { useState, useRef, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { Button } from "@/components/ui/button";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { ArrowLeft, Minus, Plus, Save, ShoppingBag, UtensilsCrossed } from "lucide-react";
import { formatBRL } from "@/utils/format";
import PremiumLoader from "@/components/PremiumLoader";
import { usePromocoesAtivas } from "@/hooks/usePromocoesAtivas";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";

type DraftItem = {
  tempId: string;
  produto_id: string;
  nome_produto: string;
  preco_unitario: number;
  preco_original: number;
  quantidade: number;
  modo: "aqui" | "viagem";
};

/** Round promotional price to nearest .49 or .99 ending */
function roundPromoPrice(value: number): number {
  const intPart = Math.floor(value);
  const frac = value - intPart;
  // Choose nearest between .49 and .99
  const opt49 = intPart + 0.49;
  const opt99 = intPart + 0.99;
  // Also consider previous integer's .99
  const optPrev99 = intPart - 1 + 0.99;
  
  const candidates = [optPrev99, opt49, opt99].filter(c => c > 0);
  let best = candidates[0];
  let bestDist = Math.abs(value - best);
  for (const c of candidates) {
    const dist = Math.abs(value - c);
    if (dist < bestDist) { best = c; bestDist = dist; }
  }
  return best;
}

export default function NovaComanda() {
  const { session, usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const draftState = location.state as { nome_cliente?: string; numero_mesa?: string } | null;

  const [items, setItems] = useState<DraftItem[]>([]);
  const [modoItem, setModoItem] = useState<"aqui" | "viagem">("aqui");
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [identificacaoOpen, setIdentificacaoOpen] = useState(false);
  const [identificacaoValue, setIdentificacaoValue] = useState("");
  const [stockAlertOpen, setStockAlertOpen] = useState(false);
  const [stockAlertLimit, setStockAlertLimit] = useState(0);
  const nextId = useRef(1);

  const { data: estabConfig } = useQuery({
    queryKey: ["estabelecimento-config", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("estilo_comanda, momento_identificacao")
        .eq("id", estabelecimentoAtivoId!)
        .single();
      if (error) throw error;
      return data as { estilo_comanda: string; momento_identificacao: string };
    },
  });

  const { data: cardapio = [], isLoading: loadingCardapio } = useCardapioAtivo();
  const { getDesconto } = usePromocoesAtivas();
  const { data: caixaAtivo, isLoading: loadingCaixa } = useCaixaAtivo();
  const [caixaAlertOpen, setCaixaAlertOpen] = useState(false);

  // Fetch stock for all products
  const { data: estoqueData } = useQuery({
    queryKey: ["estoque-produtos", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data } = await supabase
        .from("produtos")
        .select("id, controla_estoque, modo_custo, estoque(quantidade_atual)")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .eq("ativo", true);
      return data ?? [];
    },
  });

  // Fetch reserved quantities from open comandas
  const { data: reservedData } = useQuery({
    queryKey: ["reserved-stock", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data } = await supabase
        .from("comanda_itens")
        .select("produto_id, quantidade, comandas!inner(status, estabelecimento_id)")
        .eq("comandas.estabelecimento_id", estabelecimentoAtivoId!)
        .eq("comandas.status", "aberta");
      return data ?? [];
    },
  });

  // Fetch recipe data for ficha_tecnica products
  const { data: receitaInsumos } = useQuery({
    queryKey: ["produto-insumos-stock", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data } = await supabase
        .from("produto_insumos")
        .select("produto_id, quantidade_usada, insumos(id, estoque_atual, controla_estoque)")
        .eq("insumos.controla_estoque", true);
      return (data ?? []) as any[];
    },
  });

  const { data: receitaPreparos } = useQuery({
    queryKey: ["produto-preparos-stock", estabelecimentoAtivoId],
    enabled: !!estabelecimentoAtivoId,
    queryFn: async () => {
      const { data } = await supabase
        .from("produto_preparos")
        .select("produto_id, quantidade_usada, preparos(id, estoque_atual)");
      return (data ?? []) as any[];
    },
  });

  // Compute available stock per product
  const availableStock = useMemo(() => {
    const stock: Record<string, number> = {};
    if (!estoqueData) return stock;

    // Reserved quantities from other open comandas
    const reserved: Record<string, number> = {};
    (reservedData ?? []).forEach((r: any) => {
      reserved[r.produto_id] = (reserved[r.produto_id] ?? 0) + r.quantidade;
    });

    for (const prod of estoqueData as any[]) {
      if (!prod.controla_estoque) continue;

      if (prod.modo_custo === "ficha_tecnica" || prod.modo_custo === "insumos") {
        // Calculate max producible from recipe ingredients
        const insumoItems = (receitaInsumos ?? []).filter((ri: any) => ri.produto_id === prod.id && ri.insumos);
        const preparoItems = (receitaPreparos ?? []).filter((rp: any) => rp.produto_id === prod.id && rp.preparos);

        let maxProducible = Infinity;

        for (const ri of insumoItems) {
          if (ri.insumos && ri.quantidade_usada > 0) {
            const possible = Math.floor(ri.insumos.estoque_atual / ri.quantidade_usada);
            maxProducible = Math.min(maxProducible, possible);
          }
        }
        for (const rp of preparoItems) {
          if (rp.preparos && rp.quantidade_usada > 0) {
            const possible = Math.floor(rp.preparos.estoque_atual / rp.quantidade_usada);
            maxProducible = Math.min(maxProducible, possible);
          }
        }

        if (maxProducible === Infinity) {
          // No recipe items found, fall back to direct stock
          const directStock = Array.isArray(prod.estoque) ? (prod.estoque[0]?.quantidade_atual ?? 0) : (prod.estoque?.quantidade_atual ?? 0);
          stock[prod.id] = Math.max(0, directStock - (reserved[prod.id] ?? 0));
        } else {
          stock[prod.id] = Math.max(0, maxProducible - (reserved[prod.id] ?? 0));
        }
      } else {
        // Direct stock (manual cost)
        const directStock = Array.isArray(prod.estoque) ? (prod.estoque[0]?.quantidade_atual ?? 0) : (prod.estoque?.quantidade_atual ?? 0);
        stock[prod.id] = Math.max(0, directStock - (reserved[prod.id] ?? 0));
      }
    }
    return stock;
  }, [estoqueData, reservedData, receitaInsumos, receitaPreparos]);

  // Check if product has stock control
  const hasStockControl = (produtoId: string): boolean => {
    if (!estoqueData) return false;
    const prod = (estoqueData as any[]).find((p: any) => p.id === produtoId);
    return prod?.controla_estoque ?? false;
  };

  // Get available quantity for a product (considering draft items too)
  const getAvailableQty = (produtoId: string): number => {
    if (!hasStockControl(produtoId)) return Infinity;
    const baseAvailable = availableStock[produtoId] ?? 0;
    const draftQty = items.filter(i => i.produto_id === produtoId).reduce((sum, i) => sum + i.quantidade, 0);
    return baseAvailable - draftQty;
  };

  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel("__todos__");
  }

  const estilo = estabConfig?.estilo_comanda ?? "numero_sequencial";
  const momento = estabConfig?.momento_identificacao ?? "antes";

  const getItem = (produtoId: string, modo: "aqui" | "viagem") =>
    items.find((i) => i.produto_id === produtoId && i.modo === modo);

  const addItem = (produto: { id: string; nome: string; preco_venda: number }, modo: "aqui" | "viagem") => {
    // Stock validation
    const available = getAvailableQty(produto.id);
    if (hasStockControl(produto.id) && available <= 0) {
      const limit = availableStock[produto.id] ?? 0;
      setStockAlertLimit(limit);
      setStockAlertOpen(true);
      return;
    }

    // Apply active promotion discount with .49/.99 rounding
    const desconto = getDesconto(produto.id);
    const precoFinal = desconto > 0
      ? roundPromoPrice(produto.preco_venda * (1 - desconto / 100))
      : produto.preco_venda;

    setItems((prev) => {
      const existing = prev.find((i) => i.produto_id === produto.id && i.modo === modo);
      if (existing) {
        return prev.map((i) =>
          i.produto_id === produto.id && i.modo === modo
            ? { ...i, quantidade: i.quantidade + 1 }
            : i
        );
      }
      return [
        ...prev,
        {
          tempId: `draft-${nextId.current++}`,
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: precoFinal,
          preco_original: produto.preco_venda,
          quantidade: 1,
          modo,
        },
      ];
    });
  };

  const updateQty = (tempId: string, newQty: number) => {
    if (newQty < 1) {
      setItems((prev) => prev.filter((i) => i.tempId !== tempId));
    } else {
      setItems((prev) => prev.map((i) => (i.tempId === tempId ? { ...i, quantidade: newQty } : i)));
    }
  };

  const total = items.reduce((sum, i) => sum + i.preco_unitario * i.quantidade, 0);
  const subtotalOriginal = items.reduce((sum, i) => sum + i.preco_original * i.quantidade, 0);
  const descontoTotal = subtotalOriginal - total;
  const hasDiscount = descontoTotal > 0.01;

  const saveComanda = async (identification?: { nome_cliente?: string; numero_mesa?: string }) => {
    if (items.length === 0) {
      toast.error("Adicione pelo menos um item antes de salvar.");
      return;
    }
    setIsSaving(true);
    try {
      const { data: maxRow } = await supabase
        .from("comandas")
        .select("numero")
        .eq("estabelecimento_id", estabelecimentoAtivoId!)
        .order("numero", { ascending: false })
        .limit(1)
        .maybeSingle();
      const nextNumero = (maxRow?.numero ?? 0) + 1;

      const ident = identification || draftState || {};

      const { data: comanda, error: cmdError } = await supabase
        .from("comandas")
        .insert({
          estabelecimento_id: estabelecimentoAtivoId!,
          criada_por: usuario!.id,
          numero: nextNumero,
          nome_cliente: ident.nome_cliente || null,
          numero_mesa: ident.numero_mesa || null,
        })
        .select()
        .single();

      if (cmdError) throw cmdError;

      const { error: itemsError } = await supabase.from("comanda_itens").insert(
        items.map((i) => ({
          comanda_id: comanda.id,
          produto_id: i.produto_id,
          nome_produto: i.nome_produto,
          preco_unitario: i.preco_unitario,
          quantidade: i.quantidade,
          subtotal: i.preco_unitario * i.quantidade,
          modo: i.modo,
          preco_original: i.preco_original !== i.preco_unitario ? i.preco_original : null,
          percentual_desconto: i.preco_original !== i.preco_unitario
            ? Math.round((1 - i.preco_unitario / i.preco_original) * 100)
            : 0,
        }))
      );

      if (itemsError) throw itemsError;

      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      toast.success("Comanda criada!");
      navigate("/comandas", { replace: true });
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar comanda");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = () => {
    if (items.length === 0) {
      toast.error("Adicione pelo menos um item.");
      return;
    }
    if (estilo !== "numero_sequencial" && momento === "depois" && !draftState?.nome_cliente && !draftState?.numero_mesa) {
      setIdentificacaoValue("");
      setIdentificacaoOpen(true);
      return;
    }
    saveComanda();
  };

  // ProtectedRoute handles auth loading
  if (!session || !usuario) return <Navigate to="/login" replace />;
  if (loadingCardapio || loadingCaixa) return <div className="flex-1 flex items-center justify-center bg-background"><PremiumLoader text="Carregando" /></div>;

  // Block if caixa is closed
  if (!caixaAtivo) {
    return (
      <div className="min-h-full bg-background flex flex-col">
        <header className="border-b px-4 py-3 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/comandas")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <h1 className="text-xl font-bold text-foreground truncate">Nova Comanda</h1>
        </header>
        <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
          <div className="rounded-full bg-yellow-500/10 p-4">
            <Save className="h-8 w-8 text-yellow-500" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Caixa fechado</h2>
          <p className="text-sm text-muted-foreground max-w-sm">O caixa está fechado. Abra o caixa antes de criar uma comanda.</p>
          <Button onClick={() => navigate("/caixa")}>Abrir Caixa</Button>
        </div>
      </div>
    );
  }

  const isAllView = categoriaSel === "__todos__";
  const categoriaProdutos = isAllView ? [] : (cardapio.find((c) => c.id === categoriaSel)?.produtos ?? []);

  return (
    <div className="min-h-full bg-background flex flex-col">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/comandas")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <h1 className="text-xl font-bold text-foreground truncate">Nova Comanda</h1>
      </header>

      <div className="border-b px-4 py-2.5 flex items-center justify-between bg-card shadow-sm">
        <span className="text-sm font-medium text-muted-foreground">Total</span>
        <span className="text-xl font-bold text-foreground tracking-tight">{formatBRL(total)}</span>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-5 pb-[max(env(safe-area-inset-bottom,0px),6rem)]">
        {/* Modo Aqui / Viagem */}
        <div className="flex items-center rounded-xl bg-muted p-1 gap-1">
          <button
            onClick={() => setModoItem("aqui")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              modoItem === "aqui"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <UtensilsCrossed className="h-4 w-4" /> Comer Aqui
          </button>
          <button
            onClick={() => setModoItem("viagem")}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
              modoItem === "viagem"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ShoppingBag className="h-4 w-4" /> Viagem
          </button>
        </div>

        {/* Categorias */}
        <ScrollArea className="w-full whitespace-nowrap">
          <div className="flex gap-2 pb-1">
            <button
              onClick={() => setCategoriaSel("__todos__")}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                categoriaSel === "__todos__"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              }`}
            >
              Todos
            </button>
            {cardapio.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setCategoriaSel(cat.id)}
                className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  categoriaSel === cat.id
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
              >
                {cat.nome}
              </button>
            ))}
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        {/* Produtos */}
        {isAllView ? (
          /* All products grouped by category */
          <div className="space-y-5">
            {cardapio.map((cat) => (
              <div key={cat.id}>
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2 px-1">{cat.nome}</h3>
                <div className="grid grid-cols-1 gap-2">
                  {cat.produtos.map((p: any) => {
                    const item = getItem(p.id, modoItem);
                    const qty = item?.quantidade ?? 0;
                    const availQty = getAvailableQty(p.id);
                    const atLimit = hasStockControl(p.id) && availQty <= 0;
                    return (
                      <div
                        key={`${p.id}-${modoItem}`}
                        className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                          qty > 0 ? "border-primary/30 bg-primary/5" : "border-border bg-card"
                        }`}
                      >
                        <div className="flex flex-col min-w-0 flex-1 mr-3">
                          <span className="text-sm font-medium text-foreground truncate">{p.nome}</span>
                          {(() => {
                            const desc = getDesconto(p.id);
                            const precoOriginal = Number(p.preco_venda);
                            const precoComDesconto = desc > 0 ? roundPromoPrice(precoOriginal * (1 - desc / 100)) : precoOriginal;
                            return desc > 0 ? (
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs text-muted-foreground line-through">{formatBRL(precoOriginal)}</span>
                                <span className="text-xs font-semibold text-primary">{formatBRL(precoComDesconto)}</span>
                                <span className="text-[10px] bg-primary/10 text-primary px-1 py-0.5 rounded font-bold">-{desc}%</span>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">{formatBRL(precoOriginal)}</span>
                            );
                          })()}
                          {hasStockControl(p.id) && (
                            <span className={`text-[10px] mt-0.5 ${availQty <= 0 ? "text-destructive" : "text-muted-foreground"}`}>
                              {availQty <= 0 ? "Sem estoque" : `${availQty} disponível`}
                            </span>
                          )}
                        </div>
                        {qty === 0 ? (
                          <Button size="sm" variant="outline" className="h-9 w-9 p-0 rounded-lg shrink-0" onClick={() => addItem(p, modoItem)} disabled={atLimit}>
                            <Plus className="h-4 w-4" />
                          </Button>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => updateQty(item!.tempId, qty - 1)}>
                              <Minus className="h-3.5 w-3.5" />
                            </Button>
                            <span className="w-7 text-center text-sm font-bold text-foreground">{qty}</span>
                            <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => addItem(p, modoItem)} disabled={atLimit}>
                              <Plus className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* Single category view */
          <div className="grid grid-cols-1 gap-2">
            {categoriaProdutos.map((p: any) => {
              const item = getItem(p.id, modoItem);
              const qty = item?.quantidade ?? 0;
              const availQty = getAvailableQty(p.id);
              const atLimit = hasStockControl(p.id) && availQty <= 0;
              return (
                <div
                  key={`${p.id}-${modoItem}`}
                  className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                    qty > 0 ? "border-primary/30 bg-primary/5" : "border-border bg-card"
                  }`}
                >
                  <div className="flex flex-col min-w-0 flex-1 mr-3">
                    <span className="text-sm font-medium text-foreground truncate">{p.nome}</span>
                    {(() => {
                      const desc = getDesconto(p.id);
                      const precoOriginal = Number(p.preco_venda);
                      const precoComDesconto = desc > 0 ? roundPromoPrice(precoOriginal * (1 - desc / 100)) : precoOriginal;
                      return desc > 0 ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs text-muted-foreground line-through">{formatBRL(precoOriginal)}</span>
                          <span className="text-xs font-semibold text-primary">{formatBRL(precoComDesconto)}</span>
                          <span className="text-[10px] bg-primary/10 text-primary px-1 py-0.5 rounded font-bold">-{desc}%</span>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">{formatBRL(precoOriginal)}</span>
                      );
                    })()}
                    {hasStockControl(p.id) && (
                      <span className={`text-[10px] mt-0.5 ${availQty <= 0 ? "text-destructive" : "text-muted-foreground"}`}>
                        {availQty <= 0 ? "Sem estoque" : `${availQty} disponível`}
                      </span>
                    )}
                  </div>
                  {qty === 0 ? (
                    <Button size="sm" variant="outline" className="h-9 w-9 p-0 rounded-lg shrink-0" onClick={() => addItem(p, modoItem)} disabled={atLimit}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => updateQty(item!.tempId, qty - 1)}>
                        <Minus className="h-3.5 w-3.5" />
                      </Button>
                      <span className="w-7 text-center text-sm font-bold text-foreground">{qty}</span>
                      <Button variant="outline" size="icon" className="h-8 w-8 rounded-lg" onClick={() => addItem(p, modoItem)} disabled={atLimit}>
                        <Plus className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
            {categoriaProdutos.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-6">Sem produtos nesta categoria.</p>
            )}
          </div>
        )}

        {/* Resumo dos itens selecionados */}
        {items.length > 0 && (
          <div className="rounded-xl border bg-card p-4 space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Itens selecionados</h3>
            {items.map((item) => (
              <div key={item.tempId} className="flex items-center justify-between text-sm">
                <span className="text-foreground truncate">
                  {item.nome_produto} <span className="text-muted-foreground">x{item.quantidade}</span>
                  {item.modo === "viagem" && <span className="text-xs text-muted-foreground ml-1">(viagem)</span>}
                </span>
                <span className="font-medium text-foreground shrink-0">{formatBRL(item.preco_unitario * item.quantidade)}</span>
              </div>
            ))}
            {hasDiscount && (
              <div className="border-t border-border pt-2 mt-2 space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Subtotal original</span>
                  <span className="text-muted-foreground line-through">{formatBRL(subtotalOriginal)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-primary font-medium">Desconto aplicado</span>
                  <span className="text-primary font-medium">- {formatBRL(descontoTotal)}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-bold">
                  <span className="text-foreground">Total a cobrar</span>
                  <span className="text-foreground">{formatBRL(total)}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Barra fixa inferior */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 max-w-4xl mx-auto">
          <div className="flex flex-col min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total</span>
            <span className="text-xl font-extrabold text-foreground tabular-nums">{formatBRL(total)}</span>
          </div>
          <Button size="sm" className="rounded-xl gap-1.5" onClick={handleSave} disabled={isSaving || items.length === 0}>
            <Save className="h-4 w-4" /> {isSaving ? "Salvando..." : "Salvar"}
          </Button>
        </div>
      </div>

      {/* Dialog de identificacao "depois" */}
      <Dialog open={identificacaoOpen} onOpenChange={setIdentificacaoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{estilo === "numero_mesa" ? "Numero da Mesa" : "Nome do Cliente"}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!identificacaoValue.trim()) {
                toast.error(estilo === "numero_mesa" ? "Informe o numero da mesa" : "Informe o nome do cliente");
                return;
              }
              const ident = estilo === "numero_mesa" ? { numero_mesa: identificacaoValue.trim() } : { nome_cliente: identificacaoValue.trim() };
              setIdentificacaoOpen(false);
              saveComanda(ident);
            }}
            className="space-y-4"
          >
            <Input
              value={identificacaoValue}
              onChange={(e) => setIdentificacaoValue(e.target.value)}
              placeholder={estilo === "numero_mesa" ? "Ex: 12" : "Ex: Joao da Silva"}
              autoFocus
              required
            />
            <Button type="submit" className="w-full" disabled={isSaving}>
              {isSaving ? "Salvando..." : "Confirmar e Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Alert de estoque insuficiente */}
      <AlertDialog open={stockAlertOpen} onOpenChange={setStockAlertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Item indisponível</AlertDialogTitle>
            <AlertDialogDescription>
              Você atingiu o limite de {stockAlertLimit} unidade{stockAlertLimit !== 1 ? "s" : ""} disponíveis em estoque para este item. Renove seu estoque para continuar vendendo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setStockAlertOpen(false)}>OK</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
