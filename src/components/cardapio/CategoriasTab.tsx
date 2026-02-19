import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, ArrowUp, ArrowDown, Tag, Power } from "lucide-react";

interface Props {
  estabelecimentoId: string;
}

export default function CategoriasTab({ estabelecimentoId }: Props) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");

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
        // ordem_exibicao is auto-set by DB trigger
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
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-lime-400 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* Header com Ação Principal */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-white">Categorias</h2>
          <p className="text-xs text-zinc-500">Organize como o cardápio aparece</p>
        </div>

        <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) resetForm(); else setDialogOpen(true); }}>
          <DialogTrigger asChild>
            <button className="flex items-center gap-2 rounded-xl bg-lime-400 px-4 py-2.5 text-sm font-bold text-black shadow-[0_0_20px_rgba(163,230,53,0.3)] hover:bg-lime-300 hover:scale-105 transition-all">
              <Plus className="h-4 w-4" /> Nova
            </button>
          </DialogTrigger>
          <DialogContent className="border-zinc-800 bg-zinc-950 text-white sm:rounded-[2rem]">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white">
                {editId ? "Editar Categoria" : "Nova Categoria"}
              </DialogTitle>
            </DialogHeader>
            <form
              onSubmit={(e) => { e.preventDefault(); saveMutation.mutate(); }}
              className="space-y-6 pt-4"
            >
              <div className="space-y-2">
                <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider ml-1">Nome</label>
                <input
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Lanches Especiais"
                  required
                  className="flex h-12 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-4 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-lime-400"
                />
              </div>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                className="w-full rounded-xl bg-lime-400 py-3 text-sm font-bold text-black hover:bg-lime-300 disabled:opacity-50 transition-colors"
              >
                {saveMutation.isPending ? "Salvando..." : "Salvar"}
              </button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Lista de Categorias (Bento Style) */}
      {categorias.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-[2rem] border border-dashed border-zinc-800 bg-zinc-900/30">
          <Tag className="h-10 w-10 text-zinc-700 mb-3" />
          <p className="text-sm font-medium text-zinc-400">Nenhuma categoria cadastrada</p>
        </div>
      ) : (
        <div className="space-y-3">
          {categorias.map((cat, idx) => (
            <div
              key={cat.id}
              className="group flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 transition-all hover:bg-zinc-900 hover:border-zinc-700 hover:shadow-lg"
            >
              <div className="flex items-center gap-4">
                <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${cat.ativo ? 'bg-zinc-800 text-zinc-400 group-hover:text-white' : 'bg-zinc-900/50 text-zinc-600'}`}>
                  <Tag className="h-5 w-5" />
                </div>
                <div>
                  <span className={`font-bold text-lg ${cat.ativo ? 'text-white' : 'text-zinc-500 line-through'}`}>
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
                <div className="hidden sm:flex items-center bg-zinc-950 rounded-lg p-1 border border-zinc-800 mr-2">
                  <button
                    disabled={idx === 0 || reorderMutation.isPending}
                    onClick={() => swap(idx, -1)}
                    className="p-1.5 text-zinc-500 hover:text-white hover:bg-zinc-800 rounded-md disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <div className="h-4 w-[1px] bg-zinc-800 mx-1" />
                  <button
                    disabled={idx === categorias.length - 1 || reorderMutation.isPending}
                    onClick={() => swap(idx, 1)}
                    className="p-1.5 text-zinc-500 hover:text-white hover:bg-zinc-800 rounded-md disabled:opacity-30 disabled:hover:bg-transparent"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>

                {/* Toggle Ativo */}
                <button
                  onClick={() => toggleMutation.mutate({ id: cat.id, ativo: !cat.ativo })}
                  className={`p-2 rounded-xl transition-colors ${cat.ativo ? 'text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/20' : 'text-zinc-500 bg-zinc-800 hover:text-zinc-300'}`}
                  title={cat.ativo ? "Desativar" : "Ativar"}
                >
                  <Power className="h-4 w-4" />
                </button>

                {/* Editar */}
                <button
                  onClick={() => openEdit(cat)}
                  className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
