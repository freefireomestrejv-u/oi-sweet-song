import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ArrowLeft, Minus, Plus, Save } from "lucide-react";

type ComandaItem = {
  id: string;
  comanda_id: string;
  produto_id: string;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  subtotal: number;
  created_at: string;
};

export default function ComandaDetalhe() {
  const { id } = useParams<{ id: string }>();
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);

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
      return data as ComandaItem[];
    },
  });

  const { data: cardapio = [] } = useCardapioAtivo();

  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel(cardapio[0].id);
  }

  // Helper to optimistically set itens cache
  const setOptimisticItens = (updater: (prev: ComandaItem[]) => ComandaItem[]) => {
    queryClient.setQueryData<ComandaItem[]>(["comanda-itens", id], (old) =>
      updater(old ?? [])
    );
  };

  // Helper to optimistically set comanda total
  const setOptimisticTotal = (newTotal: number) => {
    queryClient.setQueryData(["comanda", id], (old: any) =>
      old ? { ...old, valor_total: newTotal } : old
    );
  };

  const calcTotal = (items: ComandaItem[]) =>
    items.reduce((sum, i) => sum + Number(i.preco_unitario) * i.quantidade, 0);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["comanda", id] });
    queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
    queryClient.invalidateQueries({ queryKey: ["comandas"] });
  };

  // Realtime subscription for this comanda's items and status
  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel(`comanda-detalhe-${id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comanda_itens",
          filter: `comanda_id=eq.${id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comandas",
          filter: `id=eq.${id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["comanda", id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, queryClient]);

  // Optimistic add / increment
  const addOrIncrementMutation = useMutation({
    mutationFn: async ({ produto, existingId, newQty }: { produto: { id: string; nome: string; preco_venda: number }; existingId?: string; newQty: number }) => {
      if (existingId) {
        const { error } = await supabase
          .from("comanda_itens")
          .update({ quantidade: newQty })
          .eq("id", existingId);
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
    onMutate: async ({ produto }) => {
      await queryClient.cancelQueries({ queryKey: ["comanda-itens", id] });
      await queryClient.cancelQueries({ queryKey: ["comanda", id] });

      const prevItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? [];
      const prevComanda = queryClient.getQueryData(["comanda", id]);

      const existing = prevItens.find((i) => i.produto_id === produto.id);
      let newItens: ComandaItem[];

      if (existing) {
        newItens = prevItens.map((i) =>
          i.id === existing.id
            ? { ...i, quantidade: i.quantidade + 1, subtotal: Number(i.preco_unitario) * (i.quantidade + 1) }
            : i
        );
      } else {
        const tempItem: ComandaItem = {
          id: `temp-${Date.now()}`,
          comanda_id: id!,
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: produto.preco_venda,
          quantidade: 1,
          subtotal: produto.preco_venda,
          created_at: new Date().toISOString(),
        };
        newItens = [...prevItens, tempItem];
      }

      setOptimisticItens(() => newItens);
      setOptimisticTotal(calcTotal(newItens));

      return { prevItens, prevComanda };
    },
    onError: (_err, _vars, context) => {
      if (context) {
        queryClient.setQueryData(["comanda-itens", id], context.prevItens);
        queryClient.setQueryData(["comanda", id], context.prevComanda);
      }
      toast.error("Erro ao adicionar item");
    },
    onSettled: invalidate,
  });

  // Optimistic quantity update / remove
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
    onMutate: async ({ itemId, qtd }) => {
      await queryClient.cancelQueries({ queryKey: ["comanda-itens", id] });
      await queryClient.cancelQueries({ queryKey: ["comanda", id] });

      const prevItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? [];
      const prevComanda = queryClient.getQueryData(["comanda", id]);

      let newItens: ComandaItem[];
      if (qtd < 1) {
        newItens = prevItens.filter((i) => i.id !== itemId);
      } else {
        newItens = prevItens.map((i) =>
          i.id === itemId
            ? { ...i, quantidade: qtd, subtotal: Number(i.preco_unitario) * qtd }
            : i
        );
      }

      setOptimisticItens(() => newItens);
      setOptimisticTotal(calcTotal(newItens));

      return { prevItens, prevComanda };
    },
    onError: (_err, _vars, context) => {
      if (context) {
        queryClient.setQueryData(["comanda-itens", id], context.prevItens);
        queryClient.setQueryData(["comanda", id], context.prevComanda);
      }
      toast.error("Erro ao atualizar item");
    },
    onSettled: invalidate,
  });

  const fecharMutation = useMutation({
    mutationFn: async (forma: string) => {
      const { error } = await supabase
        .from("comandas")
        .update({ status: "fechada", closed_at: new Date().toISOString(), forma_pagamento: forma })
        .eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => {
      invalidate();
      toast.success("Comanda fechada!");
      navigate("/comandas");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleConfirmarPagamento = () => {
    if (!formaPagamento) {
      toast.error("Selecione a forma de pagamento");
      return;
    }
    setPagamentoOpen(false);
    fecharMutation.mutate(formaPagamento);
  };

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
  const categoriaProdutos = cardapio.find((c) => c.id === categoriaSel)?.produtos ?? [];

  // Optimistic total from local itens
  const optimisticTotal = calcTotal(itens);
  const displayTotal = optimisticTotal || Number(comanda.valor_total);

  // Helper: get item for a product
  const getItem = (produtoId: string) => itens.find((i) => i.produto_id === produtoId);

  // Comanda title
  const comandaTitle = comanda.nome_cliente
    ? `Cliente: ${comanda.nome_cliente}`
    : comanda.numero_mesa
      ? `Mesa ${comanda.numero_mesa}`
      : `Comanda #${comanda.numero}`;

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
          <h1 className="text-xl font-bold text-foreground">{comandaTitle}</h1>
        </div>
        <Badge variant={isAberta ? "default" : "secondary"}>{comanda.status}</Badge>
      </header>

      {/* Total bar */}
      <div className="border-b px-4 py-2 flex items-center justify-between bg-muted/50">
        <span className="text-sm font-medium text-muted-foreground">Total</span>
        <span className="text-xl font-bold text-foreground">
          R$ {displayTotal.toFixed(2)}
        </span>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-4">
        {/* Category tabs + product list - only when open */}
        {isAberta && (
          <div className="space-y-3">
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

            {/* Products as vertical list with inline quantity controls */}
            <div className="space-y-2">
              {categoriaProdutos.map((p) => {
                const item = getItem(p.id);
                const qty = item?.quantidade ?? 0;

                return (
                  <Card key={p.id}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-foreground">{p.nome}</span>
                        <span className="text-xs text-muted-foreground">
                          R$ {Number(p.preco_venda).toFixed(2)}
                        </span>
                      </div>
                      {qty === 0 ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const ei = getItem(p.id);
                            addOrIncrementMutation.mutate({ produto: p, existingId: ei?.id, newQty: (ei?.quantidade ?? 0) + 1 });
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => updateQtdMutation.mutate({ itemId: item!.id, qtd: qty - 1 })}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm font-bold text-foreground">{qty}</span>
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => {
                              const ei = getItem(p.id);
                              addOrIncrementMutation.mutate({ produto: p, existingId: ei?.id, newQty: (ei?.quantidade ?? 0) + 1 });
                            }}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {categoriaProdutos.length === 0 && (
                <p className="text-xs text-muted-foreground">Sem produtos nesta categoria.</p>
              )}
            </div>
          </div>
        )}

        {/* Summary: consolidated items */}
        {itens.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold text-foreground">Resumo da comanda</h2>
            {itens.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm py-1 border-b border-border last:border-0">
                <span className="text-foreground">
                  {item.nome_produto} <span className="text-muted-foreground">×{item.quantidade}</span>
                </span>
                <span className="font-medium text-foreground">
                  R$ {(Number(item.preco_unitario) * item.quantidade).toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Action buttons */}
        {isAberta && itens.length > 0 && (
          <div className="space-y-2">
            <Button
              variant="outline"
              className="w-full"
              onClick={() => navigate("/comandas")}
            >
              <Save className="h-4 w-4 mr-2" /> Salvar Comanda
            </Button>
            <Button
              className="w-full"
              onClick={() => { setFormaPagamento(null); setPagamentoOpen(true); }}
              disabled={displayTotal === 0}
            >
              Fechar Comanda
            </Button>
          </div>
        )}

        {isAberta && itens.length === 0 && (
          <Button
            variant="outline"
            className="w-full"
            onClick={() => navigate("/comandas")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
        )}

        {/* Read-only message */}
        {!isAberta && (
          <p className="text-sm text-muted-foreground text-center">
            Esta comanda está {comanda.status}. Não é possível editar.
          </p>
        )}
      </div>

      {/* Payment modal */}
      <Dialog open={pagamentoOpen} onOpenChange={setPagamentoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Forma de Pagamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="text-center text-lg font-bold text-foreground">
              Total: R$ {displayTotal.toFixed(2)}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: "dinheiro", label: "Dinheiro" },
                { value: "credito", label: "Cartão Crédito" },
                { value: "debito", label: "Cartão Débito" },
                { value: "pix", label: "PIX" },
              ].map((f) => (
                <Button
                  key={f.value}
                  variant={formaPagamento === f.value ? "default" : "outline"}
                  className="h-12"
                  onClick={() => setFormaPagamento(f.value)}
                >
                  {f.label}
                </Button>
              ))}
            </div>
            <Button
              className="w-full"
              onClick={handleConfirmarPagamento}
              disabled={!formaPagamento || fecharMutation.isPending}
            >
              {fecharMutation.isPending ? "Fechando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
