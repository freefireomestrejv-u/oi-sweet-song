import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { usePlano } from "@/hooks/usePlano";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Building2, ChevronRight, LogOut, Plus, Loader2, AlertTriangle, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export default function SelecionarUnidade() {
  const { usuario, signOut } = useAuth();
  const { unidades, unidadeAtiva, selecionarUnidade, recarregar, loading, error, isUnidadeBloqueada, maxUnidades } = useUnidades();
  const { plano } = usePlano();
  const navigate = useNavigate();
  const [openNova, setOpenNova] = useState(false);
  const [nomeNova, setNomeNova] = useState("");
  const [criando, setCriando] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);

  const podeCriarUnidade = maxUnidades === null || maxUnidades >= 999 || unidades.length < maxUnidades;

  const handleSelecionar = (unidade: typeof unidades[0]) => {
    if (isUnidadeBloqueada(unidade)) {
      setUpgradeModalOpen(true);
      return;
    }
    selecionarUnidade(unidade);
    navigate("/");
  };

  const handleCriarUnidade = async () => {
    if (!nomeNova.trim() || !usuario) return;
    setCriando(true);
    try {
      const { data: meuEstab } = await supabase
        .from("estabelecimentos")
        .select("id, parent_id")
        .eq("id", usuario.estabelecimento_id)
        .single();

      const rootId = (meuEstab as any)?.parent_id ?? meuEstab?.id;

      if (!rootId) throw new Error("Estabelecimento não encontrado");

      const { data, error } = await supabase.rpc("criar_unidade_filha", {
        p_nome: nomeNova.trim(),
        p_parent_id: rootId,
      });

      if (error) throw error;
      if (!data) throw new Error("Falha ao criar unidade — verifique suas permissões");

      toast.success("Unidade criada com sucesso!");
      setOpenNova(false);
      setNomeNova("");
      recarregar();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao criar unidade");
    } finally {
      setCriando(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-bold text-foreground">Suas Unidades</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground hidden sm:block">{usuario?.nome}</span>
          <Button variant="ghost" size="icon" onClick={signOut}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <div className="max-w-lg mx-auto p-4 space-y-3">
        {error && (
          <div className="flex items-center gap-3 p-3 rounded-lg border border-destructive/30 bg-destructive/5">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
            <Button size="sm" variant="outline" onClick={recarregar}>Tentar novamente</Button>
          </div>
        )}

        <p className="text-sm text-muted-foreground">
          Selecione a unidade que deseja gerenciar:
        </p>

        {unidades.map((unidade) => {
          const isAtiva = unidadeAtiva?.id === unidade.id;
          const isRoot = !unidade.parent_id;
          const bloqueada = isUnidadeBloqueada(unidade);
          return (
            <Card
              key={unidade.id}
              className={`cursor-pointer transition-colors ${bloqueada ? "opacity-60 border-border" : isAtiva ? "border-primary bg-primary/5" : "hover:bg-accent/50"}`}
              onClick={() => handleSelecionar(unidade)}
            >
              <CardContent className="flex items-center gap-4 py-4 px-4">
                {bloqueada ? (
                  <Lock className="h-6 w-6 shrink-0 text-muted-foreground" />
                ) : (
                  <Building2 className={`h-6 w-6 shrink-0 ${isAtiva ? "text-primary" : "text-muted-foreground"}`} />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`font-semibold ${bloqueada ? "text-muted-foreground" : isAtiva ? "text-primary" : "text-foreground"}`}>
                      {unidade.nome}
                    </span>
                    {isRoot && unidades.length > 1 && (
                      <Badge variant="secondary" className="text-xs">Matriz</Badge>
                    )}
                    {isAtiva && !bloqueada && (
                      <Badge variant="default" className="text-xs">Ativa</Badge>
                    )}
                    {bloqueada && (
                      <Badge variant="outline" className="text-xs text-muted-foreground">Bloqueada</Badge>
                    )}
                  </div>
                  {!isRoot && !bloqueada && (
                    <p className="text-xs text-muted-foreground">Filial</p>
                  )}
                  {bloqueada && (
                    <p className="text-xs text-muted-foreground">Requer upgrade de plano</p>
                  )}
                </div>
                {bloqueada ? (
                  <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
              </CardContent>
            </Card>
          );
        })}

        {/* Botão criar nova unidade — apenas admin e se o plano permite */}
        {usuario?.tipo === "admin" && podeCriarUnidade && (
          <Button
            variant="outline"
            className="w-full gap-2"
            onClick={() => setOpenNova(true)}
          >
            <Plus className="h-4 w-4" />
            Nova Unidade
          </Button>
        )}

        {/* Se é admin mas plano não permite, mostrar botão desabilitado */}
        {usuario?.tipo === "admin" && !podeCriarUnidade && (
          <Button
            variant="outline"
            className="w-full gap-2 opacity-50"
            disabled
          >
            <Lock className="h-4 w-4" />
            Limite de unidades do plano atingido
          </Button>
        )}
      </div>

      {/* Modal Nova Unidade */}
      <Dialog open={openNova} onOpenChange={setOpenNova}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Nova Unidade</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label>Nome da unidade</Label>
              <Input
                value={nomeNova}
                onChange={(e) => setNomeNova(e.target.value)}
                placeholder="Ex: Filial Centro"
                onKeyDown={(e) => e.key === "Enter" && handleCriarUnidade()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpenNova(false)}>Cancelar</Button>
            <Button onClick={handleCriarUnidade} disabled={criando || !nomeNova.trim()}>
              {criando ? "Criando..." : "Criar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Upgrade */}
      <Dialog open={upgradeModalOpen} onOpenChange={setUpgradeModalOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-muted-foreground" />
              Unidade bloqueada
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-2">
            <p className="text-sm text-muted-foreground">
              Esta unidade está bloqueada no plano <strong>{plano?.nome ?? "Início"}</strong>. 
              Faça upgrade para o Plano Profissional ou Business para acessar todas as suas unidades.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpgradeModalOpen(false)}>Fechar</Button>
            <Button onClick={() => { setUpgradeModalOpen(false); navigate("/upgrade"); }}>
              Fazer Upgrade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
