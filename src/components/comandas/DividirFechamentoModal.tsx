import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Minus, Plus, ArrowLeft, CreditCard, Wallet, QrCode, Banknote, Receipt } from "lucide-react";
import { formatBRL } from "@/utils/format";

type ComandaItem = {
  id: string;
  nome_produto: string;
  preco_unitario: number;
  quantidade: number;
  subtotal: number;
  modo: "aqui" | "viagem";
  observacao_item: string | null;
  quantidade_ja_paga?: number;
};

type Pagamento = {
  id: string;
  valor: number;
  metodo: string;
  criado_em: string;
};

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  comanda: {
    id: string;
    estabelecimento_id: string;
    valor_total: number;
    valor_pago: number;
    status_pagamento: string;
    caixa_id: string | null;
  };
  itens: ComandaItem[];
  pagamentos: Pagamento[];
  usuarioId: string;
  caixaId: string | null;
  onSuccess: () => void;
};

type Tela =
  | "escolha"
  | "dividir_pagamento"
  | "dividir_itens"
  | "confirmar_itens";

const METODOS = [
  { value: "dinheiro", label: "Dinheiro", icon: Banknote },
  { value: "credito", label: "Crédito", icon: CreditCard },
  { value: "debito", label: "Débito", icon: CreditCard },
  { value: "pix", label: "PIX", icon: QrCode },
  { value: "fiado", label: "Fiado", icon: Wallet },
];

const metodoLabel = (m: string) =>
  METODOS.find((x) => x.value === m)?.label ?? m;

