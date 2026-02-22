import { useState } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, GripVertical, X, ClipboardList } from "lucide-react";

type Adicional = {
  id: string;
  estabelecimento_id: string;
  nome: string;
  tipo: "boolean" | "selecao_unica" | "multipla";
  opcoes: string[] | null;
  ativo: boolean;
  ordem: number;
  criado_em: string;
};

type FormState = {
  nome: string;
  tipo: "boolean" | "selecao_unica" | "multipla";
  opcoes: string[];
  ativo: boolean;
};

const TIPO_LABELS: Record<string, string> = {
  boolean: "Sim / Não",
  selecao_unica: "Seleção Única",
  multipla: "Múltipla Escolha",
};

const defaultForm = (): FormState => ({
  nome: "",
  tipo: "boolean",
  opcoes: [],
  ativo: true,
});

export default function AdicionaisConfig() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Adicional | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm());
  const [novaOpcao, setNovaOpcao] = useState("");

  const { data: adicionais = [], isLoading } = useQuery({
    queryKey: ["adicionais-config", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Adicional[];
    },
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["adicionais-config", usuario?.estabelecimento_id] });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!usuario) return;
      const payload = {
        estabelecimento_id: usuario.estabelecimento_id,
        nome: form.nome.trim(),
        tipo: form.tipo,
        opcoes: form.tipo === "boolean" ? null : form.opcoes.length > 0 ? form.opcoes : null,
        ativo: form.ativo,
        ordem: editing?.ordem ?? (adicionais.length + 1),
      };
      if (editing) {
        const { error } = await (supabase as any)
          .from("configuracoes_adicionais_comanda")
          .update(payload)
          .eq("id", editing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any)
          .from("configuracoes_adicionais_comanda")
          .insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      invalidate();
      setModalOpen(false);
      toast.success(editing ? "Adicional atualizado" : "Adicional criado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleAtivoMutation = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .update({ ativo })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success("Adicional removido"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openNew = () => {
    setEditing(null);
    setForm(defaultForm());
    setNovaOpcao("");
    setModalOpen(true);
  };

  const openEdit = (a: Adicional) => {
    setEditing(a);
    setForm({
      nome: a.nome,
      tipo: a.tipo,
      opcoes: a.opcoes ?? [],
      ativo: a.ativo,
    });
    setNovaOpcao("");
    setModalOpen(true);
  };

  const adicionarOpcao = () => {
    const v = novaOpcao.trim();
    if (!v) return;
    if (form.opcoes.includes(v)) { toast.error("Opção já existe"); return; }
    setForm((f) => ({ ...f, opcoes: [...f.opcoes, v] }));
    setNovaOpcao("");
  };

  const removerOpcao = (idx: number) =>
    setForm((f) => ({ ...f, opcoes: f.opcoes.filter((_, i) => i !== idx) }));

  const handleSave = () => {
    if (!form.nome.trim()) { toast.error("Informe o nome"); return; }
    if (form.tipo !== "boolean" && form.opcoes.length < 2) {
      toast.error("Informe pelo menos 2 opções"); return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Adicionais da Comanda</span>
        </div>
        <Button size="sm" onClick={openNew}>
          <Plus className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Novo Adicional</span>
          <span className="sm:hidden">Novo</span>
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Configure perguntas e opções que aparecem ao abrir uma comanda (ex: Vai limão?, Acompanhamento).
      </p>

      {isLoading ? (
        <PremiumLoader />
      ) : adicionais.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum adicional configurado.</p>
      ) : (
        <div className="space-y-2">
          {adicionais.map((a) => (
            <Card key={a.id}>
              <CardContent className="flex items-center gap-3 py-3 px-4">
                <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-foreground">{a.nome}</span>
                    <Badge variant="outline" className="text-xs">{TIPO_LABELS[a.tipo]}</Badge>
                    {!a.ativo && <Badge variant="secondary" className="text-xs">Inativo</Badge>}
                  </div>
                  {a.opcoes && a.opcoes.length > 0 && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                      Opções: {a.opcoes.join(", ")}
                    </p>
                  )}
                </div>
                <Switch
                  checked={a.ativo}
                  onCheckedChange={(v) => toggleAtivoMutation.mutate({ id: a.id, ativo: v })}
                />
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(a)}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive"
                  onClick={() => {
                    if (confirm(`Remover "${a.nome}"?`)) deleteMutation.mutate(a.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Adicional" : "Novo Adicional"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Ex: Vai limão?"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select value={form.tipo} onValueChange={(v) => setForm((f) => ({ ...f, tipo: v as FormState["tipo"], opcoes: [] }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="boolean">Sim / Não</SelectItem>
                  <SelectItem value="selecao_unica">Seleção Única</SelectItem>
                  <SelectItem value="multipla">Múltipla Escolha</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {form.tipo !== "boolean" && (
              <div className="space-y-2">
                <Label>Opções</Label>
                <div className="flex gap-2">
                  <Input
                    value={novaOpcao}
                    onChange={(e) => setNovaOpcao(e.target.value)}
                    placeholder="Ex: limão"
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), adicionarOpcao())}
                  />
                  <Button type="button" variant="outline" onClick={adicionarOpcao}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {form.opcoes.map((op, i) => (
                    <Badge key={i} variant="secondary" className="gap-1 cursor-pointer" onClick={() => removerOpcao(i)}>
                      {op} <X className="h-3 w-3" />
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <Switch
                id="ativo-sw"
                checked={form.ativo}
                onCheckedChange={(v) => setForm((f) => ({ ...f, ativo: v }))}
              />
              <Label htmlFor="ativo-sw">Ativo</Label>
            </div>

            <Button className="w-full" onClick={handleSave} disabled={saveMutation.isPending}>
              {saveMutation.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
