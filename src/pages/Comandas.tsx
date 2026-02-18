import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ArrowLeft, Plus } from "lucide-react";
import { format } from "date-fns";

export default function Comandas() {
  const { usuario, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [modalValue, setModalValue] = useState("");
  const [filtro, setFiltro] = useState("todas");

  const { data: estabelecimento } = useQuery({
    queryKey: ["estabelecimento", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("estabelecimentos")
        .select("*")
        .eq("id", usuario!.estabelecimento_id)
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Fetch usuarios for responsável names and filter dropdown
  const { data: usuarios = [] } = useQuery({
    queryKey: ["usuarios", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("usuarios")
        .select("id, nome, tipo")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .eq("ativo", true);
      if (error) throw error;
      return data;
    },
  });

  const { data: comandas = [], isLoading } = useQuery({
    queryKey: ["comandas", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Realtime subscription for comandas
  useEffect(() => {
    if (!usuario?.estabelecimento_id) return;

    const channel = supabase
      .channel("comandas-realtime")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comandas",
          filter: `estabelecimento_id=eq.${usuario.estabelecimento_id}`,
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["comandas", usuario.estabelecimento_id] });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "comanda_itens",
        },
        () => {
          // Invalidate all comanda-related queries to pick up total changes
          queryClient.invalidateQueries({ queryKey: ["comandas", usuario.estabelecimento_id] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [usuario?.estabelecimento_id, queryClient]);

  const estilo = estabelecimento?.estilo_comanda ?? "numero_sequencial";

  const criarMutation = useMutation({
    mutationFn: async (extra?: { numero_mesa?: string; nome_cliente?: string }) => {
      const { data: maxRow } = await supabase
        .from("comandas")
        .select("numero")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("numero", { ascending: false })
        .limit(1)
        .single();

      const nextNumero = (maxRow?.numero ?? 0) + 1;

      const { data, error } = await supabase
        .from("comandas")
        .insert({
          estabelecimento_id: usuario!.estabelecimento_id,
          numero: nextNumero,
          criada_por: usuario!.id,
          numero_mesa: extra?.numero_mesa ?? null,
          nome_cliente: extra?.nome_cliente ?? null,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["comandas"] });
      navigate(`/comandas/${data.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const handleNova = () => {
    if (estilo === "numero_sequencial") {
      criarMutation.mutate({});
    } else {
      setModalValue("");
      setModalOpen(true);
    }
  };

  const handleModalConfirm = () => {
    if (!modalValue.trim()) {
      toast.error(estilo === "numero_mesa" ? "Informe o número da mesa" : "Informe o nome do cliente");
      return;
    }
    setModalOpen(false);
    if (estilo === "numero_mesa") {
      criarMutation.mutate({ numero_mesa: modalValue.trim() });
    } else {
      criarMutation.mutate({ nome_cliente: modalValue.trim() });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  // Build usuario name map
  const nomeMap = new Map(usuarios.map((u) => [u.id, u.nome]));

  // Filter logic
  const applyFilter = (list: typeof comandas) => {
    if (filtro === "todas") return list;
    if (filtro === "minhas") return list.filter((c) => c.criada_por === usuario.id);
    // filtro is a specific user id
    return list.filter((c) => c.criada_por === filtro);
  };

  const abertas = applyFilter(comandas.filter((c) => c.status === "aberta"));
  const fechadas = applyFilter(comandas.filter((c) => c.status === "fechada" || c.status === "cancelada"));

  const statusColor = (s: string) => {
    if (s === "aberta") return "default" as const;
    if (s === "fechada") return "secondary" as const;
    return "destructive" as const;
  };

  const comandaLabel = (c: typeof comandas[0]) => {
    if (c.nome_cliente) return `Cliente: ${c.nome_cliente}`;
    if (c.numero_mesa) return `Mesa ${c.numero_mesa}`;
    return `#${c.numero}`;
  };

  const formaLabel = (f: string | null) => {
    if (!f) return "";
    const map: Record<string, string> = { dinheiro: "Dinheiro", credito: "Crédito", debito: "Débito", pix: "PIX" };
    return map[f] ?? f;
  };

  const renderCard = (c: typeof comandas[0]) => (
    <Card
      key={c.id}
      className="cursor-pointer hover:bg-accent/50 transition-colors"
      onClick={() => navigate(`/comandas/${c.id}`)}
    >
      <CardContent className="flex flex-col gap-1 py-3 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-bold text-foreground text-lg">{comandaLabel(c)}</span>
            {(c as any).numero_diario > 0 && (
              <span className="text-xs font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                #{(c as any).numero_diario}
              </span>
            )}
            <Badge variant={statusColor(c.status)}>{c.status}</Badge>
            {c.forma_pagamento && (
              <span className="text-xs text-muted-foreground">{formaLabel(c.forma_pagamento)}</span>
            )}
          </div>
          <span className="font-semibold text-foreground">
            R$ {Number(c.valor_total).toFixed(2)}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Resp: {nomeMap.get(c.criada_por) ?? "—"}</span>
          <span>{format(new Date(c.created_at), "dd/MM HH:mm")}</span>
        </div>
      </CardContent>
    </Card>
  );

  // Atendentes for filter dropdown
  const atendentes = usuarios.filter((u) => u.id !== usuario.id);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Comandas</h1>
        <Button size="sm" onClick={handleNova} disabled={criarMutation.isPending}>
          <Plus className="h-4 w-4 mr-1" /> Nova
        </Button>
      </header>

      <div className="max-w-4xl mx-auto p-4 space-y-3">
        {/* Filter */}
        <div className="flex items-center gap-2">
          <Select value={filtro} onValueChange={setFiltro}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Filtrar por" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="minhas">Minhas</SelectItem>
              {atendentes.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Carregando...</p>
        ) : (
          <Tabs defaultValue="abertas">
            <TabsList>
              <TabsTrigger value="abertas">Abertas ({abertas.length})</TabsTrigger>
              <TabsTrigger value="fechadas">Fechadas ({fechadas.length})</TabsTrigger>
            </TabsList>
            <TabsContent value="abertas" className="space-y-2 mt-3">
              {abertas.length === 0 && (
                <p className="text-muted-foreground text-sm">Nenhuma comanda aberta.</p>
              )}
              {abertas.map(renderCard)}
            </TabsContent>
            <TabsContent value="fechadas" className="space-y-2 mt-3">
              {fechadas.length === 0 && (
                <p className="text-muted-foreground text-sm">Nenhuma comanda fechada.</p>
              )}
              {fechadas.map(renderCard)}
            </TabsContent>
          </Tabs>
        )}
      </div>

      {/* Modal for mesa/cliente */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {estilo === "numero_mesa" ? "Número da Mesa" : "Nome do Cliente"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={(e) => { e.preventDefault(); handleModalConfirm(); }} className="space-y-4">
            <div className="space-y-2">
              <Label>{estilo === "numero_mesa" ? "Mesa" : "Cliente"}</Label>
              <Input
                value={modalValue}
                onChange={(e) => setModalValue(e.target.value)}
                placeholder={estilo === "numero_mesa" ? "Ex: 12" : "Ex: João"}
                autoFocus
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={criarMutation.isPending}>
              {criarMutation.isPending ? "Criando..." : "Criar Comanda"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
