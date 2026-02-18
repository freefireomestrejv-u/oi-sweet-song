import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AbaPerdasEstoque } from "@/components/perdas/AbaPerdasEstoque";
import { toast } from "sonner";
import { ArrowLeft, Package, AlertTriangle, CheckCircle, XCircle, SlidersHorizontal } from "lucide-react";

type ProdutoEstoque = {
  id: string;
  nome: string;
  controla_estoque: boolean;
  estoque_minimo: number;
  estoque: { quantidade_atual: number } | null;
};

type AjusteMode = "definir" | "adicionar" | "subtrair";

export default function Estoque() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const [ajusteOpen, setAjusteOpen] = useState(false);
  const [produtoSel, setProdutoSel] = useState<ProdutoEstoque | null>(null);
  const [modo, setModo] = useState<AjusteMode>("definir");
  const [valor, setValor] = useState("");

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["estoque-produtos"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("id, nome, controla_estoque, estoque_minimo, estoque(quantidade_atual)")
        .eq("controla_estoque", true)
        .eq("ativo", true)
        .order("nome");
      if (error) throw error;
      return data as ProdutoEstoque[];
    },
  });

  const ajusteMutation = useMutation({
    mutationFn: async () => {
      if (!produtoSel) return;
      const qtdAtual = produtoSel.estoque?.quantidade_atual ?? 0;
      const v = parseInt(valor, 10);
      if (isNaN(v) || v < 0) throw new Error("Informe um valor válido (≥ 0)");

      let novaQtd: number;
      if (modo === "definir") {
        novaQtd = v;
      } else if (modo === "adicionar") {
        novaQtd = qtdAtual + v;
      } else {
        novaQtd = qtdAtual - v;
        if (novaQtd < 0) throw new Error("Não é permitido deixar o estoque negativo");
      }

      const { error } = await supabase.from("movimentacoes_estoque").insert({
        produto_id: produtoSel.id,
        tipo: "ajuste",
        quantidade: novaQtd,
        usuario_id: usuario!.id,
        observacao: `Ajuste manual — ${modo} → ${novaQtd}`,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estoque-produtos"] });
      toast.success("Estoque ajustado com sucesso");
      setAjusteOpen(false);
      setValor("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const openAjuste = (p: ProdutoEstoque) => {
    setProdutoSel(p);
    setModo("definir");
    setValor("");
    setAjusteOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  const getStatus = (p: ProdutoEstoque) => {
    const qtd = p.estoque?.quantidade_atual ?? 0;
    const min = p.estoque_minimo;
    if (qtd <= 0) return "critico";
    if (qtd <= min) return "baixo";
    return "ok";
  };

  const statusConfig = {
    ok:      { label: "Normal",  icon: CheckCircle,    cls: "text-[hsl(142,71%,45%)]",  badgeCls: "bg-[hsl(142,71%,45%)]/10 text-[hsl(142,71%,35%)] border-[hsl(142,71%,45%)]/20" },
    baixo:   { label: "Atenção", icon: AlertTriangle,  cls: "text-[hsl(45,93%,47%)]",   badgeCls: "bg-[hsl(45,93%,47%)]/10 text-[hsl(45,93%,30%)] border-[hsl(45,93%,47%)]/20" },
    critico: { label: "Crítico", icon: XCircle,        cls: "text-destructive",           badgeCls: "bg-destructive/10 text-destructive border-destructive/20" },
  };

  const stats = {
    ok: produtos.filter((p) => getStatus(p) === "ok").length,
    baixo: produtos.filter((p) => getStatus(p) === "baixo").length,
    critico: produtos.filter((p) => getStatus(p) === "critico").length,
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Estoque</h1>
      </header>

      <div className="max-w-2xl mx-auto p-4">
        <Tabs defaultValue="estoque">
          <TabsList className="w-full mb-5">
            <TabsTrigger value="estoque" className="flex-1">Estoque</TabsTrigger>
            <TabsTrigger value="perdas" className="flex-1">Perdas</TabsTrigger>
          </TabsList>

          {/* ── Aba Estoque ── */}
          <TabsContent value="estoque" className="space-y-5">
            {/* Summary */}
            {produtos.length > 0 && (
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Normal</p>
                  <p className="text-lg font-bold text-[hsl(142,71%,35%)]">{stats.ok}</p>
                </div>
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Atenção</p>
                  <p className="text-lg font-bold text-[hsl(45,93%,30%)]">{stats.baixo}</p>
                </div>
                <div className="rounded-lg border p-3 text-center space-y-1">
                  <p className="text-xs text-muted-foreground">Crítico</p>
                  <p className="text-lg font-bold text-destructive">{stats.critico}</p>
                </div>
              </div>
            )}

            {/* Product list */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  Produtos com Controle de Estoque
                </CardTitle>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <p className="text-sm text-muted-foreground text-center py-4">Carregando...</p>
                ) : produtos.length === 0 ? (
                  <div className="text-center py-8 space-y-2">
                    <Package className="h-10 w-10 text-muted-foreground mx-auto" />
                    <p className="text-sm text-muted-foreground">
                      Nenhum produto com controle de estoque ativo.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Ative o controle de estoque nos produtos em <strong>Cardápio</strong>.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {produtos.map((p, i) => {
                      const status = getStatus(p);
                      const cfg = statusConfig[status];
                      const Icon = cfg.icon;
                      const qtd = p.estoque?.quantidade_atual ?? 0;
                      return (
                        <div key={p.id}>
                          {i > 0 && <Separator className="my-2" />}
                          <div className="flex items-center gap-3">
                            <Icon className={`h-4 w-4 shrink-0 ${cfg.cls}`} />
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground truncate">{p.nome}</p>
                              <p className="text-xs text-muted-foreground">
                                Mínimo: {p.estoque_minimo}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge variant="outline" className={`text-xs font-semibold ${cfg.badgeCls}`}>
                                {qtd} un · {cfg.label}
                              </Badge>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7"
                                onClick={() => openAjuste(p)}
                                title="Ajustar estoque"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* ── Aba Perdas ── */}
          <TabsContent value="perdas">
            <AbaPerdasEstoque />
          </TabsContent>
        </Tabs>
      </div>

      {/* Adjust dialog */}
      <Dialog open={ajusteOpen} onOpenChange={(o) => { if (!o) { setAjusteOpen(false); setValor(""); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajustar Estoque</DialogTitle>
          </DialogHeader>
          {produtoSel && (
            <div className="space-y-4">
              <div className="rounded-lg bg-muted p-3 text-sm">
                <p className="font-medium text-foreground">{produtoSel.nome}</p>
                <p className="text-muted-foreground text-xs mt-0.5">
                  Estoque atual: <strong>{produtoSel.estoque?.quantidade_atual ?? 0}</strong> · Mínimo: {produtoSel.estoque_minimo}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Tipo de ajuste</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(["definir", "adicionar", "subtrair"] as AjusteMode[]).map((m) => (
                    <Button
                      key={m}
                      variant={modo === m ? "default" : "outline"}
                      size="sm"
                      onClick={() => setModo(m)}
                      className="capitalize"
                    >
                      {m === "definir" ? "Definir" : m === "adicionar" ? "Adicionar" : "Subtrair"}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label>
                  {modo === "definir" ? "Nova quantidade" : modo === "adicionar" ? "Quantidade a adicionar" : "Quantidade a subtrair"}
                </Label>
                <Input
                  type="number"
                  min="0"
                  value={valor}
                  onChange={(e) => setValor(e.target.value)}
                  placeholder="0"
                />
              </div>

              {valor && !isNaN(parseInt(valor, 10)) && (
                <div className="rounded-md bg-muted p-2 text-xs text-muted-foreground">
                  {(() => {
                    const qtdAtual = produtoSel.estoque?.quantidade_atual ?? 0;
                    const v = parseInt(valor, 10);
                    const nova = modo === "definir" ? v : modo === "adicionar" ? qtdAtual + v : qtdAtual - v;
                    return `Resultado: ${qtdAtual} → ${nova < 0 ? "⚠️ negativo" : nova}`;
                  })()}
                </div>
              )}

              <Button
                className="w-full"
                onClick={() => ajusteMutation.mutate()}
                disabled={ajusteMutation.isPending || !valor}
              >
                {ajusteMutation.isPending ? "Salvando..." : "Confirmar Ajuste"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
