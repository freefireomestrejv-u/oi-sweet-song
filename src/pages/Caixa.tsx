import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { toast } from "sonner";
import { ArrowLeft, Lock, Unlock, DollarSign, CreditCard, Smartphone, Banknote, History, TrendingUp, TrendingDown, Minus as MinusIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

function fmt(val: number) {
  return `R$ ${Number(val).toFixed(2)}`;
}

export default function Caixa() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();
  const { data: caixa, isLoading: loadingCaixa } = useCaixaAtivo();

  // Abertura de caixa
  const [abrirOpen, setAbrirOpen] = useState(false);
  const [valorInicial, setValorInicial] = useState("");

  // Fechamento
  const [fecharOpen, setFecharOpen] = useState(false);
  const [valorContado, setValorContado] = useState("");

  // Nome de quem abriu
  const { data: nomeAbertura } = useQuery<string | null>({
    queryKey: ["usuario-nome", caixa?.aberto_por],
    enabled: !!caixa?.aberto_por,
    queryFn: async () => {
      const { data } = await supabase
        .from("usuarios")
        .select("nome")
        .eq("id", caixa!.aberto_por)
        .single();
      return data?.nome ?? null;
    },
  });

  // Histórico de caixas fechados
  const { data: historico = [] } = useQuery({
    queryKey: ["caixas-historico", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("caixas" as any)
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("status", "fechado")
        .order("fechado_em", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data as any[];
    },
  });

  // Mapa de nomes de usuários para o histórico
  const { data: usuariosMap } = useQuery<Map<string, string>>({
    queryKey: ["usuarios-map", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome")
        .eq("estabelecimento_id", usuario!.estabelecimento_id);
      if (error) throw error;
      return new Map((data ?? []).map((u: any) => [u.id, u.nome]));
    },
  });

  // Realtime: atualiza caixa em tempo real
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;
    const channel = supabase
      .channel("caixa-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "caixas", filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["caixa-ativo", usuario.estabelecimento_id] });
        queryClient.invalidateQueries({ queryKey: ["caixas-historico", usuario.estabelecimento_id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [usuario?.estabelecimento_id, queryClient]);

  // Mutation: abrir caixa
  const abrirMutation = useMutation({
    mutationFn: async (valor: number) => {
      const { error } = await supabase
        .from("caixas" as any)
        .insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          aberto_por: usuario!.id,
          valor_inicial: valor,
          status: "aberto",
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo"] });
      toast.success("Caixa aberto com sucesso!");
      setAbrirOpen(false);
      setValorInicial("");
    },
    onError: (e: Error) => {
      if (e.message.includes("unique") || e.message.includes("idx_caixas_um_aberto")) {
        toast.error("Já existe um caixa aberto para este estabelecimento.");
      } else {
        toast.error(e.message);
      }
    },
  });

  // Mutation: fechar caixa
  const fecharMutation = useMutation({
    mutationFn: async ({ caixaId, contado }: { caixaId: string; contado: number }) => {
      const esperado = Number(caixa!.valor_inicial) + Number(caixa!.total_dinheiro);
      const diferenca = contado - esperado;
      const { error } = await supabase
        .from("caixas" as any)
        .update({
          status: "fechado",
          fechado_por: usuario!.id,
          fechado_em: new Date().toISOString(),
          valor_contado_dinheiro: contado,
          diferenca_dinheiro: diferenca,
        })
        .eq("id", caixaId)
        .eq("status", "aberto");
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["caixa-ativo"] });
      toast.success("Caixa fechado com sucesso!");
      setFecharOpen(false);
      setValorContado("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleAbrir = () => {
    const v = parseFloat(valorInicial.replace(",", "."));
    if (isNaN(v) || v < 0) { toast.error("Informe um valor inicial válido"); return; }
    abrirMutation.mutate(v);
  };

  const handleFechar = () => {
    if (!caixa) return;
    const v = parseFloat(valorContado.replace(",", "."));
    if (isNaN(v) || v < 0) { toast.error("Informe o valor contado válido"); return; }
    fecharMutation.mutate({ caixaId: caixa.id, contado: v });
  };

  const esperadoDinheiro = caixa ? Number(caixa.valor_inicial) + Number(caixa.total_dinheiro) : 0;
  const contadoNum = parseFloat(valorContado.replace(",", "."));
  const diferencaPreview = !isNaN(contadoNum) ? contadoNum - esperadoDinheiro : null;

  if (loading || loadingCaixa) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Caixa</h1>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {!caixa ? (
          /* ─── SEM CAIXA ABERTO ─── */
          <Card>
            <CardContent className="flex flex-col items-center gap-6 py-12">
              <div className="rounded-full bg-muted p-6">
                <Lock className="h-10 w-10 text-muted-foreground" />
              </div>
              <div className="text-center">
                <h2 className="text-xl font-semibold text-foreground">Caixa Fechado</h2>
                <p className="text-sm text-muted-foreground mt-1">Abra o caixa para começar a registrar vendas.</p>
              </div>
              <Button size="lg" onClick={() => setAbrirOpen(true)}>
                <Unlock className="h-4 w-4 mr-2" /> Abrir Caixa
              </Button>
            </CardContent>
          </Card>
        ) : (
          /* ─── CAIXA ABERTO ─── */
          <>
            {/* Cabeçalho do caixa */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-semibold flex items-center gap-2">
                    <Unlock className="h-4 w-4 text-primary" />
                    Caixa Aberto
                  </CardTitle>
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(caixa.aberto_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Aberto por</span>
                  <span className="font-medium text-foreground">{nomeAbertura ?? "—"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Valor inicial</span>
                  <span className="font-medium text-foreground">{fmt(caixa.valor_inicial)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Totais por forma de pagamento */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Vendas Acumuladas</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                  <Banknote className="h-5 w-5 text-primary" />
                    <div>
                      <p className="text-xs text-muted-foreground">Dinheiro</p>
                      <p className="font-semibold text-foreground">{fmt(caixa.total_dinheiro)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <CreditCard className="h-5 w-5 text-primary" />
                    <div>
                      <p className="text-xs text-muted-foreground">Crédito</p>
                      <p className="font-semibold text-foreground">{fmt(caixa.total_credito)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <CreditCard className="h-5 w-5 text-secondary-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">Débito</p>
                      <p className="font-semibold text-foreground">{fmt(caixa.total_debito)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 rounded-lg border p-3">
                    <Smartphone className="h-5 w-5 text-accent-foreground" />
                    <div>
                      <p className="text-xs text-muted-foreground">PIX</p>
                      <p className="font-semibold text-foreground">{fmt(caixa.total_pix)}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground flex items-center gap-1">
                    <DollarSign className="h-4 w-4" /> Total Geral
                  </span>
                  <span className="text-xl font-bold text-foreground">{fmt(caixa.total_geral)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Botão fechar */}
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => { setValorContado(""); setFecharOpen(true); }}
            >
              <Lock className="h-4 w-4 mr-2" /> Fechar Caixa
            </Button>
          </>
        )}

        {/* ─── HISTÓRICO DE CAIXAS FECHADOS ─── */}
        {historico.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <History className="h-4 w-4" /> Histórico de Caixas Fechados
            </h2>
            {historico.map((h) => {
              const dif = Number(h.diferenca_dinheiro ?? 0);
              const esperado = Number(h.valor_inicial) + Number(h.total_dinheiro);
              return (
                <Card key={h.id} className="text-sm">
                  <CardHeader className="pb-2 pt-4 px-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                        <span className="font-semibold text-foreground">
                          {h.fechado_em ? format(new Date(h.fechado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR }) : "—"}
                        </span>
                      </div>
                      {dif === 0 ? (
                        <Badge variant="secondary" className="flex items-center gap-1">
                          <MinusIcon className="h-3 w-3" /> Conferido
                        </Badge>
                      ) : dif > 0 ? (
                        <Badge variant="outline" className="flex items-center gap-1 border-primary text-primary">
                          <TrendingUp className="h-3 w-3" /> +{fmt(dif)}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="flex items-center gap-1">
                          <TrendingDown className="h-3 w-3" /> {fmt(dif)}
                        </Badge>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="px-4 pb-4 space-y-3">
                    {/* Responsáveis */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <span className="text-muted-foreground">Aberto por</span>
                      <span className="text-right font-medium text-foreground">{usuariosMap?.get(h.aberto_por) ?? "—"}</span>
                      <span className="text-muted-foreground">Abertura</span>
                      <span className="text-right text-foreground">{format(new Date(h.aberto_em), "dd/MM HH:mm", { locale: ptBR })}</span>
                      <span className="text-muted-foreground">Fechado por</span>
                      <span className="text-right font-medium text-foreground">{h.fechado_por ? (usuariosMap?.get(h.fechado_por) ?? "—") : "—"}</span>
                    </div>

                    <Separator />

                    {/* Totais */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <span className="text-muted-foreground">Fundo inicial</span>
                      <span className="text-right font-medium text-foreground">{fmt(h.valor_inicial)}</span>
                      <span className="text-muted-foreground">Dinheiro</span>
                      <span className="text-right text-foreground">{fmt(h.total_dinheiro)}</span>
                      <span className="text-muted-foreground">Crédito</span>
                      <span className="text-right text-foreground">{fmt(h.total_credito)}</span>
                      <span className="text-muted-foreground">Débito</span>
                      <span className="text-right text-foreground">{fmt(h.total_debito)}</span>
                      <span className="text-muted-foreground">PIX</span>
                      <span className="text-right text-foreground">{fmt(h.total_pix)}</span>
                      <span className="text-muted-foreground font-semibold">Total Geral</span>
                      <span className="text-right font-bold text-foreground">{fmt(h.total_geral)}</span>
                    </div>

                    <Separator />

                    {/* Conferência de dinheiro */}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                      <span className="text-muted-foreground">Esperado em caixa</span>
                      <span className="text-right font-medium text-foreground">{fmt(esperado)}</span>
                      <span className="text-muted-foreground">Valor contado</span>
                      <span className="text-right text-foreground">{h.valor_contado_dinheiro != null ? fmt(h.valor_contado_dinheiro) : "—"}</span>
                      <span className="text-muted-foreground font-semibold">Diferença</span>
                      <span className={`text-right font-bold ${dif < 0 ? "text-destructive" : dif > 0 ? "text-primary" : "text-foreground"}`}>
                        {dif >= 0 ? "+" : ""}{fmt(dif)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal: abrir caixa */}
      <Dialog open={abrirOpen} onOpenChange={setAbrirOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Abrir Caixa</DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleAbrir(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>Valor inicial em caixa (R$)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                value={valorInicial}
                onChange={(e) => setValorInicial(e.target.value)}
                autoFocus
                required
              />
              <p className="text-xs text-muted-foreground">Informe o troco / fundo de caixa disponível.</p>
            </div>
            <Button type="submit" className="w-full" disabled={abrirMutation.isPending}>
              {abrirMutation.isPending ? "Abrindo..." : "Confirmar Abertura"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal: fechar caixa */}
      <Dialog open={fecharOpen} onOpenChange={setFecharOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Fechar Caixa — Conferência</DialogTitle>
          </DialogHeader>
          {caixa && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Fundo inicial</span>
                  <span className="font-medium">{fmt(caixa.valor_inicial)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Vendas em dinheiro</span>
                  <span className="font-medium">{fmt(caixa.total_dinheiro)}</span>
                </div>
                <Separator />
                <div className="flex justify-between font-semibold">
                  <span>Esperado em dinheiro</span>
                  <span>{fmt(esperadoDinheiro)}</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Valor contado em dinheiro (R$)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="0,00"
                  value={valorContado}
                  onChange={(e) => setValorContado(e.target.value)}
                  autoFocus
                />
              </div>

              {diferencaPreview !== null && (
                <div className={`rounded-lg border p-3 text-sm ${diferencaPreview < 0 ? "border-destructive bg-destructive/5" : "border-primary bg-primary/5"}`}>
                  <div className="flex justify-between font-semibold">
                    <span>Diferença</span>
                    <span className={diferencaPreview < 0 ? "text-destructive" : "text-primary"}>
                      {diferencaPreview >= 0 ? "+" : ""}{fmt(diferencaPreview)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {diferencaPreview < 0 ? "Falta dinheiro no caixa." : diferencaPreview > 0 ? "Sobra dinheiro no caixa." : "Caixa conferido!"}
                  </p>
                </div>
              )}

              <div className="space-y-2 text-sm">
                <p className="text-muted-foreground font-medium">Resumo de vendas:</p>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span className="text-muted-foreground">Crédito</span><span className="text-right">{fmt(caixa.total_credito)}</span>
                  <span className="text-muted-foreground">Débito</span><span className="text-right">{fmt(caixa.total_debito)}</span>
                  <span className="text-muted-foreground">PIX</span><span className="text-right">{fmt(caixa.total_pix)}</span>
                  <span className="text-muted-foreground font-semibold">Total Geral</span><span className="text-right font-semibold">{fmt(caixa.total_geral)}</span>
                </div>
              </div>

              <Button
                className="w-full"
                variant="destructive"
                onClick={handleFechar}
                disabled={fecharMutation.isPending || !valorContado}
              >
                {fecharMutation.isPending ? "Fechando..." : "Confirmar Fechamento"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
