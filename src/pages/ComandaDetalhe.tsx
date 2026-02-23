import { useState, useEffect, useCallback, useRef } from "react";
import PremiumLoader from "@/components/PremiumLoader";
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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import {
  ArrowLeft, Lock, Minus, Plus, Save, Clock, CheckCircle, XCircle,
  Printer, Pencil, ShoppingBag, UtensilsCrossed, Scissors,
} from "lucide-react";
import { DividirFechamentoModal } from "@/components/comandas/DividirFechamentoModal";
import { formatBRL } from "@/utils/format";

// ─── Types ──────────────────────────────────────────────────────────────────
type ComandaItem = {
  id: string;
  comanda_id: string;
  produto_id: string;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  subtotal: number;
  modo: "aqui" | "viagem";
  observacao_item: string | null;
  created_at: string;
};

type Adicional = {
  id: string;
  nome: string;
  tipo: "boolean" | "selecao_unica" | "multipla";
  opcoes: string[] | null;
  ativo: boolean;
  ordem: number;
};

// ─── Constants ──────────────────────────────────────────────────────────────
const LOCK_TIMEOUT_MS = 5 * 60 * 1000;
const LOCK_REFRESH_MS = 2 * 60 * 1000;

function isLockExpired(em_edicao_em: string | null): boolean {
  if (!em_edicao_em) return true;
  return Date.now() - new Date(em_edicao_em).getTime() > LOCK_TIMEOUT_MS;
}

// ─── Helper: criar pedido na Central do Balcão ───────────────────────────────
async function criarPedidoBalcao(
  comandaId: string,
  estabelecimentoId: string,
  criadoPorId: string,
  itens: Array<{ id: string; nome_produto: string; quantidade: number; modo: string; observacao_item: string | null }>
) {
  if (!itens.length) return;
  const { data: pedido, error } = await (supabase as any)
    .from("pedidos_balcao")
    .insert({
      comanda_id: comandaId,
      estabelecimento_id: estabelecimentoId,
      criado_por: criadoPorId,
      status: "novo",
    })
    .select()
    .single();

  if (error || !pedido) return;

  await (supabase as any).from("pedidos_balcao_itens").insert(
    itens.map((item) => ({
      pedido_balcao_id: pedido.id,
      item_id: item.id,
      nome_produto: item.nome_produto,
      quantidade: item.quantidade,
      modo: item.modo,
      observacao_item: item.observacao_item,
    }))
  );
}

