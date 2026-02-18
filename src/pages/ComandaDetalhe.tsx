import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCardapioAtivo } from "@/hooks/useCardapioAtivo";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { ArrowLeft, Lock, Minus, Plus, Save, Clock, CheckCircle, XCircle, Printer } from "lucide-react";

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

const LOCK_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
const LOCK_REFRESH_MS = 2 * 60 * 1000; // 2 minutes

function isLockExpired(em_edicao_em: string | null): boolean {
  if (!em_edicao_em) return true;
  return Date.now() - new Date(em_edicao_em).getTime() > LOCK_TIMEOUT_MS;
}

export default function ComandaDetalhe() {
  const { id } = useParams<{ id: string }>();
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);
  const [lockOwnerName, setLockOwnerName] = useState<string | null>(null);
  const [hasLock, setHasLock] = useState(false);
  const lockRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: caixaAtivo } = useCaixaAtivo();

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

  // Fila de impressão dos itens desta comanda
  const { data: filaStatus = [] } = useQuery({
    queryKey: ["fila-status", id],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("fila_impressao")
        .select("item_id, status")
        .eq("comanda_id", id!);
      return (data ?? []) as { item_id: string; status: string }[];
    },
  });

  const { data: cardapio = [] } = useCardapioAtivo();

  // Helper: get print status for an item
  const getItemPrintStatus = (itemId: string): string | null => {
    const entry = filaStatus.find((f) => f.item_id === itemId);
    return entry?.status ?? null;
  };

  // Helper: enqueue item in fila_impressao (idempotent for first time)
  const enqueueImpressao = useCallback(async (itemId: string, produto: { setor?: string }) => {
    if (!id || !usuario) return;
    // Check if already queued
    const { data: existing } = await (supabase as any)
      .from("fila_impressao")
      .select("id")
      .eq("item_id", itemId)
      .single();
    if (existing) return; // already queued, skip
    await (supabase as any).from("fila_impressao").insert({
      comanda_id: id,
      item_id: itemId,
      estabelecimento_id: usuario.estabelecimento_id,
      setor: (produto as any).setor ?? "cozinha",
      status: "pendente",
    });
    queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
  }, [id, usuario, queryClient]);

  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel(cardapio[0].id);
  }

  // --- Lock management ---
  const acquireLock = useCallback(async () => {
    if (!id || !usuario) return;

    // Fetch current lock state
    const { data: current } = await supabase
      .from("comandas")
      .select("em_edicao_por, em_edicao_em, status")
      .eq("id", id)
      .single();

    if (!current || current.status !== "aberta") {
      setHasLock(false);
      return;
    }

    const lockedByMe = current.em_edicao_por === usuario.id;
    const lockFree = !current.em_edicao_por || isLockExpired(current.em_edicao_em);

    if (lockedByMe || lockFree) {
      // Acquire / refresh lock
      const { error } = await supabase
        .from("comandas")
        .update({ em_edicao_por: usuario.id, em_edicao_em: new Date().toISOString() })
        .eq("id", id);
      if (!error) {
        setHasLock(true);
        setLockOwnerName(null);
      }
    } else {
      // Locked by someone else
      setHasLock(false);
      const { data: lockUser } = await supabase
        .from("usuarios")
        .select("nome")
        .eq("id", current.em_edicao_por!)
        .single();
      setLockOwnerName(lockUser?.nome ?? "outro usuário");
    }
  }, [id, usuario]);

  const releaseLock = useCallback(async () => {
    if (!id || !usuario) return;
    await supabase
      .from("comandas")
      .update({ em_edicao_por: null, em_edicao_em: null })
      .eq("id", id)
      .eq("em_edicao_por", usuario.id); // only release own lock
  }, [id, usuario]);

  // Acquire lock on mount, release on unmount
  useEffect(() => {
    if (!id || !usuario || loading) return;

    acquireLock();

    // Refresh lock periodically
    lockRefreshRef.current = setInterval(() => {
      if (hasLock) {
        supabase
          .from("comandas")
          .update({ em_edicao_em: new Date().toISOString() })
          .eq("id", id)
          .eq("em_edicao_por", usuario.id);
      }
    }, LOCK_REFRESH_MS);

    return () => {
      if (lockRefreshRef.current) clearInterval(lockRefreshRef.current);
      releaseLock();
    };
  }, [id, usuario?.id, loading]);

  // Re-evaluate lock when comanda changes (realtime)
  useEffect(() => {
    if (!comanda || !usuario) return;
    
    if (comanda.status !== "aberta") {
      setHasLock(false);
      return;
    }

    const lockedByMe = (comanda as any).em_edicao_por === usuario.id;
    const lockFree = !(comanda as any).em_edicao_por || isLockExpired((comanda as any).em_edicao_em);

    if (lockedByMe) {
      setHasLock(true);
      setLockOwnerName(null);
    } else if (!lockFree) {
      setHasLock(false);
      // Fetch name if not already set
      if (!lockOwnerName) {
        supabase
          .from("usuarios")
          .select("nome")
          .eq("id", (comanda as any).em_edicao_por)
          .single()
          .then(({ data }) => setLockOwnerName(data?.nome ?? "outro usuário"));
      }
    }
  }, [comanda, usuario]);

  // --- Helpers ---
  const setOptimisticItens = (updater: (prev: ComandaItem[]) => ComandaItem[]) => {
    queryClient.setQueryData<ComandaItem[]>(["comanda-itens", id], (old) =>
      updater(old ?? [])
    );
  };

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
    queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
  };

  // Realtime subscription
  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel(`comanda-detalhe-${id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "comanda_itens", filter: `comanda_id=eq.${id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas", filter: `id=eq.${id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["comanda", id] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "fila_impressao" }, () => {
        queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, queryClient]);

  // --- Mutations ---
  const addOrIncrementMutation = useMutation({
    mutationFn: async ({ produto, existingId, newQty, isNew }: { produto: { id: string; nome: string; preco_venda: number; setor?: string }; existingId?: string; newQty: number; isNew: boolean }) => {
      if (existingId) {
        const { error } = await supabase.from("comanda_itens").update({ quantidade: newQty }).eq("id", existingId);
        if (error) throw error;
        // On quantity increase, enqueue reprint for existing item
        if (isNew === false) {
          await (supabase as any)
            .from("fila_impressao")
            .update({ status: "pendente" })
            .eq("item_id", existingId);
          queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
        }
      } else {
        const { data: novoItem, error } = await supabase.from("comanda_itens").insert({
          comanda_id: id!, produto_id: produto.id, nome_produto: produto.nome,
          preco_unitario: produto.preco_venda, quantidade: 1, subtotal: produto.preco_venda,
        }).select().single();
        if (error) throw error;
        // Enqueue new item in fila_impressao
        if (novoItem) {
          await enqueueImpressao(novoItem.id, produto);
        }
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
        newItens = prevItens.map((i) => i.id === existing.id ? { ...i, quantidade: i.quantidade + 1, subtotal: Number(i.preco_unitario) * (i.quantidade + 1) } : i);
      } else {
        newItens = [...prevItens, { id: `temp-${Date.now()}`, comanda_id: id!, produto_id: produto.id, nome_produto: produto.nome, preco_unitario: produto.preco_venda, quantidade: 1, subtotal: produto.preco_venda, created_at: new Date().toISOString() }];
      }
      setOptimisticItens(() => newItens);
      setOptimisticTotal(calcTotal(newItens));
      return { prevItens, prevComanda };
    },
    onError: (_err, _vars, context) => {
      if (context) { queryClient.setQueryData(["comanda-itens", id], context.prevItens); queryClient.setQueryData(["comanda", id], context.prevComanda); }
      toast.error("Erro ao adicionar item");
    },
    onSettled: invalidate,
  });

  const updateQtdMutation = useMutation({
    mutationFn: async ({ itemId, qtd }: { itemId: string; qtd: number }) => {
      if (qtd < 1) {
        const { error } = await supabase.from("comanda_itens").delete().eq("id", itemId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("comanda_itens").update({ quantidade: qtd }).eq("id", itemId);
        if (error) throw error;
      }
    },
    onMutate: async ({ itemId, qtd }) => {
      await queryClient.cancelQueries({ queryKey: ["comanda-itens", id] });
      await queryClient.cancelQueries({ queryKey: ["comanda", id] });
      const prevItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? [];
      const prevComanda = queryClient.getQueryData(["comanda", id]);
      const newItens = qtd < 1 ? prevItens.filter((i) => i.id !== itemId) : prevItens.map((i) => i.id === itemId ? { ...i, quantidade: qtd, subtotal: Number(i.preco_unitario) * qtd } : i);
      setOptimisticItens(() => newItens);
      setOptimisticTotal(calcTotal(newItens));
      return { prevItens, prevComanda };
    },
    onError: (_err, _vars, context) => {
      if (context) { queryClient.setQueryData(["comanda-itens", id], context.prevItens); queryClient.setQueryData(["comanda", id], context.prevComanda); }
      toast.error("Erro ao atualizar item");
    },
    onSettled: invalidate,
  });

  const fecharMutation = useMutation({
    mutationFn: async (forma: string) => {
      const { error } = await supabase
        .from("comandas")
        .update({
          status: "fechada",
          closed_at: new Date().toISOString(),
          forma_pagamento: forma,
          em_edicao_por: null,
          em_edicao_em: null,
          caixa_id: caixaAtivo?.id ?? null,
        } as any)
        .eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Comanda fechada!"); navigate("/comandas"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleConfirmarPagamento = () => {
    if (!formaPagamento) { toast.error("Selecione a forma de pagamento"); return; }
    if (!caixaAtivo) {
      toast.error("É necessário abrir o caixa antes de fechar comandas.");
      setPagamentoOpen(false);
      return;
    }
    setPagamentoOpen(false);
    fecharMutation.mutate(formaPagamento);
  };

  const handleSalvarVoltar = async () => {
    await releaseLock();
    navigate("/comandas");
  };

  // --- Render ---
  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Carregando...</p></div>;
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (loadingComanda || loadingItens) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-muted-foreground">Carregando comanda...</p></div>;
  }
  if (!comanda) {
    return <div className="min-h-screen flex items-center justify-center bg-background"><p className="text-destructive">Comanda não encontrada.</p></div>;
  }

  const isAberta = comanda.status === "aberta";
  const canEdit = isAberta && hasLock;
  const isLockedByOther = isAberta && !hasLock && lockOwnerName;
  const categoriaProdutos = cardapio.find((c) => c.id === categoriaSel)?.produtos ?? [];
  const optimisticTotal = calcTotal(itens);
  const displayTotal = optimisticTotal || Number(comanda.valor_total);
  const getItem = (produtoId: string) => itens.find((i) => i.produto_id === produtoId);

  const comandaTitle = comanda.nome_cliente
    ? `Cliente: ${comanda.nome_cliente}`
    : comanda.numero_mesa
      ? `Mesa ${comanda.numero_mesa}`
      : `Comanda #${comanda.numero}`;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/comandas">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-xl font-bold text-foreground">{comandaTitle}</h1>
        </div>
        <Badge variant={isAberta ? "default" : "secondary"}>{comanda.status}</Badge>
      </header>

      {/* Lock warning banner */}
      {isLockedByOther && (
        <div className="bg-destructive/10 border-b border-destructive/20 px-4 py-2 flex items-center gap-2">
          <Lock className="h-4 w-4 text-destructive" />
          <span className="text-sm text-destructive font-medium">
            Comanda em edição por {lockOwnerName}
          </span>
        </div>
      )}

      <div className="border-b px-4 py-2 flex items-center justify-between bg-muted/50">
        <span className="text-sm font-medium text-muted-foreground">Total</span>
        <span className="text-xl font-bold text-foreground">R$ {displayTotal.toFixed(2)}</span>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-4">
        {canEdit && (
          <div className="space-y-3">
            <ScrollArea className="w-full whitespace-nowrap">
              <div className="flex gap-2 pb-2">
                {cardapio.map((cat) => (
                  <Button key={cat.id} variant={categoriaSel === cat.id ? "default" : "outline"} size="sm" onClick={() => setCategoriaSel(cat.id)} className="shrink-0">
                    {cat.nome}
                  </Button>
                ))}
              </div>
              <ScrollBar orientation="horizontal" />
            </ScrollArea>

            <div className="space-y-2">
              {categoriaProdutos.map((p) => {
                const item = getItem(p.id);
                const qty = item?.quantidade ?? 0;
                return (
                  <Card key={p.id}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-medium text-foreground">{p.nome}</span>
                        <span className="text-xs text-muted-foreground">R$ {Number(p.preco_venda).toFixed(2)}</span>
                      </div>
                      {qty === 0 ? (
                        <Button size="sm" variant="outline" onClick={() => { const ei = getItem(p.id); addOrIncrementMutation.mutate({ produto: p, existingId: ei?.id, newQty: (ei?.quantidade ?? 0) + 1, isNew: !ei }); }}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateQtdMutation.mutate({ itemId: item!.id, qtd: qty - 1 })}>
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm font-bold text-foreground">{qty}</span>
                          <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => { const ei = getItem(p.id); addOrIncrementMutation.mutate({ produto: p, existingId: ei?.id, newQty: (ei?.quantidade ?? 0) + 1, isNew: false }); }}>
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              {categoriaProdutos.length === 0 && <p className="text-xs text-muted-foreground">Sem produtos nesta categoria.</p>}
            </div>
          </div>
        )}

        {itens.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Resumo da comanda</h2>
              {/* Badge: todos impressos */}
              {itens.length > 0 && itens.every((item) => {
                const s = getItemPrintStatus(item.id);
                return s === "impresso";
              }) && (
                <Badge variant="outline" className="gap-1 text-xs border-green-500 text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400">
                  <CheckCircle className="h-3 w-3" /> Enviado à Cozinha
                </Badge>
              )}
            </div>
            {itens.map((item) => {
              const printStatus = getItemPrintStatus(item.id);
              const printIcon = printStatus === "impresso"
                ? <CheckCircle className="h-3.5 w-3.5 text-green-600 shrink-0" />
                : printStatus === "erro"
                  ? <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                  : printStatus === "pendente"
                    ? <Clock className="h-3.5 w-3.5 text-yellow-600 shrink-0" />
                    : null;

              const handleReimprimir = async () => {
                await (supabase as any)
                  .from("fila_impressao")
                  .update({ status: "pendente" })
                  .eq("item_id", item.id);
                queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
                toast.info("Item enviado para reimpressão");
              };

              return (
                <div key={item.id} className="flex items-center justify-between text-sm py-1 border-b border-border last:border-0 gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {printIcon && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="cursor-default">{printIcon}</span>
                        </TooltipTrigger>
                        <TooltipContent>
                          {printStatus === "impresso" ? "Impresso" : printStatus === "erro" ? "Erro na impressão" : "Aguardando impressão"}
                        </TooltipContent>
                      </Tooltip>
                    )}
                    <span className="text-foreground truncate">
                      {item.nome_produto} <span className="text-muted-foreground">×{item.quantidade}</span>
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="font-medium text-foreground">R$ {(Number(item.preco_unitario) * item.quantidade).toFixed(2)}</span>
                    {canEdit && printStatus === "erro" && (
                      <Button size="icon" variant="ghost" className="h-6 w-6" title="Reimprimir" onClick={handleReimprimir}>
                        <Printer className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {canEdit && itens.length > 0 && (
          <div className="space-y-2">
            <Button variant="outline" className="w-full" onClick={handleSalvarVoltar}>
              <Save className="h-4 w-4 mr-2" /> Salvar Comanda
            </Button>
            {!caixaAtivo && (
              <p className="text-xs text-destructive text-center">Caixa fechado. Abra o caixa para fechar comandas.</p>
            )}
            <Button className="w-full" onClick={() => { setFormaPagamento(null); setPagamentoOpen(true); }} disabled={displayTotal === 0 || !caixaAtivo}>
              Fechar Comanda
            </Button>
          </div>
        )}

        {canEdit && itens.length === 0 && (
          <Button variant="outline" className="w-full" onClick={handleSalvarVoltar}>
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
          </Button>
        )}

        {isLockedByOther && (
          <div className="text-center space-y-2">
            <p className="text-sm text-muted-foreground">Você pode visualizar mas não editar esta comanda.</p>
            <Button variant="outline" onClick={() => navigate("/comandas")}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
            </Button>
          </div>
        )}

        {!isAberta && (
          <p className="text-sm text-muted-foreground text-center">Esta comanda está {comanda.status}. Não é possível editar.</p>
        )}
      </div>

      <Dialog open={pagamentoOpen} onOpenChange={setPagamentoOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Forma de Pagamento</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="text-center text-lg font-bold text-foreground">Total: R$ {displayTotal.toFixed(2)}</div>
            <div className="grid grid-cols-2 gap-2">
              {[{ value: "dinheiro", label: "Dinheiro" }, { value: "credito", label: "Cartão Crédito" }, { value: "debito", label: "Cartão Débito" }, { value: "pix", label: "PIX" }].map((f) => (
                <Button key={f.value} variant={formaPagamento === f.value ? "default" : "outline"} className="h-12" onClick={() => setFormaPagamento(f.value)}>
                  {f.label}
                </Button>
              ))}
            </div>
            <Button className="w-full" onClick={handleConfirmarPagamento} disabled={!formaPagamento || fecharMutation.isPending}>
              {fecharMutation.isPending ? "Fechando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
