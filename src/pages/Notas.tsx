import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { StickyNote, Plus, Pin, PinOff, Trash2, Pencil, X, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { toast } from "sonner";
import { cn } from "@/lib/utils";


type Cor = "vermelho" | "amarelo" | "verde";

interface Nota {
  id: string;
  titulo: string;
  conteudo: string;
  cor: Cor;
  fixada: boolean;
  criado_em: string;
  atualizado_em: string;
}

const COR_CONFIG: Record<Cor, { label: string; desc: string; bg: string; border: string; dot: string; ring: string }> = {
  vermelho: {
    label: "Urgente",
    desc: "Aparece primeiro — coisas importantes que você não pode esquecer",
    bg: "bg-red-500/10",
    border: "border-red-500/30",
    dot: "bg-red-500",
    ring: "ring-red-500",
  },
  amarelo: {
    label: "Atenção",
    desc: "Prioridade média — tarefas e lembretes do dia a dia",
    bg: "bg-amber-500/10",
    border: "border-amber-500/30",
    dot: "bg-amber-500",
    ring: "ring-amber-500",
  },
  verde: {
    label: "Normal",
    desc: "Prioridade baixa — anotações gerais e ideias",
    bg: "bg-orange-500/10",
    border: "border-orange-500/30",
    dot: "bg-orange-500",
    ring: "ring-orange-500",
  },
};

const COR_ORDER: Record<Cor, number> = { vermelho: 0, amarelo: 1, verde: 2 };

function sortNotas(notas: Nota[]): Nota[] {
  return [...notas].sort((a, b) => {
    if (a.fixada !== b.fixada) return a.fixada ? -1 : 1;
    if (COR_ORDER[a.cor] !== COR_ORDER[b.cor]) return COR_ORDER[a.cor] - COR_ORDER[b.cor];
    return new Date(b.criado_em).getTime() - new Date(a.criado_em).getTime();
  });
}

export default function Notas() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const [notas, setNotas] = useState<Nota[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingNota, setEditingNota] = useState<Nota | null>(null);
  const [titulo, setTitulo] = useState("");
  const [conteudo, setConteudo] = useState("");
  const [cor, setCor] = useState<Cor>("amarelo");
  const [fixada, setFixada] = useState(false);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  const { isLoading: loading } = useQuery({
    queryKey: ["notas-anotacoes", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notas" as any)
        .select("*")
        .eq("estabelecimento_id", estabId!)
        .order("criado_em", { ascending: false });
      if (error) throw error;
      const result = sortNotas((data ?? []) as unknown as Nota[]);
      setNotas(result);
      return result;
    },
  });

  const fetchNotas = () => {
    queryClient.invalidateQueries({ queryKey: ["notas-anotacoes", estabId] });
  };

  const openNew = () => {
    setEditingNota(null);
    setTitulo("");
    setConteudo("");
    setCor("amarelo");
    setFixada(false);
    setDialogOpen(true);
  };

  const openEdit = (nota: Nota) => {
    setEditingNota(nota);
    setTitulo(nota.titulo);
    setConteudo(nota.conteudo);
    setCor(nota.cor);
    setFixada(nota.fixada);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    if (!titulo.trim()) { toast.error("Insira um título"); return; }
    if (!estabId || !usuario) return;
    setSaving(true);
    try {
      if (editingNota) {
        const { error } = await supabase
          .from("notas" as any)
          .update({ titulo: titulo.trim(), conteudo: conteudo.trim(), cor, fixada, atualizado_em: new Date().toISOString() } as any)
          .eq("id", editingNota.id);
        if (error) throw error;
        toast.success("Nota atualizada");
      } else {
        const { error } = await supabase
          .from("notas" as any)
          .insert({ titulo: titulo.trim(), conteudo: conteudo.trim(), cor, fixada, estabelecimento_id: estabId, usuario_id: usuario.id } as any);
        if (error) throw error;
        toast.success("Nota criada");
      }
      setDialogOpen(false);
      fetchNotas();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar nota");
    } finally {
      setSaving(false);
    }
  };

  const toggleFixar = async (nota: Nota) => {
    const { error } = await supabase
      .from("notas" as any)
      .update({ fixada: !nota.fixada } as any)
      .eq("id", nota.id);
    if (!error) {
      setNotas(prev => sortNotas(prev.map(n => n.id === nota.id ? { ...n, fixada: !n.fixada } : n)));
      toast.success(nota.fixada ? "Nota desafixada" : "Nota fixada");
    }
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("notas" as any).delete().eq("id", id);
    if (!error) {
      setNotas(prev => prev.filter(n => n.id !== id));
      toast.success("Nota excluída");
    }
  };

  return (
      <div className="min-h-full p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400/10">
              <StickyNote className="h-5 w-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Notas</h1>
              <p className="text-sm text-muted-foreground">Suas anotações e lembretes</p>
            </div>
          </div>
          <Button onClick={openNew} className="bg-orange-500 text-white hover:bg-orange-400 font-bold rounded-xl gap-2">
            <Plus className="h-4 w-4" /> Nova Nota
          </Button>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-4">
          {(["vermelho", "amarelo", "verde"] as Cor[]).map(c => (
            <div key={c} className="flex items-center gap-2 text-xs text-muted-foreground">
              <div className={cn("h-3 w-3 rounded-full", COR_CONFIG[c].dot)} />
              <span className="font-medium text-foreground">{COR_CONFIG[c].label}</span>
              <span className="hidden sm:inline">— {COR_CONFIG[c].desc}</span>
            </div>
          ))}
        </div>

        {/* Notas grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-400 border-t-transparent" />
          </div>
        ) : notas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <StickyNote className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground font-medium">Nenhuma nota ainda</p>
            <p className="text-sm text-muted-foreground mt-1">Clique em "Nova Nota" para começar</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {notas.map(nota => {
              const cfg = COR_CONFIG[nota.cor];
              return (
                <div
                  key={nota.id}
                  className={cn(
                    "rounded-2xl border p-4 space-y-3 transition-all hover:shadow-lg cursor-pointer group relative",
                    cfg.bg, cfg.border
                  )}
                  onClick={() => openEdit(nota)}
                >
                  {nota.fixada && (
                    <div className="absolute top-3 right-3">
                      <Pin className="h-4 w-4 text-orange-400 fill-orange-400" />
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <div className={cn("h-2.5 w-2.5 rounded-full mt-1.5 shrink-0", cfg.dot)} />
                    <h3 className="font-bold text-foreground text-sm flex-1 line-clamp-2 pr-6">{nota.titulo || "Sem título"}</h3>
                  </div>
                  {nota.conteudo && (
                    <p className="text-sm text-muted-foreground line-clamp-4 pl-4.5">{nota.conteudo}</p>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(nota.criado_em).toLocaleDateString("pt-BR")}
                    </span>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={e => { e.stopPropagation(); toggleFixar(nota); }}
                        className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-orange-400 transition-colors"
                        title={nota.fixada ? "Desafixar" : "Fixar"}
                      >
                        {nota.fixada ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); handleDelete(nota.id); }}
                        className="p-1.5 rounded-lg hover:bg-accent text-muted-foreground hover:text-red-400 transition-colors"
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Create/Edit Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>{editingNota ? "Editar Nota" : "Nova Nota"}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground font-medium">Título</label>
                <Input
                  value={titulo}
                  onChange={e => setTitulo(e.target.value)}
                  placeholder="Ex: Conferir estoque amanhã"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground font-medium">Conteúdo</label>
                <Textarea
                  value={conteudo}
                  onChange={e => setConteudo(e.target.value)}
                  placeholder="Detalhes da nota..."
                  rows={4}
                  className="resize-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm text-muted-foreground font-medium">Prioridade (cor)</label>
                <div className="space-y-2">
                  {(["vermelho", "amarelo", "verde"] as Cor[]).map(c => {
                    const cfg = COR_CONFIG[c];
                    const selected = cor === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCor(c)}
                        className={cn(
                          "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                          selected ? cn(cfg.bg, cfg.border, "ring-1", cfg.ring) : "border-border hover:border-primary/30 bg-muted/50"
                        )}
                      >
                        <div className={cn("h-4 w-4 rounded-full shrink-0", cfg.dot)} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-foreground">{cfg.label}</p>
                          <p className="text-xs text-muted-foreground">{cfg.desc}</p>
                        </div>
                        {selected && <Check className="h-4 w-4 text-orange-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFixada(f => !f)}
                className={cn(
                  "w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-all",
                  fixada ? "border-orange-400/30 bg-orange-400/5" : "border-border bg-muted/50 hover:border-primary/30"
                )}
              >
                <Pin className={cn("h-4 w-4 shrink-0", fixada ? "text-orange-400 fill-orange-400" : "text-muted-foreground")} />
                <div className="flex-1">
                  <p className="text-sm font-bold text-foreground">Fixar nota</p>
                  <p className="text-xs text-muted-foreground">Notas fixadas aparecem sempre no topo</p>
                </div>
                {fixada && <Check className="h-4 w-4 text-orange-400 shrink-0" />}
              </button>
            </div>
            <DialogFooter className="flex-col sm:flex-row gap-2">
              <div className="flex gap-2 w-full sm:w-auto">
                {editingNota && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (editingNota) {
                        handleDelete(editingNota.id);
                        setDialogOpen(false);
                      }
                    }}
                    className="border-red-500/30 text-red-400 hover:bg-red-500/10 hover:text-red-300"
                  >
                    <Trash2 className="h-4 w-4 mr-1" /> Excluir
                  </Button>
                )}
                <div className="flex-1" />
              </div>
              <div className="flex gap-2 w-full sm:w-auto justify-end">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button onClick={handleSave} disabled={saving} className="bg-orange-500 text-white hover:bg-orange-400 font-bold">
                  {saving ? "Salvando..." : editingNota ? "Salvar" : "Criar"}
                </Button>
              </div>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
