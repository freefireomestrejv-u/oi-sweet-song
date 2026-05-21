import { useState } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useUnidades } from "@/hooks/useUnidades";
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
import { Plus, Pencil, Trash2, GripVertical, X, ClipboardList, DollarSign } from "lucide-react";
import { CurrencyInput } from "@/components/ui/currency-input";
import { formatBRL } from "@/utils/format";

type Adicional = {
  id: string;
  estabelecimento_id: string;
  nome: string;
  tipo: "boolean" | "selecao_unica" | "multipla";
  opcoes: string[] | null;
  ativo: boolean;
  ordem: number;
  criado_em: string;
  tem_custo: boolean;
  custo_unitario: number;
  categoria_custo_id: string | null;
};

type CategoriaOp = {
  id: string;
  nome: string;
  estabelecimento_id: string;
};

type FormState = {
  nome: string;
  tipo: "boolean" | "selecao_unica" | "multipla";
  opcoes: string[];
  ativo: boolean;
  tem_custo: boolean;
  custo_unitario: number;
  categoria_custo_id: string | null;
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
  tem_custo: false,
  custo_unitario: 0,
  categoria_custo_id: null,
});

export default function AdicionaisConfig() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Adicional | null>(null);
  const [form, setForm] = useState<FormState>(defaultForm());
  const [novaOpcao, setNovaOpcao] = useState("");
  const [novaCategoriaOpen, setNovaCategoriaOpen] = useState(false);
  const [novaCategoriaNome, setNovaCategoriaNome] = useState("");

  const { data: adicionais = [], isLoading } = useQuery({
    queryKey: ["adicionais-config", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("configuracoes_adicionais_comanda")
        .select("*")
        .eq("estabelecimento_id", estabId!)
        .order("ordem", { ascending: true });
      if (error) throw error;
      return data as Adicional[];
    },
  });

  const { data: categorias = [] } = useQuery({
    queryKey: ["categorias-custo-op", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("categorias_custo_operacional")
        .select("*")
        .eq("estabelecimento_id", estabId!)
        .order("nome");
      if (error) throw error;
      return data as CategoriaOp[];
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adicionais-config", usuario?.estabelecimento_id] });
  };

  const invalidateCategorias = () => {
    queryClient.invalidateQueries({ queryKey: ["categorias-custo-op", estabId] });
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!usuario) return;
      const payload: any = {
        estabelecimento_id: estabId!,
        nome: form.nome.trim(),
        tipo: form.tipo,
        opcoes: form.tipo === "boolean" ? null : form.opcoes.length > 0 ? form.opcoes : null,
        ativo: form.ativo,
        ordem: editing?.ordem ?? (adicionais.length + 1),
        tem_custo: form.tem_custo,
        custo_unitario: form.tem_custo ? form.custo_unitario : 0,
        categoria_custo_id: form.tem_custo ? form.categoria_custo_id : null,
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
      toast.success(editing ? "Item operacional atualizado" : "Item operacional criado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const criarCategoriaMutation = useMutation({
    mutationFn: async () => {
      if (!usuario) return;
      const nome = novaCategoriaNome.trim();
      if (!nome) throw new Error("Informe o nome da categoria");
      const { data, error } = await (supabase as any)
        .from("categorias_custo_operacional")
        .insert({ estabelecimento_id: estabId!, nome })
        .select()
        .single();
      if (error) throw error;
      return data as CategoriaOp;
    },
    onSuccess: (cat) => {
      invalidateCategorias();
      setNovaCategoriaOpen(false);
      setNovaCategoriaNome("");
      if (cat) setForm(f => ({ ...f, categoria_custo_id: cat.id }));
      toast.success("Categoria criada!");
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
    onSuccess: () => { invalidate(); toast.success("Item operacional removido"); },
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
      tem_custo: a.tem_custo ?? false,
      custo_unitario: a.custo_unitario ?? 0,
      categoria_custo_id: a.categoria_custo_id ?? null,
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

  const getCategoriaName = (catId: string | null) => {
    if (!catId) return null;
    return categorias.find(c => c.id === catId)?.nome ?? null;
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <ClipboardList className="h-4 w-4 text-primary shrink-0" />
            <span className="text-sm font-bold text-foreground">Itens Operacionais</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Itens e insumos utilizados no atendimento que geram custo para o estabelecimento, mas não são cobrados do cliente. Exemplo: sacola para viagem, limão, embalagem descartável.
          </p>
        </div>
        <Button size="sm" onClick={openNew} className="shrink-0 bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-full px-4">
          <Plus className="h-4 w-4 mr-1" />
          Novo
        </Button>
      </div>

      {isLoading ? (
        <PremiumLoader />
      ) : adicionais.length === 0 ? (
        <div className="text-center py-10 space-y-3 rounded-2xl border border-dashed border-border bg-secondary/30">
          <ClipboardList className="h-8 w-8 text-muted-foreground/50 mx-auto" />
          <p className="text-sm text-muted-foreground font-medium">Nenhum item operacional configurado.</p>
          <p className="text-xs text-muted-foreground/70 max-w-xs mx-auto leading-relaxed">
            Exemplos: "Sacola para viagem — R$ 0,30", "Limão e farinha — R$ 0,50", "Guardanapo extra — sem custo".
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {adicionais.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-secondary/50"
            >
              <GripVertical className="h-4 w-4 text-muted-foreground/50 shrink-0" />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-foreground">{a.nome}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                    {TIPO_LABELS[a.tipo]}
                  </span>
                  {!a.ativo && (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400 bg-orange-400/10 px-2 py-0.5 rounded-full">
                      Inativo
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  {a.tem_custo && a.custo_unitario > 0 ? (
                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                      <DollarSign className="h-3 w-3 text-primary" />
                      {formatBRL(a.custo_unitario)} / unidade
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground/60">Sem custo</span>
                  )}
                  {a.categoria_custo_id && (
                    <span className="text-[10px] text-muted-foreground bg-secondary px-2 py-0.5 rounded-full">
                      {getCategoriaName(a.categoria_custo_id) ?? "Categoria"}
                    </span>
                  )}
                </div>
                {a.opcoes && a.opcoes.length > 0 && (
                  <p className="text-xs text-muted-foreground/70 truncate">
                    Opções: {a.opcoes.join(", ")}
                  </p>
                )}
              </div>
              <Switch
                checked={a.ativo}
                onCheckedChange={(v) => toggleAtivoMutation.mutate({ id: a.id, ativo: v })}
              />
              <button
                onClick={() => openEdit(a)}
                className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                onClick={() => {
                  if (confirm(`Remover "${a.nome}"?`)) deleteMutation.mutate(a.id);
                }}
                className="p-2 rounded-xl text-muted-foreground hover:text-red-400 hover:bg-red-400/10 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Main form modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Editar Item Operacional" : "Novo Item Operacional"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome do item</Label>
              <Input
                value={form.nome}
                onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                placeholder="Ex: Sacola para viagem"
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Tipo de resposta na comanda</Label>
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

            {/* Cost toggle */}
            <div className="rounded-xl border border-border/60 p-4 space-y-3 bg-secondary/30">
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-sm font-medium">Este item tem custo?</Label>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Se sim, o custo será debitado no DRE automaticamente.
                  </p>
                </div>
                <Switch
                  checked={form.tem_custo}
                  onCheckedChange={(v) => setForm((f) => ({ ...f, tem_custo: v }))}
                />
              </div>

              {form.tem_custo && (
                <div className="space-y-3 pt-2 border-t border-border/40">
                  <div className="space-y-2">
                    <Label>Custo unitário</Label>
                    <CurrencyInput
                      value={form.custo_unitario}
                      onChange={(v) => setForm((f) => ({ ...f, custo_unitario: v }))}
                      placeholder="R$ 0,00"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label>Categoria de custo</Label>
                    <div className="flex gap-2">
                      <Select
                        value={form.categoria_custo_id ?? ""}
                        onValueChange={(v) => setForm((f) => ({ ...f, categoria_custo_id: v || null }))}
                      >
                        <SelectTrigger className="flex-1">
                          <SelectValue placeholder="Selecionar categoria" />
                        </SelectTrigger>
                        <SelectContent>
                          {categorias.map(cat => (
                            <SelectItem key={cat.id} value={cat.id}>{cat.nome}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button type="button" variant="outline" size="icon" onClick={() => setNovaCategoriaOpen(true)} title="Criar nova categoria">
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>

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

      {/* Create category dialog */}
      <Dialog open={novaCategoriaOpen} onOpenChange={setNovaCategoriaOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova Categoria de Custo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Nome da categoria</Label>
              <Input
                value={novaCategoriaNome}
                onChange={(e) => setNovaCategoriaNome(e.target.value)}
                placeholder="Ex: Embalagens, Descartáveis"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), criarCategoriaMutation.mutate())}
              />
            </div>
            <Button className="w-full" onClick={() => criarCategoriaMutation.mutate()} disabled={criarCategoriaMutation.isPending}>
              {criarCategoriaMutation.isPending ? "Criando..." : "Criar Categoria"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