// ─── Component ───────────────────────────────────────────────────────────────
export default function ComandaDetalhe() {
  const { id } = useParams<{ id: string }>();
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // UI state — começa em modo edição para abrir direto no cardápio
  const [modoEdicao, setModoEdicao] = useState(true);
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);
  const [modoItem, setModoItem] = useState<"aqui" | "viagem">("aqui");
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [dividirOpen, setDividirOpen] = useState(false);
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);
  const [lockOwnerName, setLockOwnerName] = useState<string | null>(null);
  const [hasLock, setHasLock] = useState(false);

  // Identificação "depois" state
  const [identificacaoOpen, setIdentificacaoOpen] = useState(false);
  const [identificacaoValue, setIdentificacaoValue] = useState("");
  const [identificacaoCallback, setIdentificacaoCallback] = useState<(() => void) | null>(null);

  // Adicionais & observações (local state synced from DB)
  const [adicionaisValues, setAdicionaisValues] = useState<Record<string, unknown>>({});
  const [observacoes, setObservacoes] = useState<string>("");
  const observacoesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: caixaAtivo } = useCaixaAtivo();

  // Fetch estabelecimento config for momento_identificacao
  const { data: estabelecimentoConfig } = useQuery({
    queryKey: ["estabelecimento", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("estabelecimentos")
        .select("estilo_comanda, momento_identificacao")
        .eq("id", usuario!.estabelecimento_id)
        .single();
      if (error) throw error;
      return data as { estilo_comanda: string; momento_identificacao: string };
    },
  });

  // ─── Queries ───────────────────────────────────────────────────────────────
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

  // Sync adicionais & observações from comanda
  useEffect(() => {
    if (!comanda) return;
    const cmd = comanda as any;
    if (cmd.adicionais) setAdicionaisValues(cmd.adicionais);
    if (cmd.observacoes !== undefined && cmd.observacoes !== null) setObservacoes(cmd.observacoes);
  }, [comanda?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const { data: pagamentosComanda = [] } = useQuery({
    queryKey: ["pagamentos-comanda", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("pagamentos")
        .select("id, valor, metodo, criado_em")
        .eq("comanda_id", id!)
        .order("criado_em", { ascending: true });
      if (error) throw error;
      return data as { id: string; valor: number; metodo: string; criado_em: string }[];
    },
  });

  const { data: adicionaisConfig = [] } = useQuery({
    queryKey: ["adicionais-config", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Adicional[];
    },
  });

  const { data: cardapio = [] } = useCardapioAtivo();

  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel(cardapio[0].id);
  }

  // ─── Lock management ───────────────────────────────────────────────────────
  const acquireLock = useCallback(async () => {
    if (!id || !usuario) return;
    const { data: current } = await supabase
      .from("comandas")
      .select("em_edicao_por, em_edicao_em, status")
      .eq("id", id)
      .single();
    if (!current || current.status !== "aberta") { setHasLock(false); return; }
    const lockedByMe = current.em_edicao_por === usuario.id;
    const lockFree = !current.em_edicao_por || isLockExpired(current.em_edicao_em);
    if (lockedByMe || lockFree) {
      const { error } = await supabase
        .from("comandas")
        .update({ em_edicao_por: usuario.id, em_edicao_em: new Date().toISOString() })
        .eq("id", id);
      if (!error) { setHasLock(true); setLockOwnerName(null); }
    } else {
      setHasLock(false);
      const { data: lockUser } = await supabase
        .from("usuarios").select("nome").eq("id", current.em_edicao_por!).single();
      setLockOwnerName(lockUser?.nome ?? "outro usuário");
    }
  }, [id, usuario]);

  const releaseLock = useCallback(async () => {
    if (!id || !usuario) return;
    await supabase.from("comandas")
      .update({ em_edicao_por: null, em_edicao_em: null })
      .eq("id", id).eq("em_edicao_por", usuario.id);
  }, [id, usuario]);

  useEffect(() => {
    if (!id || !usuario || loading) return;
    acquireLock();
    lockRefreshRef.current = setInterval(() => {
      if (hasLock) {
        supabase.from("comandas")
          .update({ em_edicao_em: new Date().toISOString() })
          .eq("id", id).eq("em_edicao_por", usuario.id);
      }
    }, LOCK_REFRESH_MS);
    return () => {
      if (lockRefreshRef.current) clearInterval(lockRefreshRef.current);
      releaseLock();
    };
  }, [id, usuario?.id, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!comanda || !usuario) return;
    if (comanda.status !== "aberta") { setHasLock(false); return; }
    const lockedByMe = (comanda as any).em_edicao_por === usuario.id;
    const lockFree = !(comanda as any).em_edicao_por || isLockExpired((comanda as any).em_edicao_em);
    if (lockedByMe) { setHasLock(true); setLockOwnerName(null); }
    else if (!lockFree) {
      setHasLock(false);
      if (!lockOwnerName) {
        supabase.from("usuarios").select("nome").eq("id", (comanda as any).em_edicao_por).single()
          .then(({ data }) => setLockOwnerName(data?.nome ?? "outro usuário"));
      }
    }
  }, [comanda, usuario]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─── Realtime ──────────────────────────────────────────────────────────────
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

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const calcTotal = (items: ComandaItem[]) =>
    items.reduce((sum, i) => sum + Number(i.preco_unitario) * i.quantidade, 0);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["comanda", id] });
    queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
    queryClient.invalidateQueries({ queryKey: ["comandas"] });
    queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
    queryClient.invalidateQueries({ queryKey: ["pagamentos-comanda", id] });
  };

  const getItemPrintStatus = (itemId: string) => {
    const entry = filaStatus.find((f) => f.item_id === itemId);
    return entry?.status ?? null;
  };

  const getItem = (produtoId: string, modo: "aqui" | "viagem") =>
    itens.find((i) => i.produto_id === produtoId && i.modo === modo);

  // ─── Mutations ─────────────────────────────────────────────────────────────
  // Adicionar/incrementar item com optimistic update para resposta imediata
  const addOrIncrementMutation = useMutation({
    mutationFn: async ({ produto, modo }: {
      produto: { id: string; nome: string; preco_venda: number; setor?: string };
      modo: "aqui" | "viagem";
    }) => {
      const existing = getItem(produto.id, modo);
      if (existing) {
        const newQty = existing.quantidade + 1;
        const { error } = await supabase.from("comanda_itens").update({ quantidade: newQty }).eq("id", existing.id);
        if (error) throw error;
      } else {
        const { data: novoItem, error } = await supabase.from("comanda_itens").insert({
          comanda_id: id!,
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: produto.preco_venda,
          quantidade: 1,
          subtotal: produto.preco_venda,
          modo,
        }).select().single();
        if (error) throw error;
        // Atualiza o cache com o item real retornado do banco
        if (novoItem) {
          queryClient.setQueryData(["comanda-itens", id], (old: ComandaItem[] = []) => {
            // Remove o optimistic e adiciona o real
            return [...old.filter((i) => i.produto_id !== produto.id || i.modo !== modo), novoItem as ComandaItem];
          });
        }
      }
    },
    onMutate: async ({ produto, modo }) => {
      // Cancela refetch pendente
      await queryClient.cancelQueries({ queryKey: ["comanda-itens", id] });
      const previousItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]);

      // Optimistic update imediato
      queryClient.setQueryData(["comanda-itens", id], (old: ComandaItem[] = []) => {
        const existing = old.find((i) => i.produto_id === produto.id && i.modo === modo);
        if (existing) {
          return old.map((i) =>
            i.produto_id === produto.id && i.modo === modo
              ? { ...i, quantidade: i.quantidade + 1, subtotal: i.preco_unitario * (i.quantidade + 1) }
              : i
          );
        }
        // Novo item temporário
        return [
          ...old,
          {
            id: `temp-${produto.id}-${modo}`,
            comanda_id: id!,
            produto_id: produto.id,
            nome_produto: produto.nome,
            preco_unitario: produto.preco_venda,
            quantidade: 1,
            subtotal: produto.preco_venda,
            modo,
            observacao_item: null,
            created_at: new Date().toISOString(),
          } as ComandaItem,
        ];
      });

      return { previousItens };
    },
    onError: (_err, _vars, context) => {
      // Reverte em caso de erro
      if (context?.previousItens) {
        queryClient.setQueryData(["comanda-itens", id], context.previousItens);
      }
      toast.error("Erro ao adicionar item");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
      queryClient.invalidateQueries({ queryKey: ["comanda", id] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
    },
  });

  const updateQtdMutation = useMutation({
    mutationFn: async ({ itemId, qtd }: { itemId: string; qtd: number; setor?: string }) => {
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
      const previousItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]);
      queryClient.setQueryData(["comanda-itens", id], (old: ComandaItem[] = []) => {
        if (qtd < 1) return old.filter((i) => i.id !== itemId);
        return old.map((i) =>
          i.id === itemId ? { ...i, quantidade: qtd, subtotal: i.preco_unitario * qtd } : i
        );
      });
      return { previousItens };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousItens) {
        queryClient.setQueryData(["comanda-itens", id], context.previousItens);
      }
      toast.error("Erro ao atualizar item");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
      queryClient.invalidateQueries({ queryKey: ["comanda", id] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
    },
  });

  // Salvar adicionais no banco
  const salvarAdicionais = useCallback(async (vals: Record<string, unknown>) => {
    if (!id || !usuario) return;
    await supabase.from("comandas").update({ adicionais: vals } as any).eq("id", id!);
  }, [id, usuario]);

  const handleAdicionalChange = (adicional: Adicional, value: unknown) => {
    const newVals = { ...adicionaisValues, [adicional.nome]: value };
    setAdicionaisValues(newVals);
    salvarAdicionais(newVals);
  };

  // Salvar observações com debounce
  const handleObservacoesChange = (val: string) => {
    setObservacoes(val);
    if (observacoesDebounceRef.current) clearTimeout(observacoesDebounceRef.current);
    observacoesDebounceRef.current = setTimeout(async () => {
      if (!id || !usuario) return;
      await supabase.from("comandas").update({ observacoes: val } as any).eq("id", id!);
    }, 800);
  };

  // Salvar observações pendentes antes de fechar
  const flushObservacoes = async () => {
    if (observacoesDebounceRef.current) {
      clearTimeout(observacoesDebounceRef.current);
      if (id) {
        await supabase.from("comandas").update({ observacoes } as any).eq("id", id!);
      }
    }
  };

  // Enviar pedido ao balcão com todos os itens atuais da comanda
  const enviarParaBalcao = useCallback(async () => {
    if (!id || !usuario || !itens.length) return;
    await criarPedidoBalcao(
      id,
      usuario.estabelecimento_id,
      usuario.id,
      itens.map((item) => ({
        id: item.id,
        nome_produto: item.nome_produto,
        quantidade: item.quantidade,
        modo: item.modo,
        observacao_item: item.observacao_item,
      }))
    );
  }, [id, usuario, itens]);

  const fecharMutation = useMutation({
    mutationFn: async (forma: string) => {
      await flushObservacoes();
      // Enviar para balcão ao fechar
      await enviarParaBalcao();

      // Registrar pagamento via RPC para que o valor seja gravado na tabela pagamentos
      const valorRestante = Math.max(0, Number(comanda!.valor_total) - Number((comanda as any).valor_pago ?? 0));
      if (valorRestante > 0) {
        const { error: pagError } = await (supabase as any).rpc("registrar_pagamento_comanda", {
          p_comanda_id: id!,
          p_valor: valorRestante,
          p_metodo: forma,
          p_registrado_por: usuario!.id,
          p_estabelecimento_id: usuario!.estabelecimento_id,
          p_itens: null,
        });
        if (pagError) throw pagError;
      }

      // Atualizar campos complementares (caixa_id, forma_pagamento, lock)
      const { error } = await supabase.from("comandas").update({
        caixa_id: caixaAtivo?.id ?? null,
        forma_pagamento: forma,
        em_edicao_por: null,
        em_edicao_em: null,
      } as any).eq("id", id!);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Comanda fechada!"); navigate("/comandas"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleConfirmarPagamento = () => {
    if (!formaPagamento) { toast.error("Selecione a forma de pagamento"); return; }
    if (!caixaAtivo) { toast.error("Abra o caixa antes de fechar comandas."); setPagamentoOpen(false); return; }
    setPagamentoOpen(false);
    fecharMutation.mutate(formaPagamento);
  };

  // Check if identification is needed (momento "depois")
  const needsIdentification = () => {
    if (!estabelecimentoConfig) return false;
    if (estabelecimentoConfig.momento_identificacao !== "depois") return false;
    if (estabelecimentoConfig.estilo_comanda === "numero_sequencial") return false;
    if (!comanda) return false;
    // Already identified
    if (comanda.nome_cliente || comanda.numero_mesa) return false;
    return true;
  };

  const doSalvarVoltar = async () => {
    await flushObservacoes();
    await enviarParaBalcao();
    await releaseLock();
    navigate("/comandas");
  };

  // Salvar e voltar: envia para balcão antes de sair
  const handleSalvarVoltar = async () => {
    if (needsIdentification()) {
      setIdentificacaoValue("");
      setIdentificacaoCallback(() => doSalvarVoltar);
      setIdentificacaoOpen(true);
      return;
    }
    await doSalvarVoltar();
  };

  // ─── Render guards ─────────────────────────────────────────────────────────
  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><PremiumLoader /></div>;
  if (!usuario) return <Navigate to="/login" replace />;
  if (loadingComanda || loadingItens) return <div className="min-h-screen flex items-center justify-center bg-background"><PremiumLoader text="Carregando" /></div>;
  if (!comanda) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
      <XCircle className="h-12 w-12 text-destructive opacity-50" />
      <p className="text-destructive font-medium">Comanda não encontrada.</p>
      <Button variant="outline" onClick={() => navigate("/comandas")} className="gap-2">
        <ArrowLeft className="h-4 w-4" /> Voltar para Comandas
      </Button>
    </div>
  );

  const isAberta = comanda.status === "aberta";
  const canEdit = isAberta && hasLock;
  const isLockedByOther = isAberta && !hasLock && lockOwnerName;
  const categoriaProdutos = cardapio.find((c) => c.id === categoriaSel)?.produtos ?? [];
  const displayTotal = calcTotal(itens) || Number(comanda.valor_total);

  const itensAqui = itens.filter((i) => i.modo === "aqui");
  const itensViagem = itens.filter((i) => i.modo === "viagem");

  const comandaTitle = comanda.nome_cliente
    ? `Cliente: ${comanda.nome_cliente}`
    : comanda.numero_mesa
      ? `Mesa ${comanda.numero_mesa}`
      : `Comanda #${comanda.numero}`;
  const numeroDiario = (comanda as any).numero_diario as number | undefined;

  // Adicionais preenchidos (para resumo)
  const adicionaisPreenchidos = adicionaisConfig.filter((a) => {
    const val = adicionaisValues[a.nome];
    if (val === undefined || val === null || val === "" || val === false) return false;
    if (Array.isArray(val) && val.length === 0) return false;
    return true;
  });

  // ─── Render helpers ────────────────────────────────────────────────────────
  const printBadge = (itemId: string) => {
    const s = getItemPrintStatus(itemId);
    if (s === "impresso") return <CheckCircle className="h-3.5 w-3.5 text-primary shrink-0" />;
    if (s === "erro") return <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />;
    if (s === "pendente") return <Clock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />;
    return null;
  };

  const renderItemResumo = (item: ComandaItem) => {
    const icon = printBadge(item.id);
    return (
      <div key={item.id} className="flex items-center justify-between text-sm py-1.5 border-b border-border last:border-0 gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {icon && (
            <Tooltip>
              <TooltipTrigger asChild><span className="cursor-default">{icon}</span></TooltipTrigger>
              <TooltipContent>
                {getItemPrintStatus(item.id) === "impresso" ? "Impresso" : getItemPrintStatus(item.id) === "erro" ? "Erro" : "Pendente"}
              </TooltipContent>
            </Tooltip>
          )}
          <span className="text-foreground truncate">
            {item.nome_produto} <span className="text-muted-foreground">×{item.quantidade}</span>
          </span>
          {item.observacao_item && (
            <span className="text-xs text-muted-foreground italic truncate">({item.observacao_item})</span>
          )}
        </div>
        <span className="font-medium text-foreground shrink-0">
          {formatBRL(Number(item.preco_unitario) * item.quantidade)}
        </span>
      </div>
    );
  };

  const renderAdicionaisEditor = () => (
    <div className="space-y-3">
      {adicionaisConfig.map((a) => {
        const val = adicionaisValues[a.nome];
        if (a.tipo === "boolean") {
          return (
            <div key={a.id} className="flex items-center justify-between">
              <Label className="text-sm font-normal">{a.nome}</Label>
              <Switch
                checked={!!val}
                onCheckedChange={(v) => handleAdicionalChange(a, v)}
                disabled={!canEdit}
              />
            </div>
          );
        }
        if (a.tipo === "selecao_unica") {
          return (
            <div key={a.id} className="space-y-1.5">
              <Label className="text-sm font-normal">{a.nome}</Label>
              <div className="flex flex-wrap gap-2">
                {(a.opcoes ?? []).map((op) => (
                  <Button
                    key={op}
                    size="sm"
                    variant={val === op ? "default" : "outline"}
                    onClick={() => canEdit && handleAdicionalChange(a, val === op ? null : op)}
                    disabled={!canEdit}
                    className="h-8"
                  >
                    {op}
                  </Button>
                ))}
              </div>
            </div>
          );
        }
        if (a.tipo === "multipla") {
          const selected: string[] = Array.isArray(val) ? (val as string[]) : [];
          return (
            <div key={a.id} className="space-y-1.5">
              <Label className="text-sm font-normal">{a.nome}</Label>
              <div className="flex flex-wrap gap-2">
                {(a.opcoes ?? []).map((op) => {
                  const isActive = selected.includes(op);
                  return (
                    <Button
                      key={op}
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      onClick={() => {
                        if (!canEdit) return;
                        const next = isActive
                          ? selected.filter((s) => s !== op)
                          : [...selected, op];
                        handleAdicionalChange(a, next);
                      }}
                      disabled={!canEdit}
                      className="h-8"
                    >
                      {op}
                    </Button>
                  );
                })}
              </div>
            </div>
          );
        }
        return null;
      })}
    </div>
  );

  const renderAdicionaisResumo = () => {
    if (adicionaisPreenchidos.length === 0) return <p className="text-sm text-muted-foreground">Nenhum.</p>;
    return (
      <div className="space-y-1">
        {adicionaisPreenchidos.map((a) => {
          const val = adicionaisValues[a.nome];
          let display = "";
          if (a.tipo === "boolean") display = val ? "Sim" : "Não";
          else if (Array.isArray(val)) display = val.join(", ");
          else display = String(val);
          return (
            <div key={a.id} className="flex items-center justify-between text-sm py-1 border-b border-border last:border-0">
              <span className="text-muted-foreground">{a.nome}</span>
              <span className="font-medium text-foreground">{display}</span>
            </div>
          );
        })}
      </div>
    );
  };

  // ─── Main render ───────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/comandas">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <div className="flex-1 flex items-center gap-2 min-w-0">
          <h1 className="text-xl font-bold text-foreground truncate">{comandaTitle}</h1>
          {numeroDiario > 0 && (
            <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0">
              #{numeroDiario}
            </span>
          )}
        </div>
        <Badge variant={isAberta ? "default" : "secondary"}>{comanda.status}</Badge>
      </header>

      {isLockedByOther && (
        <div className="bg-destructive/10 border-b border-destructive/20 px-4 py-2 flex items-center gap-2">
          <Lock className="h-4 w-4 text-destructive" />
          <span className="text-sm text-destructive font-medium">Comanda em edição por {lockOwnerName}</span>
        </div>
      )}

      <div className="border-b px-4 py-2 flex items-center justify-between bg-muted/50">
        <span className="text-sm font-medium text-muted-foreground">Total</span>
        <span className="text-xl font-bold text-foreground">{formatBRL(displayTotal)}</span>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-4">

        {/* ── MODO EDIÇÃO ────────────────────────────────────────── */}
        {canEdit && modoEdicao && (
          <div className="space-y-4">
            {/* Modo aqui/viagem toggle */}
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-muted-foreground">Modo do item:</span>
              <Button
                size="sm"
                variant={modoItem === "aqui" ? "default" : "outline"}
                onClick={() => setModoItem("aqui")}
                className="gap-1"
              >
                <UtensilsCrossed className="h-3.5 w-3.5" /> Comer Aqui
              </Button>
              <Button
                size="sm"
                variant={modoItem === "viagem" ? "default" : "outline"}
                onClick={() => setModoItem("viagem")}
                className="gap-1"
              >
                <ShoppingBag className="h-3.5 w-3.5" /> Viagem
              </Button>
            </div>

            {/* Categorias */}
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

            {/* Produtos */}
            <div className="space-y-2">
              {categoriaProdutos.map((p) => {
                const item = getItem(p.id, modoItem);
                const qty = item?.quantidade ?? 0;
                return (
                  <Card key={`${p.id}-${modoItem}`}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col min-w-0 flex-1">
                        <span className="text-sm font-medium text-foreground truncate">{p.nome}</span>
                        <span className="text-xs text-muted-foreground">{formatBRL(Number(p.preco_venda))}</span>
                      </div>
                      {qty === 0 ? (
                        <Button size="sm" variant="outline" onClick={() => addOrIncrementMutation.mutate({ produto: p, modo: modoItem })}>
                          <Plus className="h-4 w-4" />
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1 shrink-0">
                          <Button variant="outline" size="icon" className="h-7 w-7"
                            onClick={() => updateQtdMutation.mutate({ itemId: item!.id, qtd: qty - 1, setor: (p as any).setor })}>
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="w-6 text-center text-sm font-bold text-foreground">{qty}</span>
                          <Button variant="outline" size="icon" className="h-7 w-7"
                            onClick={() => addOrIncrementMutation.mutate({ produto: p, modo: modoItem })}>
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

            {/* Adicionais em modo edição */}
            {adicionaisConfig.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Adicionais</h3>
                <Card>
                  <CardContent className="py-3 px-4">
                    {renderAdicionaisEditor()}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Observações integradas na tela de edição */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Observações</h3>
              <Textarea
                value={observacoes}
                onChange={(e) => handleObservacoesChange(e.target.value)}
                placeholder="Observações gerais da comanda..."
                rows={3}
              />
            </div>

            {/* Ações de edição */}
            <div className="space-y-2 pt-2">
              <Button variant="outline" className="w-full" onClick={() => setModoEdicao(false)}>
                Voltar ao Resumo
              </Button>
              <Button variant="outline" className="w-full" onClick={handleSalvarVoltar} disabled={fecharMutation.isPending}>
                <Save className="h-4 w-4 mr-2" /> Salvar e Fechar
              </Button>
              {!caixaAtivo && (
                <p className="text-xs text-destructive text-center">Caixa fechado. Abra o caixa para fechar comandas.</p>
              )}
              <Button
                variant="outline"
                className="w-full"
                onClick={() => setDividirOpen(true)}
                disabled={displayTotal === 0 || !caixaAtivo || fecharMutation.isPending}
              >
                <Scissors className="h-4 w-4 mr-2" /> Dividir Fechamento
              </Button>
              <Button
                className="w-full"
                onClick={() => { setFormaPagamento(null); setPagamentoOpen(true); }}
                disabled={displayTotal === 0 || !caixaAtivo || fecharMutation.isPending}
              >
                Fechar Comanda
              </Button>
            </div>
          </div>
        )}

        {/* ── MODO VISUALIZAÇÃO / RESUMO ─────────────────────────── */}
        {(!modoEdicao || !canEdit) && (
          <div className="space-y-4">
            {/* SEÇÃO: Comer Aqui */}
            {itensAqui.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <UtensilsCrossed className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-semibold text-foreground">Comer Aqui</h2>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {formatBRL(itensAqui.reduce((s, i) => s + Number(i.preco_unitario) * i.quantidade, 0))}
                  </span>
                </div>
                <div className="space-y-0">{itensAqui.map(renderItemResumo)}</div>
              </div>
            )}

            {/* SEÇÃO: Viagem */}
            {itensViagem.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-primary" />
                  <h2 className="text-sm font-semibold text-foreground">Viagem</h2>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {formatBRL(itensViagem.reduce((s, i) => s + Number(i.preco_unitario) * i.quantidade, 0))}
                  </span>
                </div>
                <div className="space-y-0">{itensViagem.map(renderItemResumo)}</div>
              </div>
            )}

            {itens.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhum item adicionado ainda.</p>
            )}

            {/* SEÇÃO: Adicionais */}
            {adicionaisConfig.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Adicionais</h2>
                {canEdit ? renderAdicionaisEditor() : renderAdicionaisResumo()}
              </div>
            )}

            {/* SEÇÃO: Observações */}
            {(observacoes || canEdit) && (
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Observações</h2>
                {canEdit ? (
                  <Textarea
                    value={observacoes}
                    onChange={(e) => handleObservacoesChange(e.target.value)}
                    placeholder="Observações gerais da comanda..."
                    rows={2}
                  />
                ) : (
                  <p className="text-sm text-foreground">
                    {observacoes || <span className="text-muted-foreground">Nenhuma observação.</span>}
                  </p>
                )}
              </div>
            )}

            {/* Ações */}
            {canEdit && (
              <div className="space-y-2 pt-2">
                <Button variant="outline" className="w-full" onClick={() => setModoEdicao(true)}>
                  <Pencil className="h-4 w-4 mr-2" /> Editar Comanda
                </Button>
                <Button variant="outline" className="w-full" onClick={handleSalvarVoltar} disabled={fecharMutation.isPending}>
                  <Save className="h-4 w-4 mr-2" /> Salvar e Fechar
                </Button>
                {!caixaAtivo && (
                  <p className="text-xs text-destructive text-center">Caixa fechado. Abra o caixa para fechar comandas.</p>
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setDividirOpen(true)}
                  disabled={displayTotal === 0 || !caixaAtivo || fecharMutation.isPending}
                >
                  <Scissors className="h-4 w-4 mr-2" /> Dividir Fechamento
                </Button>
                <Button
                  className="w-full"
                  onClick={() => { setFormaPagamento(null); setPagamentoOpen(true); }}
                  disabled={displayTotal === 0 || !caixaAtivo || fecharMutation.isPending}
                >
                  Fechar Comanda
                </Button>
              </div>
            )}

            {!isAberta && (
              <p className="text-sm text-muted-foreground text-center">Esta comanda está {comanda.status}.</p>
            )}

            {isLockedByOther && (
              <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">Você pode visualizar mas não editar esta comanda.</p>
                <Button variant="outline" onClick={() => navigate("/comandas")}>
                  <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
                </Button>
              </div>
            )}

            {isAberta && !hasLock && !isLockedByOther && (
              <Button variant="outline" className="w-full" onClick={() => navigate("/comandas")}>
                <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
              </Button>
            )}
          </div>
        )}
      </div>

      {/* Dialog pagamento */}
      <Dialog open={pagamentoOpen} onOpenChange={setPagamentoOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Forma de Pagamento</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="text-center text-lg font-bold text-foreground">Total: {formatBRL(displayTotal)}</div>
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

      {/* Modal dividir fechamento */}
      <DividirFechamentoModal
        open={dividirOpen}
        onOpenChange={setDividirOpen}
        comanda={{
          id: comanda.id,
          estabelecimento_id: comanda.estabelecimento_id,
          valor_total: Number(comanda.valor_total),
          valor_pago: Number((comanda as any).valor_pago ?? 0),
          status_pagamento: (comanda as any).status_pagamento ?? "pendente",
          caixa_id: caixaAtivo?.id ?? null,
        }}
        itens={itens as any}
        pagamentos={pagamentosComanda}
        usuarioId={usuario!.id}
        caixaId={caixaAtivo?.id ?? null}
        onSuccess={invalidate}
      />

      {/* Modal identificação "depois" */}
      <Dialog open={identificacaoOpen} onOpenChange={setIdentificacaoOpen}>
        <DialogContent className="border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-white">
              {estabelecimentoConfig?.estilo_comanda === "numero_mesa" ? "Número da Mesa" : "Nome do Cliente"}
            </DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!identificacaoValue.trim()) {
                toast.error(estabelecimentoConfig?.estilo_comanda === "numero_mesa" ? "Informe o número da mesa" : "Informe o nome do cliente");
                return;
              }
              const updateData = estabelecimentoConfig?.estilo_comanda === "numero_mesa"
                ? { numero_mesa: identificacaoValue.trim() }
                : { nome_cliente: identificacaoValue.trim() };
              await supabase.from("comandas").update(updateData).eq("id", id!);
              invalidate();
              setIdentificacaoOpen(false);
              if (identificacaoCallback) identificacaoCallback();
            }}
            className="space-y-6 pt-4"
          >
            <input
              value={identificacaoValue}
              onChange={(e) => setIdentificacaoValue(e.target.value)}
              placeholder={estabelecimentoConfig?.estilo_comanda === "numero_mesa" ? "Ex: 12" : "Ex: João da Silva"}
              autoFocus
              required
              className="flex h-14 w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 text-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400 transition-all"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-lime-400 py-4 text-base font-bold text-black hover:bg-lime-300 transition-colors"
            >
              Confirmar e Salvar
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
