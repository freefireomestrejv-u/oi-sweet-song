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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { toast } from "sonner";
import { Plus, Pencil, Users, UserCheck, UserX, Lock } from "lucide-react";
import { useLimitePlano } from "@/hooks/useLimitePlano";
import { usePlano } from "@/hooks/usePlano";

import { MODULOS, ModuloDefinicao } from "@/utils/modulosPermissoes";

type PermMap = Record<string, Record<string, boolean>>;

function buildPermMap(permissoes: any[]): PermMap {
  const map: PermMap = {};
  for (const p of permissoes) {
    if (!map[p.modulo]) map[p.modulo] = {};
    map[p.modulo][p.permissao] = p.concedida;
  }
  return map;
}

export default function UsuariosConfig() {
  const { usuario } = useAuth();
  const queryClient = useQueryClient();
  const { podeCriar } = useLimitePlano();
  const { temAcesso } = usePlano();
  const [open, setOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any | null>(null);

  // Form state
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [cargoId, setCargoId] = useState<string>("");
  const [sobreescritasMap, setSobreescritasMap] = useState<PermMap>({});
  const [saving, setSaving] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  /** Check if a module is blocked by the owner's plan */
  const isModuloBloqueadoPlano = (modulo: ModuloDefinicao): boolean => {
    const planoKey = modulo.planoModulo || modulo.id;
    return !temAcesso(planoKey);
  };

  const { data: funcionarios = [], isLoading } = useQuery({
    queryKey: ["usuarios-funcionarios", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("*, cargos(nome)")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .neq("tipo", "admin")
        .order("nome");
      if (error) throw error;
      return data ?? [];
    },
  });

  const { data: cargos = [] } = useQuery({
    queryKey: ["cargos", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cargos")
        .select("id, nome, permissoes_cargo(*)")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("nome");
      if (error) throw error;
      return data ?? [];
    },
  });

  const openCreate = () => {
    if (!podeCriar("max_funcionarios", funcionarios.length)) return;
    setEditingUser(null);
    setNome("");
    setEmail("");
    setSenha("");
    setCargoId("");
    setSobreescritasMap({});
    setCreateError(null);
    setOpen(true);
  };

  const openEdit = async (user: any) => {
    setEditingUser(user);
    setNome(user.nome);
    setEmail(user.email);
    setSenha("");
    setCargoId(user.cargo_id ?? "");
    const { data } = await supabase
      .from("permissoes_usuario")
      .select("*")
      .eq("usuario_id", user.id);
    setSobreescritasMap(buildPermMap(data ?? []));
    setOpen(true);
  };

  const handleCargoChange = (cid: string) => {
    setCargoId(cid === "none" ? "" : cid);
    setSobreescritasMap({});
  };

  const cargoSelecionado = cargos.find((c: any) => c.id === cargoId);
  const cargoPermMap = cargoSelecionado ? buildPermMap(cargoSelecionado.permissoes_cargo ?? []) : {};

  const getEffective = (modulo: string, perm: string): boolean => {
    if (sobreescritasMap[modulo]?.[perm] !== undefined) {
      return sobreescritasMap[modulo][perm];
    }
    return cargoPermMap[modulo]?.[perm] === true;
  };

  const handlePermChange = (modulo: string, permissao: string, value: boolean) => {
    const cargoDefault = cargoPermMap[modulo]?.[permissao] === true;
    if (value === cargoDefault) {
      setSobreescritasMap((prev) => {
        const next = { ...prev };
        if (next[modulo]) {
          const { [permissao]: _, ...rest } = next[modulo];
          next[modulo] = rest;
        }
        return next;
      });
    } else {
      setSobreescritasMap((prev) => ({
        ...prev,
        [modulo]: { ...(prev[modulo] ?? {}), [permissao]: value },
      }));
    }
  };

  const handleSave = async () => {
    if (!nome.trim() || !email.trim()) {
      toast.error("Nome e e-mail são obrigatórios");
      return;
    }
    if (!editingUser && !senha.trim()) {
      toast.error("Informe a senha para o novo funcionário");
      return;
    }
    setSaving(true);
    try {
      if (editingUser) {
        const { error } = await supabase
          .from("usuarios")
          .update({ nome: nome.trim(), cargo_id: cargoId || null })
          .eq("id", editingUser.id);
        if (error) throw error;

        if (senha.trim()) {
          const { data: { session } } = await supabase.auth.getSession();
          const res = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/update-funcionario`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session?.access_token}`,
              },
              body: JSON.stringify({ usuario_id: editingUser.id, senha: senha.trim() }),
            }
          );
          const result = await res.json();
          if (!res.ok) throw new Error(result.error ?? "Erro ao atualizar senha");
        }

        await supabase.from("permissoes_usuario").delete().eq("usuario_id", editingUser.id);
        const rows: any[] = [];
        for (const [modulo, perms] of Object.entries(sobreescritasMap)) {
          for (const [permissao, concedida] of Object.entries(perms)) {
            rows.push({ usuario_id: editingUser.id, modulo, permissao, concedida });
          }
        }
        if (rows.length > 0) {
          await supabase.from("permissoes_usuario").insert(rows);
        }
        toast.success("Funcionário atualizado!");
      } else {
        const { data: { session } } = await supabase.auth.getSession();
        const res = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-funcionario`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session?.access_token}`,
            },
            body: JSON.stringify({ email: email.trim(), senha: senha.trim(), nome: nome.trim(), cargo_id: cargoId || null }),
          }
        );
        const result = await res.json();
        if (!res.ok) throw new Error(result.error ?? "Erro ao criar funcionário");

        await new Promise((r) => setTimeout(r, 700));
        const { data: novoUsuario } = await supabase
          .from("usuarios")
          .select("id")
          .eq("email", email.trim())
          .eq("estabelecimento_id", usuario!.estabelecimento_id)
          .single();

        if (novoUsuario && Object.keys(sobreescritasMap).length > 0) {
          const rows: any[] = [];
          for (const [modulo, perms] of Object.entries(sobreescritasMap)) {
            for (const [permissao, concedida] of Object.entries(perms)) {
              rows.push({ usuario_id: novoUsuario.id, modulo, permissao, concedida });
            }
          }
          await supabase.from("permissoes_usuario").insert(rows);
        }
        toast.success("Funcionário criado com sucesso!");
      }

      queryClient.invalidateQueries({ queryKey: ["usuarios-funcionarios"] });
      setOpen(false);
    } catch (err: any) {
      const msg = err.message ?? "Erro ao salvar";
      toast.error(msg);
      setCreateError(msg);
    } finally {
      setSaving(false);
    }
  };

  const toggleAtivo = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from("usuarios").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["usuarios-funcionarios"] });
      toast.success("Status atualizado");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">Funcionários</span>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" />
          <span className="hidden sm:inline">Novo Funcionário</span>
          <span className="sm:hidden">Novo</span>
        </Button>
      </div>

      {isLoading ? (
        <PremiumLoader />
      ) : funcionarios.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum funcionário cadastrado.</p>
      ) : (
        <div className="space-y-2">
          {funcionarios.map((func: any) => (
            <div key={func.id} className="flex items-center justify-between p-3 border rounded-lg bg-card">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground truncate">{func.nome}</p>
                  {!func.ativo && (
                    <Badge variant="destructive" className="text-xs shrink-0">Inativo</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground truncate">{func.email}</p>
                {func.cargos && (
                  <p className="text-xs text-muted-foreground">{func.cargos.nome}</p>
                )}
              </div>
              <div className="flex gap-1 ml-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => toggleAtivo.mutate({ id: func.id, ativo: !func.ativo })}
                  title={func.ativo ? "Desativar" : "Ativar"}
                >
                  {func.ativo ? (
                    <UserCheck className="h-4 w-4 text-primary" />
                  ) : (
                    <UserX className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
                <Button variant="ghost" size="icon" onClick={() => openEdit(func)}>
                  <Pencil className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? "Editar Funcionário" : "Novo Funcionário"}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <Label>Nome completo</Label>
                <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do funcionário" />
              </div>
              <div className="space-y-1">
                <Label>E-mail</Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="email@exemplo.com"
                  disabled={!!editingUser}
                />
              </div>
              <div className="space-y-1">
                <Label>{editingUser ? "Nova senha (deixe em branco para manter)" : "Senha"}</Label>
                <Input
                  type="password"
                  value={senha}
                  onChange={(e) => setSenha(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-1">
                <Label>Cargo</Label>
                <Select value={cargoId || "none"} onValueChange={handleCargoChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione um cargo" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sem cargo</SelectItem>
                    {cargos.map((c: any) => (
                      <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Permissões efetivas (cargo + sobrescrita) */}
            <div className="space-y-2">
              <div>
                <Label className="text-sm font-semibold">Permissões</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {cargoSelecionado
                    ? `Herdadas do cargo "${cargoSelecionado.nome}". Ajuste individualmente se necessário.`
                    : "Sem cargo selecionado. Configure permissões individuais."}
                  {" "}Módulos não inclusos no seu plano aparecem bloqueados.
                </p>
              </div>
              <Accordion type="multiple" className="space-y-1">
                {MODULOS.map((modulo) => {
                  const bloqueadoPlano = isModuloBloqueadoPlano(modulo);
                  const podeVer = !bloqueadoPlano && getEffective(modulo.id, "visualizar");

                  return (
                    <AccordionItem key={modulo.id} value={modulo.id} className="border rounded-lg px-3">
                      <AccordionTrigger className="py-2 text-sm font-medium">
                        <div className="flex items-center gap-2">
                          {modulo.nome}
                          {bloqueadoPlano ? (
                            <Badge variant="outline" className="text-xs gap-1 text-muted-foreground">
                              <Lock className="h-3 w-3" /> Não incluso no plano
                            </Badge>
                          ) : (
                            <Badge variant={podeVer ? "default" : "secondary"} className="text-xs">
                              {podeVer ? "Ativo" : "Sem acesso"}
                            </Badge>
                          )}
                        </div>
                      </AccordionTrigger>
                      <AccordionContent className="pb-3 space-y-2">
                        {bloqueadoPlano ? (
                          <p className="text-xs text-muted-foreground py-1">
                            Este módulo não está disponível no seu plano. Faça upgrade para poder conceder acesso.
                          </p>
                        ) : (
                          modulo.permissoes.map((perm) => {
                            const effective = getEffective(modulo.id, perm.id);
                            const hasSobrescrita = sobreescritasMap[modulo.id]?.[perm.id] !== undefined;
                            const bloqueada = perm.id !== "visualizar" && !getEffective(modulo.id, "visualizar");

                            return (
                              <div key={perm.id} className="flex items-center justify-between py-1">
                                <div className="flex items-center gap-1.5">
                                  <Label className={`text-sm ${bloqueada ? "text-muted-foreground" : ""}`}>
                                    {perm.nome}
                                  </Label>
                                  {hasSobrescrita && (
                                    <Badge variant="outline" className="text-xs py-0 px-1">sobrescrito</Badge>
                                  )}
                                </div>
                                <Switch
                                  checked={effective}
                                  disabled={bloqueada}
                                  onCheckedChange={(val) => {
                                    handlePermChange(modulo.id, perm.id, val);
                                    if (perm.id === "visualizar" && !val) {
                                      modulo.permissoes
                                        .filter((p) => p.id !== "visualizar")
                                        .forEach((p) => handlePermChange(modulo.id, p.id, false));
                                    }
                                  }}
                                />
                              </div>
                            );
                          })
                        )}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}
              </Accordion>
            </div>
          </div>

          {createError && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-md p-2">{createError}</p>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Salvando..." : editingUser ? "Salvar" : "Criar Funcionário"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
