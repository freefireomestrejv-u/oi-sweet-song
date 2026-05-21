import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { CurrencyInput } from "@/components/ui/currency-input";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";
import { ArrowLeft, Search, User, ChevronRight, CheckCircle, Clock, Banknote, CreditCard, Smartphone, Wallet, Plus, Check, Share2, FileText } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { ComprovanteExtrato, ComprovanteIndividual } from "@/components/fiado/FiadoComprovante";

type FiadoCliente = {
  id: string;
  nome: string;
  criado_em: string;
  total_aberto: number;
  qtd_abertas: number;
  qtd_total: number;
};

type ComandaItem = {
  nome_produto: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
};

type FiadoComanda = {
  id: string;
  comanda_id: string;
  valor_original: number;
  valor_pago: number;
  status: string;
  criado_em: string;
  quitado_em: string | null;
  comanda_numero?: number;
  itens?: ComandaItem[];
};

export default function Fiado() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const { data: caixaAtivo } = useCaixaAtivo();
  const queryClient = useQueryClient();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const [searchQuery, setSearchQuery] = useState("");
  const [clienteSelecionado, setClienteSelecionado] = useState<FiadoCliente | null>(null);
  const [pagamentoModal, setPagamentoModal] = useState<FiadoComanda | null>(null);
  const [pagamentoTipo, setPagamentoTipo] = useState<"completo" | "parcial">("completo");
  const [formaPagamento, setFormaPagamento] = useState<string | null>(null);
  const [valorParcial, setValorParcial] = useState(0);
  const [loading, setLoading] = useState(false);

  // Novo fiado state
  const [novoFiadoOpen, setNovoFiadoOpen] = useState(false);
  const [novoStep, setNovoStep] = useState<"pergunta" | "novo" | "existente" | "valor">("pergunta");
  const [novoNomeCliente, setNovoNomeCliente] = useState("");
  const [novoClienteId, setNovoClienteId] = useState<string | null>(null);
  const [novoValor, setNovoValor] = useState(0);
  const [novoLoading, setNovoLoading] = useState(false);

  // Comprovante state
  const [showExtrato, setShowExtrato] = useState(false);
  const [comprovanteComanda, setComprovanteComanda] = useState<FiadoComanda | null>(null);

  // Get establishment name
  const { data: nomeEstabelecimento } = useQuery({
    queryKey: ["estab-nome", estabId],
    queryFn: async () => {
      if (!estabId) return "Estabelecimento";
      const { data } = await supabase.from("estabelecimentos").select("nome").eq("id", estabId).single();
      return data?.nome ?? "Estabelecimento";
    },
    enabled: !!estabId,
  });

  // Fetch clientes with aggregated data
  const { data: clientes = [], isLoading } = useQuery({
    queryKey: ["fiado-clientes", estabId],
    queryFn: async () => {
      if (!estabId) return [];
      const { data: clientesData } = await (supabase as any)
        .from("fiado_clientes")
        .select("id, nome, criado_em")
        .eq("estabelecimento_id", estabId)
        .order("nome");

      if (!clientesData?.length) return [];

      const { data: comandasData } = await (supabase as any)
        .from("fiado_comandas")
        .select("id, cliente_id, valor_original, valor_pago, status")
        .eq("estabelecimento_id", estabId);

      return (clientesData as any[]).map((c: any) => {
        const comandas = (comandasData ?? []).filter((fc: any) => fc.cliente_id === c.id);
        const abertas = comandas.filter((fc: any) => fc.status === "pendente");
        return {
          ...c,
          total_aberto: abertas.reduce((sum: number, fc: any) => sum + (Number(fc.valor_original) - Number(fc.valor_pago)), 0),
          qtd_abertas: abertas.length,
          qtd_total: comandas.length,
        } as FiadoCliente;
      });
    },
    enabled: !!estabId,
  });

  // Fetch comandas for selected client
  const { data: comandasCliente = [] } = useQuery({
    queryKey: ["fiado-comandas", clienteSelecionado?.id],
    queryFn: async () => {
      if (!clienteSelecionado) return [];
      const { data } = await (supabase as any)
        .from("fiado_comandas")
        .select("id, comanda_id, valor_original, valor_pago, status, criado_em, quitado_em")
        .eq("cliente_id", clienteSelecionado.id)
        .order("criado_em", { ascending: false });

      if (!data?.length) return [];

      // Fetch comanda numbers and items
      const ids = data.filter((d: any) => d.comanda_id).map((d: any) => d.comanda_id);
      const [{ data: comandas }, { data: itensData }] = ids.length > 0
        ? await Promise.all([
            supabase.from("comandas").select("id, numero").in("id", ids),
            supabase.from("comanda_itens").select("comanda_id, nome_produto, quantidade, preco_unitario, subtotal").in("comanda_id", ids),
          ])
        : [{ data: [] }, { data: [] }];

      return data.map((d: any) => ({
        ...d,
        comanda_numero: comandas?.find((c: any) => c.id === d.comanda_id)?.numero,
        itens: (itensData ?? []).filter((it: any) => it.comanda_id === d.comanda_id),
      })) as FiadoComanda[];
    },
    enabled: !!clienteSelecionado,
  });

  // Real-time subscription for fiado tables
  useEffect(() => {
    if (!estabId) return;

    const channel = supabase
      .channel("fiado-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "fiado_clientes", filter: `estabelecimento_id=eq.${estabId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["fiado-clientes", estabId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "fiado_comandas", filter: `estabelecimento_id=eq.${estabId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["fiado-clientes", estabId] });
        queryClient.invalidateQueries({ queryKey: ["fiado-comandas"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "fiado_pagamentos", filter: `estabelecimento_id=eq.${estabId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["fiado-clientes", estabId] });
        queryClient.invalidateQueries({ queryKey: ["fiado-comandas"] });
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [estabId, queryClient]);

  const filteredClientes = useMemo(() => {
    if (!searchQuery) return clientes;
    const q = searchQuery.toLowerCase();
    return clientes.filter((c: FiadoCliente) => c.nome.toLowerCase().includes(q));
  }, [clientes, searchQuery]);

  const handlePagar = async () => {
    if (!pagamentoModal || !formaPagamento || !estabId) return;

    const saldoDevedor = Number(pagamentoModal.valor_original) - Number(pagamentoModal.valor_pago);
    const valor = pagamentoTipo === "completo" ? saldoDevedor : valorParcial;

    if (valor <= 0) { toast.error("Valor inválido"); return; }
    if (valor > saldoDevedor + 0.01) { toast.error("Valor excede o saldo devedor"); return; }

    setLoading(true);
    try {
      const { data, error } = await (supabase as any).rpc("pagar_fiado", {
        p_fiado_comanda_id: pagamentoModal.id,
        p_valor: valor,
        p_forma_pagamento: formaPagamento,
        p_estabelecimento_id: estabId,
        p_caixa_id: caixaAtivo?.id ?? null,
      });

      if (error) throw error;

      toast.success(
        data.status === "quitado"
          ? "Fiado quitado com sucesso!"
          : `Pagamento de ${formatBRL(valor)} registrado. Saldo restante: ${formatBRL(data.saldo_restante)}`
      );

      setPagamentoModal(null);
      setFormaPagamento(null);
      setValorParcial(0);
      queryClient.invalidateQueries({ queryKey: ["fiado-clientes"] });
      queryClient.invalidateQueries({ queryKey: ["fiado-comandas"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar pagamento");
    } finally {
      setLoading(false);
    }
  };

  // Novo fiado handlers
  const handleOpenNovoFiado = () => {
    setNovoFiadoOpen(true);
    setNovoStep("pergunta");
    setNovoNomeCliente("");
    setNovoClienteId(null);
    setNovoValor(0);
  };

  const handleCriarNovoFiado = async () => {
    if (!estabId || novoValor <= 0) return;
    setNovoLoading(true);
    try {
      let clienteId = novoClienteId;

      // Create new client if needed
      if (!clienteId) {
        if (!novoNomeCliente.trim()) { toast.error("Informe o nome do cliente"); setNovoLoading(false); return; }
        const { data, error } = await (supabase as any)
          .from("fiado_clientes")
          .insert({ estabelecimento_id: estabId, nome: novoNomeCliente.trim() })
          .select()
          .single();
        if (error) throw error;
        clienteId = data.id;
      }

      // Create fiado_comanda (without comanda_id)
      const { error } = await (supabase as any)
        .from("fiado_comandas")
        .insert({
          estabelecimento_id: estabId,
          cliente_id: clienteId,
          comanda_id: null,
          valor_original: novoValor,
          valor_pago: 0,
          status: "pendente",
        });

      if (error) throw error;

      toast.success("Fiado registrado com sucesso!");
      setNovoFiadoOpen(false);
      queryClient.invalidateQueries({ queryKey: ["fiado-clientes"] });
      queryClient.invalidateQueries({ queryKey: ["fiado-comandas"] });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar fiado");
    } finally {
      setNovoLoading(false);
    }
  };

  const formasPagamento = [
    { value: "dinheiro", label: "Dinheiro", icon: Banknote },
    { value: "credito", label: "Crédito", icon: CreditCard },
    { value: "debito", label: "Débito", icon: Wallet },
    { value: "pix", label: "PIX", icon: Smartphone },
  ];

  // Detail view for a specific client
  if (clienteSelecionado) {
    const abertas = comandasCliente.filter((c) => c.status === "pendente");
    const quitadas = comandasCliente.filter((c) => c.status === "quitado");

    return (
      <div className="p-4 space-y-4 max-w-2xl mx-auto">
        <button onClick={() => setClienteSelecionado(null)} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </button>

        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">{clienteSelecionado.nome}</h1>
            <p className="text-sm text-muted-foreground">
              {clienteSelecionado.total_aberto > 0
                ? `Total em aberto: ${formatBRL(clienteSelecionado.total_aberto)}`
                : "Tudo quitado"
              }
            </p>
          </div>
          <Button variant="outline" size="sm" className="gap-2 rounded-xl" onClick={() => setShowExtrato(true)}>
            <Share2 className="h-4 w-4" />
            Extrato
          </Button>
        </div>

        {abertas.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Em aberto</h2>
            {abertas.map((fc) => {
              const saldo = Number(fc.valor_original) - Number(fc.valor_pago);
              return (
                <Card key={fc.id} className="border-border">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-foreground">
                          {fc.comanda_numero ? `Comanda #${fc.comanda_numero}` : "Registro manual"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {format(new Date(fc.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-bold text-foreground">{formatBRL(saldo)}</p>
                        {Number(fc.valor_pago) > 0 && (
                          <p className="text-[10px] text-muted-foreground">
                            Pago: {formatBRL(Number(fc.valor_pago))} de {formatBRL(Number(fc.valor_original))}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        className="flex-1 rounded-xl"
                        onClick={() => { setPagamentoTipo("completo"); setPagamentoModal(fc); setFormaPagamento(null); }}
                      >
                        Pagar tudo
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 rounded-xl"
                        onClick={() => { setPagamentoTipo("parcial"); setValorParcial(0); setPagamentoModal(fc); setFormaPagamento(null); }}
                      >
                        Pagar parcial
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="rounded-xl shrink-0"
                        onClick={() => setComprovanteComanda(fc)}
                      >
                        <FileText className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {quitadas.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-muted-foreground uppercase tracking-wider">Quitados</h2>
            {quitadas.map((fc) => (
              <Card key={fc.id} className="border-border opacity-70">
                <CardContent className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {fc.comanda_numero ? `Comanda #${fc.comanda_numero}` : "Registro manual"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(fc.criado_em), "dd/MM/yyyy", { locale: ptBR })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setComprovanteComanda(fc); }}>
                      <FileText className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-sm text-muted-foreground">{formatBRL(Number(fc.valor_original))}</span>
                    <CheckCircle className="h-4 w-4 text-primary" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Payment Modal */}
        <Dialog open={!!pagamentoModal} onOpenChange={() => setPagamentoModal(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>
                {pagamentoTipo === "completo" ? "Pagamento Completo" : "Pagamento Parcial"}
              </DialogTitle>
            </DialogHeader>
            {pagamentoModal && (
              <div className="space-y-4">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">
                    {pagamentoModal.comanda_numero ? `Comanda #${pagamentoModal.comanda_numero}` : "Registro manual"}
                  </p>
                  <p className="text-2xl font-bold text-foreground">
                    {pagamentoTipo === "completo"
                      ? formatBRL(Number(pagamentoModal.valor_original) - Number(pagamentoModal.valor_pago))
                      : formatBRL(valorParcial)
                    }
                  </p>
                </div>

                {pagamentoTipo === "parcial" && (
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Saldo devedor: {formatBRL(Number(pagamentoModal.valor_original) - Number(pagamentoModal.valor_pago))}
                    </p>
                    <CurrencyInput
                      value={valorParcial}
                      onChange={setValorParcial}
                      placeholder="Valor a pagar"
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {formasPagamento.map((f) => (
                    <Button
                      key={f.value}
                      variant={formaPagamento === f.value ? "default" : "outline"}
                      className="h-12 gap-2"
                      onClick={() => setFormaPagamento(f.value)}
                    >
                      <f.icon className="h-4 w-4" />
                      {f.label}
                    </Button>
                  ))}
                </div>

                {!caixaAtivo && (
                  <p className="text-xs text-destructive text-center bg-destructive/10 rounded-lg p-2">
                    Caixa fechado. O pagamento será registrado, mas não contabilizado no caixa.
                  </p>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setPagamentoModal(null)}>Cancelar</Button>
              <Button
                onClick={handlePagar}
                disabled={!formaPagamento || loading || (pagamentoTipo === "parcial" && valorParcial <= 0)}
              >
                {loading ? "Registrando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Comprovante Extrato */}
        <ComprovanteExtrato
          open={showExtrato}
          onClose={() => setShowExtrato(false)}
          nomeCliente={clienteSelecionado.nome}
          nomeEstabelecimento={nomeEstabelecimento ?? "Estabelecimento"}
          comandas={comandasCliente}
          clienteId={clienteSelecionado.id}
          shareBaseUrl={window.location.origin}
        />

        {/* Comprovante Individual */}
        {comprovanteComanda && (
          <ComprovanteIndividual
            open={!!comprovanteComanda}
            onClose={() => setComprovanteComanda(null)}
            nomeCliente={clienteSelecionado.nome}
            nomeEstabelecimento={nomeEstabelecimento ?? "Estabelecimento"}
            comanda={comprovanteComanda}
          />
        )}
      </div>
    );
  }

  // Main list view
  return (
    <div className="p-4 space-y-4 max-w-2xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Fiado</h1>
          <p className="text-sm text-muted-foreground">Gerencie os fiados dos seus clientes</p>
        </div>
        <Button onClick={handleOpenNovoFiado} className="gap-2 rounded-xl">
          <Plus className="h-4 w-4" />
          Novo
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar cliente..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="text-center text-muted-foreground py-12">Carregando...</div>
      ) : filteredClientes.length === 0 ? (
        <div className="text-center text-muted-foreground py-12">
          <User className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-medium">Nenhum cliente com fiado</p>
          <p className="text-xs mt-1">Clique em "Novo" para registrar um fiado.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filteredClientes.map((cliente: FiadoCliente) => (
            <Card
              key={cliente.id}
              className="border-border cursor-pointer hover:bg-accent/50 transition-colors"
              onClick={() => setClienteSelecionado(cliente)}
            >
              <CardContent className="p-4 flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold shrink-0">
                  {cliente.nome.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-foreground truncate">{cliente.nome}</p>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{cliente.qtd_abertas} {cliente.qtd_abertas === 1 ? "comanda" : "comandas"} em aberto</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {cliente.total_aberto > 0 ? (
                    <Badge variant="destructive" className="text-xs font-bold">
                      {formatBRL(cliente.total_aberto)}
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="text-xs">
                      <CheckCircle className="h-3 w-3 mr-1" /> Quitado
                    </Badge>
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Novo Fiado Modal */}
      <Dialog open={novoFiadoOpen} onOpenChange={setNovoFiadoOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Novo Fiado</DialogTitle>
          </DialogHeader>

          {novoStep === "pergunta" && (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground text-center">
                Este cliente já tem histórico de fiado?
              </p>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  className="h-20 flex-col gap-2 rounded-xl"
                  onClick={() => setNovoStep("novo")}
                >
                  <Plus className="h-5 w-5" />
                  <span className="text-sm">Não, é novo</span>
                </Button>
                <Button
                  variant="outline"
                  className="h-20 flex-col gap-2 rounded-xl"
                  onClick={() => {
                    if (clientes.length === 0) {
                      toast.info("Nenhum cliente cadastrado. Crie um novo.");
                      setNovoStep("novo");
                    } else {
                      setNovoStep("existente");
                    }
                  }}
                >
                  <User className="h-5 w-5" />
                  <span className="text-sm">Sim, já existe</span>
                </Button>
              </div>
            </div>
          )}

          {novoStep === "novo" && (
            <div className="space-y-4 py-2">
              <Input
                placeholder="Nome do cliente"
                value={novoNomeCliente}
                onChange={(e) => setNovoNomeCliente(e.target.value)}
                autoFocus
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setNovoStep("pergunta")}>Voltar</Button>
                <Button
                  onClick={() => { if (novoNomeCliente.trim()) { setNovoClienteId(null); setNovoStep("valor"); } }}
                  disabled={!novoNomeCliente.trim()}
                >
                  Próximo
                </Button>
              </DialogFooter>
            </div>
          )}

          {novoStep === "existente" && (
            <div className="space-y-4 py-2">
              <div className="max-h-60 overflow-y-auto space-y-1">
                {clientes.map((c: FiadoCliente) => (
                  <button
                    key={c.id}
                    onClick={() => setNovoClienteId(c.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors",
                      novoClienteId === c.id
                        ? "bg-primary/10 border border-primary/30"
                        : "hover:bg-accent border border-transparent"
                    )}
                  >
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                      {c.nome.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm font-medium text-foreground flex-1">{c.nome}</span>
                    {novoClienteId === c.id && <Check className="h-4 w-4 text-primary" />}
                  </button>
                ))}
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setNovoStep("pergunta")}>Voltar</Button>
                <Button
                  onClick={() => { if (novoClienteId) setNovoStep("valor"); }}
                  disabled={!novoClienteId}
                >
                  Próximo
                </Button>
              </DialogFooter>
            </div>
          )}

          {novoStep === "valor" && (
            <div className="space-y-4 py-2">
              <p className="text-sm text-muted-foreground text-center">
                Qual o valor do fiado?
              </p>
              <CurrencyInput
                value={novoValor}
                onChange={setNovoValor}
                placeholder="Valor do fiado"
              />
              <DialogFooter>
                <Button variant="outline" onClick={() => setNovoStep(novoClienteId ? "existente" : "novo")}>Voltar</Button>
                <Button
                  onClick={handleCriarNovoFiado}
                  disabled={novoValor <= 0 || novoLoading}
                >
                  {novoLoading ? "Registrando..." : "Confirmar"}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
