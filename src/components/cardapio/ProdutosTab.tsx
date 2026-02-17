import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";

interface Props {
  estabelecimentoId: string;
  isAdmin: boolean;
}

export default function ProdutosTab({ estabelecimentoId, isAdmin }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [precoCusto, setPrecoCusto] = useState("");
  const [precoVenda, setPrecoVenda] = useState("");
  const [ordemExibicao, setOrdemExibicao] = useState(0);

  const { data: categorias = [] } = useQuery({
    queryKey: ["categorias", estabelecimentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categorias")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("ordem_exibicao");
      if (error) throw error;
      return data;
    },
  });

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["produtos", estabelecimentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("produtos")
        .select("*, categorias(nome)")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("ordem_exibicao");
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const custo = parseFloat(precoCusto);
      const venda = parseFloat(precoVenda);
      if (venda < custo) throw new Error("Preço de venda não pode ser menor que o custo");

      const payload = {
        nome,
        categoria_id: categoriaId,
        preco_custo: custo,
        preco_venda: venda,
        ordem_exibicao: ordemExibicao,
        estabelecimento_id: estabelecimentoId,
      };

      if (editId) {
        const { estabelecimento_id, ...updatePayload } = payload;
        const { error } = await supabase.from("produtos").update(updatePayload).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("produtos").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      toast.success(editId ? "Produto atualizado" : "Produto criado");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from("produtos").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["produtos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setCategoriaId("");
    setPrecoCusto("");
    setPrecoVenda("");
    setOrdemExibicao(0);
  };

  const openEdit = (p: typeof produtos[0]) => {
    setEditId(p.id);
    setNome(p.nome);
    setCategoriaId(p.categoria_id);
    setPrecoCusto(String(p.preco_custo));
    setPrecoVenda(String(p.preco_venda));
    setOrdemExibicao(p.ordem_exibicao);
    setDialogOpen(true);
  };

  const calcMargem = () => {
    const c = parseFloat(precoCusto);
    const v = parseFloat(precoVenda);
    if (isNaN(c) || isNaN(v) || c === 0) return { reais: "—", pct: "—" };
    const diff = v - c;
    return {
      reais: `R$ ${diff.toFixed(2)}`,
      pct: `${((diff / c) * 100).toFixed(1)}%`,
    };
  };

  // Group products by category
  const grouped = categorias
    .filter((cat) => isAdmin || cat.ativo)
    .map((cat) => ({
      ...cat,
      produtos: produtos.filter((p) => p.categoria_id === cat.id && (isAdmin || p.ativo)),
    }));

  // Products without matching category (shouldn't happen, but safe)
  const orphans = produtos.filter(
    (p) => !categorias.some((c) => c.id === p.categoria_id) && (isAdmin || p.ativo)
  );

  if (isLoading) return <p className="text-muted-foreground py-4">Carregando...</p>;

  const margem = calcMargem();

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Produtos</h2>
        {isAdmin && (
          <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editId ? "Editar Produto" : "Novo Produto"}</DialogTitle>
              </DialogHeader>
              <form onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }} className="space-y-4">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
                </div>
                <div className="space-y-2">
                  <Label>Categoria</Label>
                  <Select value={categoriaId} onValueChange={setCategoriaId} required>
                    <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                    <SelectContent>
                      {categorias.filter((c) => c.ativo).map((c) => (
                        <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Preço Custo (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={precoCusto}
                      onChange={(e) => setPrecoCusto(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Preço Venda (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={precoVenda}
                      onChange={(e) => setPrecoVenda(e.target.value)}
                      required
                    />
                  </div>
                </div>
                {precoCusto && precoVenda && (
                  <div className="text-sm text-muted-foreground bg-muted p-2 rounded">
                    Margem: {margem.reais} ({margem.pct})
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Ordem de exibição</Label>
                  <Input
                    type="number"
                    value={ordemExibicao}
                    onChange={(e) => setOrdemExibicao(Number(e.target.value))}
                  />
                </div>
                <Button type="submit" disabled={saveMutation.isPending} className="w-full">
                  {saveMutation.isPending ? "Salvando..." : "Salvar"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {grouped.map((cat) => (
        <div key={cat.id}>
          <h3 className="font-semibold text-foreground text-sm mb-2 flex items-center gap-2">
            {cat.nome}
            {!cat.ativo && <span className="text-xs text-destructive">(inativa)</span>}
          </h3>
          {cat.produtos.length === 0 ? (
            <p className="text-xs text-muted-foreground ml-2 mb-3">Sem produtos nesta categoria.</p>
          ) : (
            <div className="space-y-2 mb-4">
              {cat.produtos.map((p) => (
                <Card key={p.id}>
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div>
                      <span className="font-medium text-foreground">{p.nome}</span>
                      {isAdmin && (
                        <span className="text-xs text-muted-foreground ml-2">
                          C: R${Number(p.preco_custo).toFixed(2)} | V: R${Number(p.preco_venda).toFixed(2)} |
                          Margem: R${(p.preco_venda - p.preco_custo).toFixed(2)} ({((p.preco_venda - p.preco_custo) / (p.preco_custo || 1) * 100).toFixed(1)}%)
                        </span>
                      )}
                      {!isAdmin && (
                        <span className="text-xs text-muted-foreground ml-2">
                          R${Number(p.preco_venda).toFixed(2)}
                        </span>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={p.ativo}
                          onCheckedChange={(v) => toggleMutation.mutate({ id: p.id, ativo: v })}
                        />
                        <Button variant="ghost" size="icon" onClick={() => openEdit(p)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      ))}

      {orphans.length > 0 && (
        <div>
          <h3 className="font-semibold text-foreground text-sm mb-2">Sem categoria</h3>
          <div className="space-y-2">
            {orphans.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <span className="font-medium text-foreground">{p.nome}</span>
                  <span className="text-xs text-muted-foreground">R${Number(p.preco_venda).toFixed(2)}</span>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
