import { useState, useEffect, useCallback, useRef } from "react";
import { getDataBrasilia } from "@/utils/dataBrasilia";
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
  Printer, Pencil, ShoppingBag, UtensilsCrossed, Scissors, Tag, Percent,
} from "lucide-react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { DividirFechamentoModal } from "@/components/comandas/DividirFechamentoModal";
import { FiadoModal } from "@/components/comandas/FiadoModal";
import { FechamentoProgressModal } from "@/components/comandas/FechamentoProgressModal";
import { formatBRL } from "@/utils/format";
import { useCheckPermissao } from "@/hooks/useCheckPermissao";
import { usePromocoesAtivas } from "@/hooks/usePromocoesAtivas";

/** Round promotional price to nearest .49 or .99 ending */
function roundPromoPrice(value: number): number {
  const intPart = Math.floor(value);
  const opt49 = intPart + 0.49;
  const opt99 = intPart + 0.99;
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
  const checkPermissao = useCheckPermissao();

  // UI state — começa em resumo; se for comanda nova (sem itens), entra em edição
  const [modoEdicao, setModoEdicao] = useState(false);
  const [initialModeSet, setInitialModeSet] = useState(false);
  const isNewComandaRef = useRef(false);
  const [emptyWarningOpen, setEmptyWarningOpen] = useState(false);
  const [categoriaSel, setCategoriaSel] = useState<string | null>(null);
  const [modoItem, setModoItem] = useState<"aqui" | "viagem">("aqui");
  const [pagamentoOpen, setPagamentoOpen] = useState(false);
  const [dividirOpen, setDividirOpen] = useState(false);
  const [fecharMenuOpen, setFecharMenuOpen] = useState(false);
  const [fechamentoProgressOpen, setFechamentoProgressOpen] = useState(false);
  const [fechamentoForma, setFechamentoForma] = useState<string | null>(null);
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);
  const [descontoManual, setDescontoManual] = useState(0);
  const [descontoModalOpen, setDescontoModalOpen] = useState(false);
  const [fiadoOpen, setFiadoOpen] = useState(false);
  const [descontoTipo, setDescontoTipo] = useState<"percentual" | "valor">("percentual");
  const [descontoInputPct, setDescontoInputPct] = useState("");
  const [descontoInputValor, setDescontoInputValor] = useState(0);
  const [lockOwnerName, setLockOwnerName] = useState<string | null>(null);
  const [hasLock, setHasLock] = useState(false);
  const [lockChecked, setLockChecked] = useState(false);

  // Identificação "depois" state
  const [identificacaoOpen, setIdentificacaoOpen] = useState(false);
  const [identificacaoValue, setIdentificacaoValue] = useState("");
  const [identificacaoCallback, setIdentificacaoCallback] = useState<(() => void) | null>(null);

  // Adicionais & observações (local state synced from DB)
  const [adicionaisValues, setAdicionaisValues] = useState<Record<string, unknown>>({});
  const [observacoes, setObservacoes] = useState<string>("");
  const observacoesDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const itensInvalidateRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounced invalidation to prevent rapid refetches from overwriting optimistic state
  const debouncedInvalidateItens = useCallback(() => {
    if (itensInvalidateRef.current) clearTimeout(itensInvalidateRef.current);
    itensInvalidateRef.current = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ["comanda-itens", id] });
      queryClient.invalidateQueries({ queryKey: ["comanda", id] });
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
    }, 600);
  }, [id, queryClient]);

  const { data: caixaAtivo } = useCaixaAtivo();

  // Fetch estabelecimento config for momento_identificacao
  const [estabIdForConfig, setEstabIdForConfig] = useState<string | null>(usuario?.estabelecimento_id ?? null);
  const { data: estabelecimentoConfig } = useQuery({
    queryKey: ["estabelecimento", estabIdForConfig],
    enabled: !!estabIdForConfig,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("estabelecimentos")
        .select("estilo_comanda, momento_identificacao")
        .eq("id", estabIdForConfig!)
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

  // Sync adicionais & observações from comanda + update estabId
  useEffect(() => {
    if (!comanda) return;
    const cmd = comanda as any;
    if (cmd.adicionais) setAdicionaisValues(cmd.adicionais);
    if (cmd.observacoes !== undefined && cmd.observacoes !== null) setObservacoes(cmd.observacoes);
    if (comanda.estabelecimento_id) setEstabIdForConfig(comanda.estabelecimento_id);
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

  // Mode determination moved after cardápio hook (below)

  // Auto-delete empty comanda when navigating away
  useEffect(() => {
    return () => {
      // On unmount, if comanda still has zero items, delete it
      if (isNewComandaRef.current && id) {
        supabase.from("comanda_itens").select("id", { count: "exact", head: true }).eq("comanda_id", id).then(({ count }) => {
          if (count === 0) {
            supabase.from("comandas").delete().eq("id", id).then(() => {
              queryClient.invalidateQueries({ queryKey: ["comandas"] });
            });
          }
        });
      }
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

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
    queryKey: ["adicionais-config", estabIdForConfig],
    enabled: !!estabIdForConfig,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .select("*")
        .eq("estabelecimento_id", estabIdForConfig!)
        .eq("ativo", true)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Adicional[];
    },
  });

  const { data: cardapio = [], isLoading: loadingCardapio } = useCardapioAtivo();
  const { getDesconto } = usePromocoesAtivas();

  if (!categoriaSel && cardapio.length > 0) {
    setCategoriaSel(cardapio[0].id);
  }

  // Determine initial mode synchronously during render to avoid flash
  // For new comandas (no items), also wait for cardápio to be loaded
  if (!initialModeSet && !loadingItens && !loadingComanda && comanda) {
    const isNewEmpty = itens.length === 0 && comanda.status === "aberta";
    if (isNewEmpty) {
      if (!loadingCardapio && cardapio.length > 0) {
        setModoEdicao(true);
        isNewComandaRef.current = true;
        setInitialModeSet(true);
      }
    } else {
      setInitialModeSet(true);
    }
  }

  // ─── Lock management ───────────────────────────────────────────────────────
  const acquireLock = useCallback(async () => {
    if (!id || !usuario) return;
    const { data: current } = await supabase
      .from("comandas")
      .select("em_edicao_por, em_edicao_em, status")
      .eq("id", id)
      .single();
    if (!current || current.status !== "aberta") { setHasLock(false); setLockChecked(true); return; }
    const lockedByMe = current.em_edicao_por === usuario.id;
    const lockFree = !current.em_edicao_por || isLockExpired(current.em_edicao_em);
    if (lockedByMe || lockFree) {
      const { error } = await supabase
        .from("comandas")
        .update({ em_edicao_por: usuario.id, em_edicao_em: getDataBrasilia().toISOString() })
        .eq("id", id);
      if (!error) { setHasLock(true); setLockOwnerName(null); }
    } else {
      setHasLock(false);
      const { data: lockUser } = await supabase
        .from("usuarios").select("nome").eq("id", current.em_edicao_por!).single();
      setLockOwnerName(lockUser?.nome ?? "outro usuário");
    }
    setLockChecked(true);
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
          .update({ em_edicao_em: getDataBrasilia().toISOString() })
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
        debouncedInvalidateItens();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "comandas", filter: `id=eq.${id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["comanda", id] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "fila_impressao" }, () => {
        queryClient.invalidateQueries({ queryKey: ["fila-status", id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [id, queryClient, debouncedInvalidateItens]);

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
      // Read current cache (optimistically updated) to get correct quantity
      const currentItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? [];
      const existing = currentItens.find((i) => i.produto_id === produto.id && i.modo === modo);
      if (existing && !existing.id.startsWith("temp-")) {
        // Use the optimistic quantity as the target, and always sync subtotal
        const { error } = await supabase.from("comanda_itens").update({ quantidade: existing.quantidade, subtotal: existing.quantidade * Number(existing.preco_unitario) }).eq("id", existing.id);
        if (error) throw error;
      } else {
        // Apply promotion discount at the moment of adding
        const desconto = getDesconto(produto.id);
        const precoFinal = desconto > 0
          ? roundPromoPrice(produto.preco_venda * (1 - desconto / 100))
          : produto.preco_venda;
        const precoOriginal = desconto > 0 ? produto.preco_venda : null;
        const percentualDesconto = desconto > 0 ? Math.round((1 - precoFinal / produto.preco_venda) * 100) : 0;

        const { data: novoItem, error } = await supabase.from("comanda_itens").insert({
          comanda_id: id!,
          produto_id: produto.id,
          nome_produto: produto.nome,
          preco_unitario: precoFinal,
          quantidade: existing?.quantidade ?? 1,
          subtotal: precoFinal * (existing?.quantidade ?? 1),
          modo,
          preco_original: precoOriginal,
          percentual_desconto: percentualDesconto,
        } as any).select().single();
        if (error) throw error;
        if (novoItem) {
          queryClient.setQueryData(["comanda-itens", id], (old: ComandaItem[] = []) => {
            return [...old.filter((i) => !(i.produto_id === produto.id && i.modo === modo && i.id.startsWith("temp-"))), novoItem as ComandaItem];
          });
        }
      }
    },
    onMutate: async ({ produto, modo }) => {
      await queryClient.cancelQueries({ queryKey: ["comanda-itens", id] });
      const previousItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]);

      // Apply promotion discount for optimistic UI
      const desconto = getDesconto(produto.id);
      const precoFinal = desconto > 0
        ? roundPromoPrice(produto.preco_venda * (1 - desconto / 100))
        : produto.preco_venda;

      queryClient.setQueryData(["comanda-itens", id], (old: ComandaItem[] = []) => {
        const existing = old.find((i) => i.produto_id === produto.id && i.modo === modo);
        if (existing) {
          return old.map((i) =>
            i.produto_id === produto.id && i.modo === modo
              ? { ...i, quantidade: i.quantidade + 1, subtotal: i.preco_unitario * (i.quantidade + 1) }
              : i
          );
        }
        return [
          ...old,
          {
            id: `temp-${produto.id}-${modo}`,
            comanda_id: id!,
            produto_id: produto.id,
            nome_produto: produto.nome,
            preco_unitario: precoFinal,
            quantidade: 1,
            subtotal: precoFinal,
            modo,
            observacao_item: null,
            created_at: getDataBrasilia().toISOString(),
          } as ComandaItem,
        ];
      });

      return { previousItens };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousItens) {
        queryClient.setQueryData(["comanda-itens", id], context.previousItens);
      }
      toast.error("Erro ao adicionar item");
    },
    onSettled: () => {
      debouncedInvalidateItens();
    },
  });

  const updateQtdMutation = useMutation({
    mutationFn: async ({ itemId, qtd }: { itemId: string; qtd: number; setor?: string }) => {
      // Read from cache to get the latest optimistic quantity
      const currentItens = queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? [];
      const currentItem = currentItens.find((i) => i.id === itemId);
      const finalQtd = currentItem ? currentItem.quantidade : qtd;

      if (finalQtd < 1) {
        const { error } = await supabase.from("comanda_itens").delete().eq("id", itemId);
        if (error) throw error;
      } else {
        const preco = currentItem ? Number(currentItem.preco_unitario) : 0;
        const { error } = await supabase.from("comanda_itens").update({ quantidade: finalQtd, subtotal: finalQtd * preco }).eq("id", itemId);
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
      debouncedInvalidateItens();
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
      comanda?.estabelecimento_id ?? usuario.estabelecimento_id,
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

  const executarFechamento = useCallback(async () => {
    const forma = fechamentoForma;
    if (!forma || !id || !usuario || !comanda) throw new Error("Dados incompletos");

    await flushObservacoes();
    await enviarParaBalcao();

    const { data, error } = await (supabase as any).rpc("fechar_comanda", {
      p_comanda_id: id,
      p_forma_pagamento: forma,
      p_registrado_por: usuario.id,
      p_estabelecimento_id: comanda.estabelecimento_id,
      p_caixa_id: caixaAtivo?.id ?? null,
      p_desconto_manual: descontoManual,
    });

    if (error) throw new Error(error.message || "Erro ao fechar comanda");
  }, [fechamentoForma, id, usuario, comanda, caixaAtivo, descontoManual, flushObservacoes, enviarParaBalcao]);

  const handleFechamentoFinished = useCallback(() => {
    setFechamentoProgressOpen(false);
    invalidate();
    navigate("/comandas");
  }, [invalidate, navigate]);

  const handleConfirmarPagamento = () => {
    if (!formaPagamento) { toast.error("Selecione a forma de pagamento"); return; }
    if (!caixaAtivo) { toast.error("Abra o caixa antes de fechar comandas."); setPagamentoOpen(false); return; }
    setPagamentoOpen(false);
    setFechamentoForma(formaPagamento);
    setFechamentoProgressOpen(true);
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
    // Optimistic update: immediately update valor_total in comandas cache so it appears in list
    const totalCalculado = calcTotal(itens);
    queryClient.setQueryData(["comandas", usuario?.estabelecimento_id], (old: any[] = []) => {
      return old.map((c) => c.id === id ? { ...c, valor_total: totalCalculado } : c);
    });

    await flushObservacoes();
    await enviarParaBalcao();
    await releaseLock();
    // Sync with backend in background
    queryClient.invalidateQueries({ queryKey: ["comandas"] });
    navigate("/comandas");
  };

  // Salvar e voltar: envia para balcão antes de sair
   const handleSalvarVoltar = async () => {
    // Block saving with zero items
    if (itens.length === 0) {
      setEmptyWarningOpen(true);
      return;
    }
    // Mark as no longer "new" since user is explicitly saving
    isNewComandaRef.current = false;
    if (needsIdentification()) {
      setIdentificacaoValue("");
      setIdentificacaoCallback(() => doSalvarVoltar);
      setIdentificacaoOpen(true);
      return;
    }
    await doSalvarVoltar();
  };

  // Delete empty order
  const handleDeleteComanda = async () => {
    if (!id) return;
    const { error } = await supabase.from("comandas").delete().eq("id", id);
    if (error) {
      toast.error("Erro ao excluir comanda");
      return;
    }
    queryClient.invalidateQueries({ queryKey: ["comandas"] });
    toast.success("Comanda excluída");
    navigate("/comandas");
  };

  // ─── Render guards ─────────────────────────────────────────────────────────
  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;
  if (loadingComanda || loadingItens || !initialModeSet || !lockChecked) return <div className="flex-1 flex items-center justify-center bg-background"><PremiumLoader text="Carregando" /></div>;
  if (!comanda) return (
    <div className="flex-1 flex flex-col items-center justify-center bg-background gap-4">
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
  const valorPago = Number((comanda as any).valor_pago || 0);
  const displayTotalComDesconto = Math.max(0, displayTotal - descontoManual);
  const saldoRestante = Math.max(0, displayTotalComDesconto - valorPago);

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
    <div className="min-h-full bg-background flex flex-col">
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

      {/* Sticky total bar */}
      <div className="border-b px-4 py-2.5 flex items-center justify-between bg-card shadow-sm">
        <span className="text-sm font-medium text-muted-foreground">
          {valorPago > 0 && isAberta ? "Saldo Restante" : "Total do Pedido"}
        </span>
        <div className="flex flex-col items-end">
          {descontoManual > 0 && (
            <span className="text-xs text-muted-foreground line-through">{formatBRL(displayTotal)}</span>
          )}
          <span className="text-xl font-bold text-foreground tracking-tight">
            {formatBRL(valorPago > 0 && isAberta ? saldoRestante : displayTotalComDesconto)}
          </span>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 max-w-4xl mx-auto w-full space-y-5 pb-[max(env(safe-area-inset-bottom,0px),1.5rem)]">

        {/* ── MODO EDIÇÃO ────────────────────────────────────────── */}
        {canEdit && modoEdicao && (
          <div className="space-y-5">
            {/* Segmented toggle Aqui / Viagem */}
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

            {/* Categorias — pill style */}
            <ScrollArea className="w-full whitespace-nowrap">
              <div className="flex gap-2 pb-1">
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

            {/* Produtos — compact grid */}
            <div className="grid grid-cols-1 gap-2">
              {categoriaProdutos.map((p) => {
                const item = getItem(p.id, modoItem);
                const qty = item?.quantidade ?? 0;
                return (
                  <div
                    key={`${p.id}-${modoItem}`}
                    className={`flex items-center justify-between rounded-xl border px-4 py-3 transition-colors ${
                      qty > 0 ? "border-primary/30 bg-primary/5" : "border-border bg-card"
                    }`}
                  >
                    <div className="flex flex-col min-w-0 flex-1 mr-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium text-foreground truncate">{p.nome}</span>
                        {(() => {
                          const desc = getDesconto(p.id);
                          if (desc > 0) return <span className="text-[10px] font-bold text-orange-600 bg-orange-500/10 px-1.5 py-0.5 rounded-full">-{desc}%</span>;
                          return null;
                        })()}
                      </div>
                      {(() => {
                        const desc = getDesconto(p.id);
                        const precoOriginal = Number(p.preco_venda);
                        if (desc > 0) {
                          const precoPromo = roundPromoPrice(precoOriginal * (1 - desc / 100));
                          return (
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs text-muted-foreground line-through">{formatBRL(precoOriginal)}</span>
                              <span className="text-xs font-semibold text-orange-500">{formatBRL(precoPromo)}</span>
                            </div>
                          );
                        }
                        return <span className="text-xs text-muted-foreground">{formatBRL(precoOriginal)}</span>;
                      })()}
                    </div>
                    {qty === 0 ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 w-9 p-0 rounded-lg shrink-0"
                        onClick={() => addOrIncrementMutation.mutate({ produto: p, modo: modoItem })}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-lg"
                          onClick={() => {
                            const cached = (queryClient.getQueryData<ComandaItem[]>(["comanda-itens", id]) ?? []).find((i) => i.produto_id === p.id && i.modo === modoItem);
                            const currentQty = cached?.quantidade ?? qty;
                            updateQtdMutation.mutate({ itemId: cached?.id ?? item!.id, qtd: currentQty - 1, setor: (p as any).setor });
                          }}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </Button>
                        <span className="w-7 text-center text-sm font-bold text-foreground">{qty}</span>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 rounded-lg"
                          onClick={() => addOrIncrementMutation.mutate({ produto: p, modo: modoItem })}
                        >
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

            {/* Adicionais */}
            {adicionaisConfig.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-foreground">Adicionais</h3>
                <div className="rounded-xl border bg-card px-4 py-3">
                  {renderAdicionaisEditor()}
                </div>
              </div>
            )}

            {/* Observações */}
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Observações</h3>
              <Textarea
                value={observacoes}
                onChange={(e) => handleObservacoesChange(e.target.value)}
                placeholder="Observações gerais da comanda..."
                rows={3}
                className="rounded-xl"
              />
            </div>

            {/* Spacer for fixed bottom bar */}
            <div className="h-20" />
          </div>
        )}

        {/* ── MODO VISUALIZAÇÃO / RESUMO ─────────────────────────── */}
        {(!modoEdicao || !canEdit) && (
          <div className="space-y-4">
            {/* Items card */}
            <div className="rounded-2xl border bg-card overflow-hidden">
              <div className="px-4 py-3 border-b bg-muted/30">
                <h2 className="text-sm font-semibold text-foreground">Itens do Pedido</h2>
              </div>

              <div className="divide-y divide-border">
                {/* Comer Aqui section */}
                {itensAqui.length > 0 && (
                  <div className="px-4 py-3">
                    <div className="flex items-center gap-2 mb-2">
                      <UtensilsCrossed className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold text-primary uppercase tracking-wide">Comer Aqui</span>
                      <span className="text-xs text-muted-foreground ml-auto font-medium">
                        {formatBRL(itensAqui.reduce((s, i) => s + Number(i.preco_unitario) * i.quantidade, 0))}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {itensAqui.map((item) => (
                        <div key={item.id} className="flex items-center justify-between text-sm gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {printBadge(item.id)}
                            <span className="text-foreground truncate">{item.nome_produto}</span>
                            <span className="text-muted-foreground shrink-0">×{item.quantidade}</span>
                            {item.observacao_item && (
                              <span className="text-xs text-muted-foreground italic truncate">({item.observacao_item})</span>
                            )}
                          </div>
                          <span className="font-medium text-foreground shrink-0 tabular-nums">
                            {formatBRL(Number(item.preco_unitario) * item.quantidade)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Viagem section */}
                {itensViagem.length > 0 && (
                  <div className="px-4 py-3">
                    <div className="flex items-center gap-2 mb-2">
                      <ShoppingBag className="h-3.5 w-3.5 text-primary" />
                      <span className="text-xs font-semibold text-primary uppercase tracking-wide">Viagem</span>
                      <span className="text-xs text-muted-foreground ml-auto font-medium">
                        {formatBRL(itensViagem.reduce((s, i) => s + Number(i.preco_unitario) * i.quantidade, 0))}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {itensViagem.map((item) => (
                        <div key={item.id} className="flex items-center justify-between text-sm gap-2">
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            {printBadge(item.id)}
                            <span className="text-foreground truncate">{item.nome_produto}</span>
                            <span className="text-muted-foreground shrink-0">×{item.quantidade}</span>
                            {item.observacao_item && (
                              <span className="text-xs text-muted-foreground italic truncate">({item.observacao_item})</span>
                            )}
                          </div>
                          <span className="font-medium text-foreground shrink-0 tabular-nums">
                            {formatBRL(Number(item.preco_unitario) * item.quantidade)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {itens.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-8">Nenhum item adicionado ainda.</p>
                )}

                {/* Total row */}
                {itens.length > 0 && (
                  <div className="px-4 py-3 flex items-center justify-between bg-muted/20">
                    <span className="text-sm font-semibold text-foreground">Total</span>
                    <span className="text-lg font-bold text-foreground tabular-nums">{formatBRL(displayTotal)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Adicionais card */}
            {adicionaisConfig.length > 0 && adicionaisPreenchidos.length > 0 && (
              <div className="rounded-2xl border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b bg-muted/30">
                  <h2 className="text-sm font-semibold text-foreground">Adicionais</h2>
                </div>
                <div className="px-4 py-3">
                  {canEdit ? renderAdicionaisEditor() : renderAdicionaisResumo()}
                </div>
              </div>
            )}

            {/* Observações card */}
            {observacoes && (
              <div className="rounded-2xl border bg-card overflow-hidden">
                <div className="px-4 py-3 border-b bg-muted/30">
                  <h2 className="text-sm font-semibold text-foreground">Observações</h2>
                </div>
                <div className="px-4 py-3">
                  <p className="text-sm text-foreground whitespace-pre-wrap">{observacoes}</p>
                </div>
              </div>
            )}

            {/* Spacer for fixed bottom bar */}
            {canEdit && <div className="h-20" />}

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

      {/* ── Fixed Bottom Action Bar ── */}
      {canEdit && isAberta && initialModeSet && lockChecked && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card/95 backdrop-blur-md" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
          <div className="flex items-center justify-between gap-3 px-4 py-3 max-w-4xl mx-auto">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                {valorPago > 0 ? "Saldo restante" : "Total"}
              </span>
              {descontoManual > 0 && (
                <span className="text-xs text-muted-foreground line-through tabular-nums">{formatBRL(displayTotal)}</span>
              )}
              <span className="text-xl font-extrabold text-foreground tabular-nums">
                {formatBRL(valorPago > 0 ? saldoRestante : displayTotalComDesconto)}
              </span>
            </div>
            {modoEdicao ? (
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setModoEdicao(false)}>
                  Resumo
                </Button>
                <Button size="sm" className="rounded-xl gap-1.5" onClick={handleSalvarVoltar} disabled={fechamentoProgressOpen}>
                  <Save className="h-4 w-4" /> Salvar
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={() => { if (!checkPermissao("comandas", "editar")) return; setModoEdicao(true); }}>
                  <Pencil className="h-4 w-4" /> Editar
                </Button>
                <Button size="sm" className="rounded-xl" onClick={() => { if (!checkPermissao("comandas", "fechar")) return; setFormaPagamento(null); setFecharMenuOpen(true); }} disabled={displayTotal === 0 || fechamentoProgressOpen}>
                  Fechar
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialog "Fechar Comanda" — options panel */}
      <Dialog open={fecharMenuOpen} onOpenChange={setFecharMenuOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">Fechar Comanda</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 pt-2">
            {/* Total + discount summary */}
            <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-1.5">
              {(() => {
                const produtoMap = new Map<string, number>();
                cardapio.forEach((cat: any) => {
                  (cat.produtos ?? []).forEach((p: any) => {
                    produtoMap.set(p.id, Number(p.preco_venda));
                  });
                });
                const subtotalOriginal = itens.reduce((sum, i) => {
                  const originalPrice = produtoMap.get(i.produto_id) ?? Number(i.preco_unitario);
                  return sum + originalPrice * i.quantidade;
                }, 0);
                const subtotalCobrado = calcTotal(itens);
                const descontoPromo = subtotalOriginal - subtotalCobrado;
                const hasPromo = descontoPromo > 0.01;

                return (
                  <>
                    {hasPromo && (
                      <>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Subtotal original</span>
                          <span className="text-muted-foreground line-through">{formatBRL(subtotalOriginal)}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-primary font-medium">Desconto promocional</span>
                          <span className="text-primary font-medium">- {formatBRL(descontoPromo)}</span>
                        </div>
                      </>
                    )}
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="text-foreground font-medium">{formatBRL(subtotalCobrado)}</span>
                    </div>
                    {descontoManual > 0 && (
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-orange-500 font-medium">Desconto manual</span>
                        <span className="text-orange-500 font-medium">- {formatBRL(descontoManual)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-sm font-bold border-t border-border pt-1.5">
                      <span className="text-foreground">Total a cobrar</span>
                      <span className="text-foreground">{formatBRL(saldoRestante)}</span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Aplicar desconto button */}
            <Button
              variant="outline"
              className="w-full h-10 text-sm font-medium rounded-xl gap-2"
              onClick={() => {
                setDescontoTipo("percentual");
                setDescontoInputPct("");
                setDescontoInputValor(0);
                setDescontoModalOpen(true);
              }}
            >
              <Tag className="h-4 w-4" />
              {descontoManual > 0 ? `Desconto: - ${formatBRL(descontoManual)}` : "Aplicar desconto"}
            </Button>
            {descontoManual > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs text-destructive"
                onClick={() => setDescontoManual(0)}
              >
                Remover desconto
              </Button>
            )}

            {!caixaAtivo && (
              <p className="text-xs text-destructive text-center bg-destructive/10 rounded-lg p-2">
                Caixa fechado. Abra o caixa para fechar comandas.
              </p>
            )}
            <Button
              className="w-full h-12 text-base font-semibold rounded-xl"
              onClick={() => { setFecharMenuOpen(false); setFormaPagamento(null); setPagamentoOpen(true); }}
              disabled={displayTotalComDesconto === 0 || !caixaAtivo || fechamentoProgressOpen}
            >
              Pagamento Único
            </Button>
            <Button
              variant="outline"
              className="w-full h-12 text-base font-semibold rounded-xl gap-2"
              onClick={() => { setFecharMenuOpen(false); setDividirOpen(true); }}
              disabled={displayTotalComDesconto === 0 || !caixaAtivo || fechamentoProgressOpen}
            >
              <Scissors className="h-4 w-4" /> Dividir Fechamento
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal desconto manual */}
      <Dialog open={descontoModalOpen} onOpenChange={setDescontoModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">Aplicar Desconto</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Toggle tipo */}
            <div className="flex items-center rounded-xl bg-muted p-1 gap-1">
              <button
                onClick={() => setDescontoTipo("percentual")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  descontoTipo === "percentual"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Percent className="h-4 w-4" /> Percentual
              </button>
              <button
                onClick={() => setDescontoTipo("valor")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  descontoTipo === "valor"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Tag className="h-4 w-4" /> Valor (R$)
              </button>
            </div>

            {descontoTipo === "percentual" ? (
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Percentual de desconto</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={descontoInputPct}
                    onChange={(e) => setDescontoInputPct(e.target.value)}
                    placeholder="Ex: 10"
                    autoFocus
                    className="flex h-12 w-full rounded-2xl border border-border bg-background px-4 py-2 text-sm text-foreground focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all pr-10"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground font-bold">%</span>
                </div>
                {descontoInputPct && (
                  <p className="text-xs text-muted-foreground">
                    Desconto de {formatBRL(displayTotal * (Number(descontoInputPct) / 100))} sobre {formatBRL(displayTotal)}
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Valor do desconto</label>
                <CurrencyInput
                  value={descontoInputValor}
                  onChange={setDescontoInputValor}
                  autoFocus
                />
                {descontoInputValor > displayTotal && (
                  <p className="text-xs text-destructive">O desconto não pode ser maior que o total.</p>
                )}
              </div>
            )}

            <Button
              className="w-full h-12 text-base font-semibold rounded-xl"
              onClick={() => {
                let valor = 0;
                if (descontoTipo === "percentual") {
                  const pct = Number(descontoInputPct);
                  if (!pct || pct <= 0 || pct > 100) { toast.error("Informe um percentual válido (1-100)"); return; }
                  valor = Math.round(displayTotal * (pct / 100) * 100) / 100;
                } else {
                  valor = descontoInputValor;
                  if (valor <= 0) { toast.error("Informe um valor válido"); return; }
                }
                if (valor > displayTotal) { toast.error("Desconto não pode ser maior que o total"); return; }
                setDescontoManual(valor);
                setDescontoModalOpen(false);
                toast.success(`Desconto de ${formatBRL(valor)} aplicado`);
              }}
            >
              Aplicar
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog pagamento */}
      <Dialog open={pagamentoOpen} onOpenChange={setPagamentoOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Forma de Pagamento</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="text-center text-lg font-bold text-foreground">{valorPago > 0 ? "Restante" : "Total"}: {formatBRL(saldoRestante)}</div>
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
            {valorPago === 0 && (
              <Button
                variant="outline"
                className="w-full h-12 gap-2"
                onClick={() => { setPagamentoOpen(false); setFiadoOpen(true); }}
              >
                Fiado
              </Button>
            )}
            <Button
              className="w-full"
              onClick={handleConfirmarPagamento}
              disabled={!formaPagamento || fechamentoProgressOpen}
            >
              Confirmar Pagamento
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

      {/* Dialog comanda vazia */}
      <Dialog open={emptyWarningOpen} onOpenChange={setEmptyWarningOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-lg">Comanda sem itens</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Não é possível salvar uma comanda sem itens e com valor zerado.
          </p>
          <div className="space-y-2 pt-2">
            <Button
              className="w-full h-12 text-base font-semibold rounded-xl"
              onClick={() => { setEmptyWarningOpen(false); }}
            >
              <Plus className="h-4 w-4 mr-2" /> Adicionar Itens
            </Button>
            <Button
              variant="destructive"
              className="w-full h-12 text-base font-semibold rounded-xl"
              onClick={() => { setEmptyWarningOpen(false); handleDeleteComanda(); }}
            >
              Excluir Comanda
            </Button>
          </div>
        </DialogContent>
      </Dialog>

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
              className="flex h-14 w-full rounded-2xl border border-zinc-800 bg-zinc-900 px-4 text-lg text-white placeholder:text-zinc-600 focus:outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400 transition-all"
            />
            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 py-4 text-base font-bold text-white hover:bg-orange-400 transition-colors"
            >
              Confirmar e Salvar
            </button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Fiado */}
      <FiadoModal
        open={fiadoOpen}
        onOpenChange={setFiadoOpen}
        estabelecimentoId={comanda?.estabelecimento_id ?? usuario!.estabelecimento_id}
        comandaId={id!}
        valorTotal={displayTotalComDesconto}
        onSuccess={async () => {
          // Close comanda as fiado (no caixa update)
          setFechamentoForma("fiado");
          const { error } = await (supabase as any).rpc("fechar_comanda", {
            p_comanda_id: id,
            p_forma_pagamento: "fiado",
            p_registrado_por: usuario!.id,
            p_estabelecimento_id: comanda!.estabelecimento_id,
            p_caixa_id: null,
            p_desconto_manual: descontoManual,
          });
          if (error) { toast.error(error.message); return; }
          toast.success("Comanda fechada como fiado!");
          invalidate();
          navigate("/comandas");
        }}
      />

      {/* Modal de progresso do fechamento */}
      <FechamentoProgressModal
        open={fechamentoProgressOpen}
        executeFn={executarFechamento}
        onFinished={handleFechamentoFinished}
      />
    </div>
  );
}
