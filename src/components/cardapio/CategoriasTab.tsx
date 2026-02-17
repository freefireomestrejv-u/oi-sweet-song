import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil } from "lucide-react";

interface Props {
  estabelecimentoId: string;
}

export default function CategoriasTab({ estabelecimentoId }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [ordemExibicao, setOrdemExibicao] = useState(0);

  const { data: categorias = [], isLoading } = useQuery({
    queryKey: ["categorias", estabelecimentoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("categorias")
        .select("*")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("ordem_exibicao", { ascending: true });
      if (error) throw error;
      return data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editId) {
        const { error } = await supabase
          .from("categorias")
          .update({ nome, ordem_exibicao: ordemExibicao })
          .eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("categorias")
          .insert({ nome, ordem_exibicao: ordemExibicao, estabelecimento_id: estabelecimentoId });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
      toast.success(editId ? "Categoria atualizada" : "Categoria criada");
      resetForm();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase
        .from("categorias")
        .update({ ativo })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
    setOrdemExibicao(0);
  };

  const openEdit = (cat: typeof categorias[0]) => {
    setEditId(cat.id);
    setNome(cat.nome);
    setOrdemExibicao(cat.ordem_exibicao);
    setDialogOpen(true);
  };

  if (isLoading) return <p className="text-muted-foreground py-4">Carregando...</p>;

  return (
    <div className="space-y-4 mt-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold text-foreground">Categorias</h2>
        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
          <DialogTrigger asChild>
            <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editId ? "Editar Categoria" : "Nova Categoria"}</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
              className="space-y-4"
            >
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} required />
              </div>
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
      </div>

      {categorias.length === 0 ? (
        <p className="text-muted-foreground text-sm">Nenhuma categoria cadastrada.</p>
      ) : (
        <div className="space-y-2">
          {categorias.map((cat) => (
            <Card key={cat.id}>
              <CardContent className="flex items-center justify-between py-3 px-4">
                <div>
                  <span className="font-medium text-foreground">{cat.nome}</span>
                  <span className="text-xs text-muted-foreground ml-2">Ordem: {cat.ordem_exibicao}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={cat.ativo}
                    onCheckedChange={(v) => toggleMutation.mutate({ id: cat.id, ativo: v })}
                  />
                  <Button variant="ghost" size="icon" onClick={() => openEdit(cat)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
