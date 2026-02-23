import { useState } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Shield } from "lucide-react";

// Definição dos módulos e suas permissões em cascata
const MODULOS = [
  {
    id: "comandas",
    nome: "Comandas",
    permissoes: [
      { id: "visualizar", nome: "Visualizar comandas" },
      { id: "criar", nome: "Criar comandas", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar comandas", dependeDe: "visualizar" },
      { id: "fechar", nome: "Fechar comandas", dependeDe: "visualizar" },
      { id: "cancelar_item", nome: "Cancelar itens", dependeDe: "visualizar" },
      { id: "desconto", nome: "Aplicar desconto", dependeDe: "visualizar" },
    ],
  },
  {
    id: "cardapio",
    nome: "Cardápio",
    permissoes: [
      { id: "visualizar", nome: "Visualizar cardápio" },
      { id: "criar", nome: "Criar itens", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar itens", dependeDe: "visualizar" },
      { id: "excluir", nome: "Excluir itens", dependeDe: "visualizar" },
    ],
  },
  {
    id: "producao",
    nome: "Produção / Cozinha",
    permissoes: [
      { id: "visualizar", nome: "Visualizar fila de produção" },
    ],
  },
  {
    id: "caixa",
    nome: "Caixa",
    permissoes: [
      { id: "visualizar", nome: "Visualizar caixa" },
      { id: "abrir", nome: "Abrir caixa", dependeDe: "visualizar" },
      { id: "fechar", nome: "Fechar caixa", dependeDe: "visualizar" },
      { id: "sangria", nome: "Fazer sangria", dependeDe: "visualizar" },
      { id: "relatorios", nome: "Ver relatórios de caixa", dependeDe: "visualizar" },
    ],
  },
  {
    id: "estoque",
    nome: "Estoque",
    permissoes: [
      { id: "visualizar", nome: "Visualizar estoque" },
      { id: "adicionar_insumos", nome: "Adicionar insumos", dependeDe: "visualizar" },
      { id: "editar_insumos", nome: "Editar insumos", dependeDe: "visualizar" },
      { id: "baixa_manual", nome: "Baixa manual", dependeDe: "visualizar" },
      { id: "relatorios", nome: "Ver relatórios", dependeDe: "visualizar" },
    ],
  },
  {
    id: "financeiro",
    nome: "Financeiro",
    permissoes: [
      { id: "visualizar", nome: "Visualizar financeiro" },
      { id: "editar_gastos", nome: "Editar gastos", dependeDe: "visualizar" },
      { id: "ver_lucro", nome: "Ver lucro", dependeDe: "visualizar" },
      { id: "ver_impostos", nome: "Ver impostos", dependeDe: "visualizar" },
    ],
  },
  {
    id: "relatorios",
    nome: "Relatórios",
    permissoes: [
      { id: "visualizar", nome: "Visualizar dashboard" },
      { id: "projecao_estoque", nome: "Ver projeção por estoque", dependeDe: "visualizar" },
    ],
  },
];

type PermMap = Record<string, Record<string, boolean>>;

function buildPermMap(permissoes: any[]): PermMap {
  const map: PermMap = {};
  for (const p of permissoes) {
    if (!map[p.modulo]) map[p.modulo] = {};
    map[p.modulo][p.permissao] = p.concedida;
  }
  return map;
}

function PermissoesEditor({
  permMap,
  onChange,
}: {
  permMap: PermMap;
  onChange: (modulo: string, permissao: string, value: boolean) => void;
}) {
  return (
    <Accordion type="multiple" className="space-y-1">
      {MODULOS.map((modulo) => {
        const podeVisualizar = permMap[modulo.id]?.visualizar === true;

        return (
          <AccordionItem key={modulo.id} value={modulo.id} className="border rounded-lg px-3">
            <AccordionTrigger className="py-2 text-sm font-medium">
              <div className="flex items-center gap-2">
                {modulo.nome}
                {podeVisualizar ? (
                  <Badge variant="default" className="text-xs">Ativo</Badge>
                ) : (
                  <Badge variant="secondary" className="text-xs">Sem acesso</Badge>
                )}
              </div>
            </AccordionTrigger>
            <AccordionContent className="pb-3 space-y-2">
              {modulo.permissoes.map((perm) => {
                const concedida = permMap[modulo.id]?.[perm.id] === true;
                const bloqueada = perm.dependeDe && !podeVisualizar;

                return (
                  <div key={perm.id} className="flex items-center justify-between py-1">
                    <Label className={`text-sm ${bloqueada ? "text-muted-foreground" : ""}`}>
                      {perm.nome}
                    </Label>
                    <Switch
                      checked={concedida}
                      disabled={!!bloqueada}
                      onCheckedChange={(val) => {
                        onChange(modulo.id, perm.id, val);
                        // Se desativar "visualizar", desativa todas as sub-permissões
                        if (perm.id === "visualizar" && !val) {
                          modulo.permissoes
                            .filter((p) => p.dependeDe === "visualizar")
                            .forEach((p) => onChange(modulo.id, p.id, false));
                        }
                      }}
                    />
                  </div>
                );
              })}
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

export default function CargosConfig() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editingCargo, setEditingCargo] = useState<any | null>(null);
  const [nomeCargo, setNomeCargo] = useState("");
  const [descricao, setDescricao] = useState("");
  const [permMap, setPermMap] = useState<PermMap>({});
  const [saving, setSaving] = useState(false);
  const [confirmDeleteCargo, setConfirmDeleteCargo] = useState<any | null>(null);

  const { data: cargos = [], isLoading } = useQuery({
    queryKey: ["cargos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cargos")
        .select("*, permissoes_cargo(*)")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("criado_em");
      if (error) throw error;
      return data ?? [];
    },
  });

  const openCreate = () => {
    setEditingCargo(null);
    setNomeCargo("");
    setDescricao("");
    setPermMap({});
    setOpen(true);
  };

  const openEdit = (cargo: any) => {
    setEditingCargo(cargo);
    setNomeCargo(cargo.nome);
    setDescricao(cargo.descricao ?? "");
    setPermMap(buildPermMap(cargo.permissoes_cargo ?? []));
    setOpen(true);
  };

  const handlePermChange = (modulo: string, permissao: string, value: boolean) => {
    setPermMap((prev) => ({
      ...prev,
      [modulo]: { ...(prev[modulo] ?? {}), [permissao]: value },
    }));
  };

  const handleSave = async () => {
    if (!nomeCargo.trim()) {
      toast.error("Informe o nome do cargo");
      return;
    }
    setSaving(true);
    try {
      let cargoId: string;

      if (editingCargo) {
        const { error } = await supabase
          .from("cargos")
          .update({ nome: nomeCargo.trim(), descricao: descricao.trim() || null })
          .eq("id", editingCargo.id);
        if (error) throw error;
        cargoId = editingCargo.id;
        // Remove permissões antigas
        await supabase.from("permissoes_cargo").delete().eq("cargo_id", cargoId);
      } else {
        const { data, error } = await supabase
          .from("cargos")
          .insert({
            estabelecimento_id: usuario!.estabelecimento_id,
            nome: nomeCargo.trim(),
            descricao: descricao.trim() || null,
          })
          .select("id")
          .single();
        if (error) throw error;
        cargoId = data.id;
      }

      // Inserir todas as permissões
      const permRows: any[] = [];
      for (const [modulo, perms] of Object.entries(permMap)) {
        for (const [permissao, concedida] of Object.entries(perms)) {
          permRows.push({ cargo_id: cargoId, modulo, permissao, concedida });
        }
      }
      if (permRows.length > 0) {
        const { error } = await supabase.from("permissoes_cargo").insert(permRows);
        if (error) throw error;
      }

      toast.success(editingCargo ? "Cargo atualizado!" : "Cargo criado!");
      queryClient.invalidateQueries({ queryKey: ["cargos"] });
      setOpen(false);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao salvar cargo");
    } finally {
      setSaving(false);
    }
  };

  const deleteMutation = useMutation({
    mutationFn: async (cargoId: string) => {
      // Verificar se tem usuários vinculados
      const { data: vinculados } = await supabase
        .from("usuarios")
        .select("id")
        .eq("cargo_id", cargoId)
        .limit(1);
      if (vinculados && vinculados.length > 0) {
        throw new Error("Não é possível excluir um cargo com funcionários vinculados.");
      }
      const { error } = await supabase.from("cargos").delete().eq("id", cargoId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Cargo excluído");
      queryClient.invalidateQueries({ queryKey: ["cargos"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Cargos</span>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Novo Cargo</span>
          <span className="sm:hidden">Novo</span>
        </Button>
      </div>

      {isLoading ? (
        <PremiumLoader />
      ) : cargos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum cargo criado ainda.</p>
      ) : (
        <div className="space-y-2">
          {cargos.map((cargo: any) => {
            const totalPermissoes = (cargo.permissoes_cargo ?? []).filter((p: any) => p.concedida).length;
            return (
              <div key={cargo.id} className="flex items-center justify-between p-3 border rounded-lg bg-card">
                <div>
                  <p className="text-sm font-medium text-foreground">{cargo.nome}</p>
                  {cargo.descricao && (
                    <p className="text-xs text-muted-foreground">{cargo.descricao}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-0.5">{totalPermissoes} permissões ativas</p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(cargo)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setConfirmDeleteCargo(cargo)}
                    disabled={deleteMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm delete dialog */}
      <Dialog open={!!confirmDeleteCargo} onOpenChange={(v) => !v && setConfirmDeleteCargo(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Excluir cargo</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Tem certeza que deseja excluir o cargo <strong>"{confirmDeleteCargo?.nome}"</strong>? Esta ação não pode ser desfeita.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDeleteCargo(null)}>Cancelar</Button>
            <Button
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={() => {
                deleteMutation.mutate(confirmDeleteCargo.id, { onSettled: () => setConfirmDeleteCargo(null) });
              }}
            >
              {deleteMutation.isPending ? "Excluindo..." : "Excluir"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingCargo ? "Editar Cargo" : "Novo Cargo"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Nome do cargo</Label>
              <Input
                placeholder="Ex: Atendente, Gerente, Caixa..."
                value={nomeCargo}
                onChange={(e) => setNomeCargo(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Descrição (opcional)</Label>
              <Input
                placeholder="Descrição breve do cargo"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold">Permissões</Label>
              <p className="text-xs text-muted-foreground">
                Ative "Visualizar" em cada área para liberar as sub-permissões daquele módulo.
              </p>
              <PermissoesEditor permMap={permMap} onChange={handlePermChange} />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Salvando..." : "Salvar Cargo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
