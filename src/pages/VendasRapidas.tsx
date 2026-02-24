import { useState, useMemo } from "react";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  Loader2,
  Search,
  Receipt,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CartItem {
  produto_id: string;
  nome: string;
  preco: number;
  quantidade: number;
}

const FORMAS_PAGAMENTO = [
  { value: "dinheiro", label: "Dinheiro" },
  { value: "pix", label: "PIX" },
  { value: "credito", label: "Cartão Crédito" },
  { value: "debito", label: "Cartão Débito" },
];

export default function VendasRapidas() {
  const { data: categorias, isLoading: loadingCardapio } = useCardapioAtivo();
  const { data: caixaAtivo } = useCaixaAtivo();
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();

  const [cart, setCart] = useState<CartItem[]>([]);
  const [formaPagamento, setFormaPagamento] = useState("dinheiro");
  const [busca, setBusca] = useState("");
  const [catSelecionada, setCatSelecionada] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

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

  const addToCart = (produto: { id: string; nome: string; preco_venda: number }) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.produto_id === produto.id);
      if (existing) {
        return prev.map((i) =>
          i.produto_id === produto.id ? { ...i, quantidade: i.quantidade + 1 } : i
        );
      }
      return [...prev, { produto_id: produto.id, nome: produto.nome, preco: produto.preco_venda, quantidade: 1 }];
    });
  };

  const updateQty = (produtoId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.produto_id === produtoId ? { ...i, quantidade: i.quantidade + delta } : i))
        .filter((i) => i.quantidade > 0)
    );
  };

  const removeFromCart = (produtoId: string) => {
    setCart((prev) => prev.filter((i) => i.produto_id !== produtoId));
  };

  const handleSalvar = async () => {
    if (cart.length === 0) return toast.error("Adicione ao menos um item.");
    if (!usuario || !estabelecimentoAtivoId) return toast.error("Usuário não identificado.");

    setSalvando(true);
    try {
      // 1. Criar a venda rápida
      const { data: venda, error: vendaErr } = await supabase
        .from("vendas_rapidas" as any)
        .insert({
          estabelecimento_id: estabelecimentoAtivoId,
          registrado_por: usuario.id,
          caixa_id: caixaAtivo?.id ?? null,
          forma_pagamento: formaPagamento,
          valor_total: total,
        } as any)
        .select("id")
        .single();

      if (vendaErr) throw vendaErr;

      // 2. Inserir os itens
      const itens = cart.map((i) => ({
        venda_rapida_id: (venda as any).id,
        produto_id: i.produto_id,
        nome_produto: i.nome,
        quantidade: i.quantidade,
        preco_unitario: i.preco,
        subtotal: i.preco * i.quantidade,
      }));

      const { error: itensErr } = await supabase
        .from("venda_rapida_itens" as any)
        .insert(itens as any);

      if (itensErr) throw itensErr;

      toast.success("Venda registrada com sucesso!");
      setCart([]);
      setFormaPagamento("dinheiro");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message ?? "Erro ao registrar venda.");
    } finally {
      setSalvando(false);
    }
  };

  const formatCurrency = (v: number) =>
    v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  if (loadingCardapio) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-lime-400" />
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 p-4 md:p-6 min-h-[calc(100vh-4rem)]">
      {/* ── Left: Product Selection ── */}
      <div className="flex-1 space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
            <Receipt className="h-6 w-6 text-lime-400" />
            Venda Rápida
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Registre vendas de forma simplificada</p>
        </div>

        {/* Caixa warning */}
        {!caixaAtivo && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-400/10 border border-amber-400/20 text-amber-400 text-sm">
            <AlertCircle className="h-4 w-4 shrink-0" />
            Nenhum caixa aberto. A venda será registrada sem vínculo ao caixa.
          </div>
        )}

        {/* Search + Category filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Buscar produto..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            <Badge
              variant={catSelecionada === null ? "default" : "outline"}
              className={cn(
                "cursor-pointer transition-colors",
                catSelecionada === null
                  ? "bg-lime-400 text-black hover:bg-lime-300"
                  : "hover:bg-accent"
              )}
              onClick={() => setCatSelecionada(null)}
            >
              Todos
            </Badge>
            {categorias?.map((c) => (
              <Badge
                key={c.id}
                variant={catSelecionada === c.id ? "default" : "outline"}
                className={cn(
                  "cursor-pointer transition-colors",
                  catSelecionada === c.id
                    ? "bg-lime-400 text-black hover:bg-lime-300"
                    : "hover:bg-accent"
                )}
                onClick={() => setCatSelecionada(c.id)}
              >
                {c.nome}
              </Badge>
            ))}
          </div>
        </div>

        {/* Products grid */}
        <ScrollArea className="h-[calc(100vh-20rem)]">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {produtosFiltrados.map((p) => {
              const inCart = cart.find((i) => i.produto_id === p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => addToCart(p)}
                  className={cn(
                    "relative flex flex-col items-center gap-1 p-4 rounded-2xl border transition-all text-center",
                    "hover:border-lime-400/50 hover:shadow-[0_0_15px_rgba(163,230,53,0.1)]",
                    inCart
                      ? "border-lime-400/40 bg-lime-400/5"
                      : "border-border bg-card"
                  )}
                >
                  <span className="text-sm font-medium text-foreground leading-tight">{p.nome}</span>
                  <span className="text-xs text-muted-foreground">{p.categoria}</span>
                  <span className="text-base font-bold text-lime-400 mt-1">
                    {formatCurrency(p.preco_venda)}
                  </span>
                  {inCart && (
                    <span className="absolute -top-2 -right-2 bg-lime-400 text-black text-xs font-bold h-6 w-6 rounded-full flex items-center justify-center shadow">
                      {inCart.quantidade}
                    </span>
                  )}
                </button>
              );
            })}
            {produtosFiltrados.length === 0 && (
              <div className="col-span-full text-center text-muted-foreground py-12">
                Nenhum produto encontrado
              </div>
            )}
          </div>
        </ScrollArea>
      </div>

      {/* ── Right: Cart ── */}
      <Card className="w-full lg:w-96 shrink-0 flex flex-col border-border">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-foreground text-lg">
            <ShoppingCart className="h-5 w-5 text-lime-400" />
            Carrinho
            {cart.length > 0 && (
              <Badge className="bg-lime-400 text-black ml-auto">{cart.length}</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col gap-4">
          {/* Cart items */}
          <ScrollArea className="flex-1 min-h-[200px] max-h-[40vh]">
            {cart.length === 0 ? (
              <div className="text-center text-muted-foreground py-12 text-sm">
                Clique nos produtos para adicionar
              </div>
            ) : (
              <div className="space-y-3 pr-2">
                {cart.map((item) => (
                  <div
                    key={item.produto_id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-accent/30 border border-border"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{item.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatCurrency(item.preco)} × {item.quantidade} ={" "}
                        <span className="text-lime-400 font-semibold">
                          {formatCurrency(item.preco * item.quantidade)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateQty(item.produto_id, -1)}
                        className="h-7 w-7 rounded-lg bg-background border border-border flex items-center justify-center hover:bg-accent transition-colors"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="text-sm font-bold w-6 text-center text-foreground">
                        {item.quantidade}
                      </span>
                      <button
                        onClick={() => updateQty(item.produto_id, 1)}
                        className="h-7 w-7 rounded-lg bg-background border border-border flex items-center justify-center hover:bg-accent transition-colors"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => removeFromCart(item.produto_id)}
                        className="h-7 w-7 rounded-lg flex items-center justify-center text-destructive hover:bg-destructive/10 transition-colors ml-1"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {/* Payment method */}
          <div className="space-y-2">
            <Label className="text-muted-foreground text-xs font-bold uppercase tracking-wider">
              Forma de pagamento
            </Label>
            <Select value={formaPagamento} onValueChange={setFormaPagamento}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FORMAS_PAGAMENTO.map((f) => (
                  <SelectItem key={f.value} value={f.value}>
                    {f.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Total + Save */}
          <div className="border-t border-border pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground font-medium">Total</span>
              <span className="text-2xl font-bold text-lime-400">{formatCurrency(total)}</span>
            </div>
            <Button
              onClick={handleSalvar}
              disabled={salvando || cart.length === 0}
              className="w-full bg-lime-400 text-black hover:bg-lime-300 font-bold h-12 text-base rounded-xl"
            >
              {salvando ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin mr-2" /> Registrando...
                </>
              ) : (
                <>
                  <Receipt className="h-5 w-5 mr-2" /> Registrar Venda
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
