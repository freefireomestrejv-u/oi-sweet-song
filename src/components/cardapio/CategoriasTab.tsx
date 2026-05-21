import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, ArrowUp, ArrowDown, Tag, Power, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction, AlertDialogCancel } from "@/components/ui/alert-dialog";

interface Props {
  estabelecimentoId: string;
}

export default function CategoriasTab({ estabelecimentoId }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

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
          .update({ nome })
          .eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("categorias")
          .insert({ nome, estabelecimento_id: estabelecimentoId });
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

  const reorderMutation = useMutation({
    mutationFn: async (updates: { id: string; ordem_exibicao: number }[]) => {
      for (const u of updates) {
        const { error } = await supabase
          .from("categorias")
          .update({ ordem_exibicao: u.ordem_exibicao })
          .eq("id", u.id);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["categorias"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { count } = await supabase.from("produtos").select("id", { count: "exact", head: true }).eq("categoria_id", id);
      if ((count ?? 0) > 0) throw new Error("Categoria possui produtos vinculados — mova ou exclua os produtos antes.");
      const { error } = await supabase.from("categorias").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
      toast.success("Categoria excluída");
      setDeleteConfirmId(null);
    },
    onError: (e: Error) => { toast.error(e.message); setDeleteConfirmId(null); },
  });

  const resetForm = () => {
    setDialogOpen(false);
    setEditId(null);
    setNome("");
  };

  const openEdit = (cat: typeof categorias[0]) => {
    setEditId(cat.id);
    setNome(cat.nome);
    setDialogOpen(true);
  };

  const swap = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= categorias.length) return;
    const a = categorias[index];
    const b = categorias[target];
    reorderMutation.mutate([
      { id: a.id, ordem_exibicao: b.ordem_exibicao },
      { id: b.id, ordem_exibicao: a.ordem_exibicao },
    ]);
  };

  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header com Ação Principal */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">Categorias</h2>
          <p className="text-xs text-muted-foreground">Organize como o cardápio aparece</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
          <DialogTrigger asChild>
            <button className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.3)] hover:bg-primary/90 hover:scale-105 transition-all">
              <Plus className="h-4 w-4" /> Nova
            </button>
          </DialogTrigger>
          <DialogContent className="border-border bg-card text-card-foreground sm:rounded-[2rem]">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-foreground">
                {editId ? "Editar Categoria" : "Nova Categoria"}
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
              className="space-y-6 pt-4"
            >
              <div className="space-y-2">
                <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider ml-1">Nome</label>
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Lanches Especiais"
                  required
                  className="flex h-12 w-full rounded-xl border border-border bg-background px-4 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="w-full rounded-xl bg-primary py-3 text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {saveMutation.isPending ? "Salvando..." : "Salvar"}
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Lista de Categorias */}
      {categorias.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-[2rem] border border-dashed border-border bg-muted/30">
          <Tag className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm font-medium text-muted-foreground">Nenhuma categoria cadastrada</p>
        </div>
      ) : (
        <div className="space-y-3">
          {categorias.map((cat, idx) => (
            <div
              key={cat.id}
              className="group flex items-center justify-between rounded-2xl border border-border bg-card p-4 transition-all hover:bg-accent hover:border-border hover:shadow-lg"
            >
              <div className="flex items-center gap-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${cat.ativo ? 'bg-muted text-muted-foreground group-hover:text-foreground' : 'bg-muted/50 text-muted-foreground/50'}`}>
                  <Tag className="h-5 w-5" />
                </div>
                <div>
                  <span className={`font-bold text-lg ${cat.ativo ? 'text-foreground' : 'text-muted-foreground line-through'}`}>
                    {cat.nome}
                  </span>
                  {!cat.ativo && (
                    <span className="ml-2 text-xs font-medium text-red-500 bg-red-500/10 px-2 py-0.5 rounded-full">
                      Inativo
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Reorder Buttons */}
                <div className="hidden sm:flex items-center bg-background rounded-lg p-1 border border-border mr-2">
                  <button
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => swap(idx, -1)}
                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <div className="h-4 w-[1px] bg-border mx-1" />
                  <button
                    disabled={idx === categorias.length - 1 || reorderMutation.isPending}
                    onClick={() => swap(idx, 1)}
                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-md disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>

                {/* Toggle Ativo */}
                <button
                  onClick={() => toggleMutation.mutate({ id: cat.id, ativo: !cat.ativo })}
                  className={`p-2 rounded-xl transition-colors ${cat.ativo ? 'text-primary bg-primary/10 hover:bg-primary/20' : 'text-muted-foreground bg-muted hover:text-foreground'}`}
                  title={cat.ativo ? "Desativar" : "Ativar"}
                >
                  <Power className="h-4 w-4" />
                </button>

                {/* Editar */}
                <button
                  onClick={() => openEdit(cat)}
                  className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>

                {/* Excluir */}
                <button
                  onClick={() => setDeleteConfirmId(cat.id)}
                  className="p-2 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent className="border-border bg-card text-card-foreground sm:rounded-[2rem]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-foreground">
              <Trash2 className="h-5 w-5 text-red-400" />
              Excluir categoria?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-muted-foreground">
              A categoria será removida permanentemente. Categorias com produtos vinculados não podem ser excluídas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-border bg-transparent text-foreground hover:bg-accent">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteConfirmId && deleteMutation.mutate(deleteConfirmId)}
              className="bg-red-500 text-white hover:bg-red-600 font-bold"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