export function DividirFechamentoModal({
  open,
  onOpenChange,
  comanda,
  itens,
  pagamentos,
  usuarioId,
  caixaId,
  onSuccess,
}: Props) {
  const [tela, setTela] = useState<Tela>("escolha");
  const [loading, setLoading] = useState(false);

  // Estado para dividir pagamento
  const [valorInput, setValorInput] = useState("");
  const [metodoPagamento, setMetodoPagamento] = useState<string | null>(null);

  // Estado para dividir itens
  type ItemSel = { quantidade: number };
  const [itensSelecionados, setItensSelecionados] = useState<Record<string, ItemSel>>({});
  const [metodoItens, setMetodoItens] = useState<string | null>(null);

  const valorTotal = Number(comanda.valor_total);
  const valorPago = Number(comanda.valor_pago);
  const valorRestante = Math.max(0, valorTotal - valorPago);

  const fechada = comanda.status_pagamento === "quitado" || comanda.status_pagamento === "fechada";

  // Itens com quantidade restante > 0
  const itensRestantes = itens.map((item) => ({
    ...item,
    quantidade_ja_paga: item.quantidade_ja_paga ?? 0,
    quantidade_restante: item.quantidade - (item.quantidade_ja_paga ?? 0),
  })).filter((i) => i.quantidade_restante > 0);

  const subtotalItensSelecionados = Object.entries(itensSelecionados).reduce(
    (acc, [itemId, sel]) => {
      const item = itensRestantes.find((i) => i.id === itemId);
      if (!item) return acc;
      return acc + Number(item.preco_unitario) * sel.quantidade;
    },
    0
  );

  const ajustarItemSelecionado = (itemId: string, delta: number, max: number) => {
    setItensSelecionados((prev) => {
      const atual = prev[itemId]?.quantidade ?? 0;
      const novo = Math.min(max, Math.max(0, atual + delta));
      if (novo === 0) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return { ...prev, [itemId]: { quantidade: novo } };
    });
  };

  const resetar = () => {
    setTela("escolha");
    setValorInput("");
    setMetodoPagamento(null);
    setItensSelecionados({});
    setMetodoItens(null);
  };

  const handleClose = (v: boolean) => {
    if (!v) resetar();
    onOpenChange(v);
  };

  // ── Confirmar pagamento parcial ──────────────────────────────────────────
  const confirmarPagamento = async () => {
    const valor = parseFloat(valorInput.replace(",", "."));
    if (!metodoPagamento) { toast.error("Selecione a forma de pagamento"); return; }
    if (isNaN(valor) || valor <= 0) { toast.error("Informe um valor válido"); return; }
    if (valor > valorRestante + 0.01) { toast.error(`Valor excede o restante (${formatBRL(valorRestante)})`); return; }
    if (!caixaId) { toast.error("Abra o caixa antes de registrar pagamentos"); return; }

    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("registrar_pagamento_comanda", {
        p_comanda_id: comanda.id,
        p_valor: valor,
        p_metodo: metodoPagamento,
        p_registrado_por: usuarioId,
        p_estabelecimento_id: comanda.estabelecimento_id,
        p_itens: null,
      });
      if (error) throw new Error(error.message);
      toast.success("Pagamento registrado!");
      onSuccess();
      if (data?.fechada) {
        handleClose(false);
        toast.success("Comanda quitada e fechada!");
      } else {
        setValorInput("");
        setMetodoPagamento(null);
        setTela("escolha");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  // ── Confirmar pagamento por itens ────────────────────────────────────────
  const confirmarPagamentoItens = async () => {
    if (!metodoItens) { toast.error("Selecione a forma de pagamento"); return; }
    if (Object.keys(itensSelecionados).length === 0) { toast.error("Selecione pelo menos um item"); return; }
    if (!caixaId) { toast.error("Abra o caixa antes de registrar pagamentos"); return; }

    const itensPayload = Object.entries(itensSelecionados).map(([itemId, sel]) => {
      const item = itensRestantes.find((i) => i.id === itemId)!;
      return {
        comanda_item_id: itemId,
        quantidade: sel.quantidade,
        valor_unitario: Number(item.preco_unitario),
        subtotal: Number(item.preco_unitario) * sel.quantidade,
      };
    });

    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("registrar_pagamento_comanda", {
        p_comanda_id: comanda.id,
        p_valor: subtotalItensSelecionados,
        p_metodo: metodoItens,
        p_registrado_por: usuarioId,
        p_estabelecimento_id: comanda.estabelecimento_id,
        p_itens: itensPayload,
      });
      if (error) throw new Error(error.message);
      toast.success("Pagamento de itens registrado!");
      onSuccess();
      if (data?.fechada) {
        handleClose(false);
        toast.success("Comanda quitada e fechada!");
      } else {
        setItensSelecionados({});
        setMetodoItens(null);
        setTela("escolha");
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        {/* ── Cabeçalho com resumo financeiro ─────────────────────── */}
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            Dividir Fechamento
          </DialogTitle>
        </DialogHeader>

        {/* Resumo de valores */}
        <div className="rounded-lg border bg-muted/40 p-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Total da comanda</span>
            <span className="font-semibold">{formatBRL(valorTotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Já pago</span>
            <span className="font-semibold text-primary">{formatBRL(valorPago)}</span>
          </div>
          <div className="flex justify-between border-t pt-1.5">
            <span className="font-medium">Restante</span>
            <span className={`font-bold text-base ${valorRestante > 0 ? "text-destructive" : "text-primary"}`}>
              {formatBRL(valorRestante)}
            </span>
          </div>
          {comanda.status_pagamento === "parcial" && (
            <Badge variant="secondary" className="w-full justify-center mt-1">Pagamento Parcial</Badge>
          )}
          {fechada && (
            <Badge className="w-full justify-center mt-1 bg-primary">Comanda Quitada</Badge>
          )}
        </div>

        {/* Histórico de pagamentos */}
        {pagamentos.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Pagamentos realizados</p>
            <div className="rounded-lg border divide-y">
              {pagamentos.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{metodoLabel(p.metodo)}</span>
                    <span className="text-xs text-muted-foreground">
                      {new Date(p.criado_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  <span className="font-semibold">{formatBRL(Number(p.valor))}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── TELAS ─────────────────────────────────────────────────── */}

        {/* TELA: Escolha */}
        {tela === "escolha" && !fechada && (
          <div className="space-y-3 pt-2">
            <Button
              className="w-full h-14 text-base"
              variant="outline"
              onClick={() => setTela("dividir_pagamento")}
            >
              💰 Dividir Pagamento
            </Button>
            <Button
              className="w-full h-14 text-base"
              variant="outline"
              onClick={() => setTela("dividir_itens")}
              disabled={itensRestantes.length === 0}
            >
              🍽️ Dividir Itens
            </Button>
          </div>
        )}

        {/* TELA: Dividir Pagamento */}
        {tela === "dividir_pagamento" && (
          <div className="space-y-4 pt-2">
            <Button variant="ghost" size="sm" className="gap-1 -ml-2" onClick={() => setTela("escolha")}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>

            <div className="space-y-2">
              <Label>Valor a pagar agora</Label>
              <Input
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                max={valorRestante}
                value={valorInput}
                onChange={(e) => setValorInput(e.target.value)}
                placeholder={`Máx: ${formatBRL(valorRestante)}`}
                autoFocus
              />
              <div className="flex gap-2 flex-wrap">
                {[valorRestante / 2, valorRestante].map((v, i) => (
                  <Button
                    key={i}
                    variant="outline"
                    size="sm"
                    className="text-xs"
                    onClick={() => setValorInput(v.toFixed(2))}
                  >
                    {i === 0 ? "Metade" : "Total"} ({formatBRL(v)})
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <div className="grid grid-cols-2 gap-2">
                {METODOS.map((m) => (
                  <Button
                    key={m.value}
                    variant={metodoPagamento === m.value ? "default" : "outline"}
                    className="h-11"
                    onClick={() => setMetodoPagamento(m.value)}
                  >
                    {m.label}
                  </Button>
                ))}
              </div>
            </div>

            <Button
              className="w-full"
              onClick={confirmarPagamento}
              disabled={loading || !valorInput || !metodoPagamento}
            >
              {loading ? "Registrando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        )}

        {/* TELA: Dividir Itens */}
        {tela === "dividir_itens" && (
          <div className="space-y-4 pt-2">
            <Button variant="ghost" size="sm" className="gap-1 -ml-2" onClick={() => setTela("escolha")}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>

            <p className="text-sm text-muted-foreground">Selecione os itens que serão pagos agora:</p>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {itensRestantes.map((item) => {
                const selQty = itensSelecionados[item.id]?.quantidade ?? 0;
                return (
                  <div key={item.id} className="flex items-center gap-2 rounded-lg border p-2.5">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.nome_produto}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBRL(Number(item.preco_unitario))} × restante: {item.quantidade_restante}
                        {item.quantidade_ja_paga > 0 && (
                          <span className="ml-1 text-primary">(já pago: {item.quantidade_ja_paga})</span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => ajustarItemSelecionado(item.id, -1, item.quantidade_restante)}
                        disabled={selQty === 0}
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-6 text-center text-sm font-bold">{selQty}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => ajustarItemSelecionado(item.id, 1, item.quantidade_restante)}
                        disabled={selQty >= item.quantidade_restante}
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>

            {subtotalItensSelecionados > 0 && (
              <div className="rounded-lg bg-primary/10 border border-primary/20 p-3 flex justify-between items-center">
                <span className="text-sm font-medium">Subtotal selecionado</span>
                <span className="text-lg font-bold text-primary">{formatBRL(subtotalItensSelecionados)}</span>
              </div>
            )}

            <Button
              className="w-full"
              onClick={() => setTela("confirmar_itens")}
              disabled={Object.keys(itensSelecionados).length === 0}
            >
              Pagar Itens Selecionados →
            </Button>
          </div>
        )}

        {/* TELA: Confirmar pagamento de itens */}
        {tela === "confirmar_itens" && (
          <div className="space-y-4 pt-2">
            <Button variant="ghost" size="sm" className="gap-1 -ml-2" onClick={() => setTela("dividir_itens")}>
              <ArrowLeft className="h-4 w-4" /> Voltar
            </Button>

            <div className="rounded-lg border divide-y text-sm">
              {Object.entries(itensSelecionados).map(([itemId, sel]) => {
                const item = itensRestantes.find((i) => i.id === itemId);
                if (!item) return null;
                return (
                  <div key={itemId} className="flex justify-between items-center px-3 py-2">
                    <span className="truncate mr-2">{item.nome_produto} ×{sel.quantidade}</span>
                    <span className="font-medium shrink-0">
                      {formatBRL(Number(item.preco_unitario) * sel.quantidade)}
                    </span>
                  </div>
                );
              })}
              <div className="flex justify-between items-center px-3 py-2 font-bold bg-muted/30">
                <span>Total</span>
                <span>{formatBRL(subtotalItensSelecionados)}</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <div className="grid grid-cols-2 gap-2">
                {METODOS.map((m) => (
                  <Button
                    key={m.value}
                    variant={metodoItens === m.value ? "default" : "outline"}
                    className="h-11"
                    onClick={() => setMetodoItens(m.value)}
                  >
                    {m.label}
                  </Button>
                ))}
              </div>
            </div>

            <Button
              className="w-full"
              onClick={confirmarPagamentoItens}
              disabled={loading || !metodoItens}
            >
              {loading ? "Registrando..." : "Confirmar Pagamento"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
