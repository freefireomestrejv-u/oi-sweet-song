import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import { ArrowLeft, Minus, Plus, Trash2 } from "lucide-react";

export default function ComandaDetalhe() {
  const { id } = useParams<{ id: string }>();
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);

  const { data: comanda, isLoading: loadingComanda } = useQuery({
    queryKey: ["comanda", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("id", id!)
        .single();
      if (error) throw error;
      return data;
    },
  });

  const { data: itens = [], isLoading: loadingItens } = useQuery({
    queryKey: ["comanda-itens", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comanda_itens")
        .select("*")
        .eq("comanda_id", id!)
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });

  const { data: cardapio = [] } = useCardapioAtivo();

  // Set default category
  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel(cardapio[0].id);
  }

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["comanda", id] });
    queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
    queryClient.invalidateQueries({ queryKey: ["comandas"] });
  };

  const addItemMutation = useMutation({
    mutationFn: async (produto: { id: string; nome: string; preco_venda: number }) => {
      // Check if product already in comanda
      const existing = itens.find((i) => i.produto_id === produto.id);
      if (existing) {
        const { error } = await supabase
          .from("comanda_itens")
          .update({ quantidade: existing.quantidade + 1 })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("comanda_itens").insert({
          comanda_id: id!,
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: produto.preco_venda,
          quantidade: 1,
          subtotal: produto.preco_venda,
        });
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const updateQtdMutation = useMutation({
    mutationFn: async ({ itemId, qtd }: { itemId: string; qtd: number }) => {
      if (qtd < 1) {
        const { error } = await supabase.from("comanda_itens").delete().eq("id", itemId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("comanda_itens")
          .update({ quantidade: qtd })
          .eq("id", itemId);
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const removeItemMutation = useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase.from("comanda_itens").delete().eq("id", itemId);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const fecharMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("comandas")
        .update({ status: "fechada", closed_at: new Date().toISOString() })
        .eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Comanda fechada!");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  if (loadingComanda || loadingItens) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando comanda...</p>
      </div>
    );
  }

  if (!comanda) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-destructive">Comanda não encontrada.</p>
      </div>
    );
  }

  const isAberta = comanda.status === "aberta";
  const isAdmin = usuario.tipo === "admin";
  const categoriaProdutos = cardapio.find((c) => c.id === categoriaSel)?.produtos ?? [];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/comandas">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">Comanda #{comanda.numero}</h1>
        </div>
        <Badge variant={isAberta ? "default" : "secondary"}>{comanda.status}</Badge>
      </header>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-4">
        {/* Product selector - only when open */}
        {isAberta && (
          <div className="space-y-3">
            {/* Category tabs */}
            <ScrollArea className="w-full whitespace-nowrap">
              <div className="flex gap-2 pb-2">
                {cardapio.map((cat) => (
                  <Button
                    key={cat.id}
                    variant={categoriaSel === cat.id ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCategoriaSel(cat.id)}
                    className="shrink-0"
                  >
                    {cat.nome}
                  </Button>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            {/* Products grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {categoriaProdutos.map((p) => (
                <Button
                  key={p.id}
                  variant="outline"
                  className="h-auto py-2 flex flex-col items-start text-left"
                  onClick={() => addItemMutation.mutate(p)}
                  disabled={addItemMutation.isPending}
                >
                  <span className="text-sm font-medium text-foreground">{p.nome}</span>
                  <span className="text-xs text-muted-foreground">
                    R$ {Number(p.preco_venda).toFixed(2)}
                  </span>
                </Button>
              ))}
              {categoriaProdutos.length === 0 && (
                <p className="text-xs text-muted-foreground col-span-full">Sem produtos nesta categoria.</p>
              )}
            </div>
          </div>
        )}

        {/* Items list */}
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-foreground">Itens da comanda</h2>
          {itens.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum item adicionado.</p>
          )}
          {itens.map((item) => (
            <Card key={item.id}>
              <CardContent className="py-3 px-4">
                <div className="flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{item.nome_produto}</span>
                    <span className="text-xs text-muted-foreground">
                      R$ {Number(item.preco_unitario).toFixed(2)} × {item.quantidade} = R$ {Number(item.subtotal).toFixed(2)}
                    </span>
                  </div>
                  {isAberta && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateQtdMutation.mutate({ itemId: item.id, qtd: item.quantidade - 1 })}
                        disabled={updateQtdMutation.isPending}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center text-sm font-medium text-foreground">{item.quantidade}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => updateQtdMutation.mutate({ itemId: item.id, qtd: item.quantidade + 1 })}
                        disabled={updateQtdMutation.isPending}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                      {(isAdmin || usuario.tipo === "admin") && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => removeItemMutation.mutate(item.id)}
                          disabled={removeItemMutation.isPending}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Total */}
        <div className="border-t pt-3 flex items-center justify-between">
          <span className="text-lg font-bold text-foreground">Total</span>
          <span className="text-lg font-bold text-foreground">
            R$ {Number(comanda.valor_total).toFixed(2)}
          </span>
        </div>

        {/* Close button */}
        {isAberta && itens.length > 0 && (
          <Button
            className="w-full"
            onClick={() => fecharMutation.mutate()}
            disabled={fecharMutation.isPending}
          >
            {fecharMutation.isPending ? "Fechando..." : "Fechar Comanda"}
          </Button>
        )}
      </div>
    </div>
  );
}
