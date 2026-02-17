import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Plus } from "lucide-react";

export default function Comandas() {
  const { usuario, loading } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: comandas = [], isLoading } = useQuery({
    queryKey: ["comandas", usuario?.estabelecimento_id],
    enabled: !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("comandas")
        .select("*")
        .eq("estabelecimento_id", usuario!.estabelecimento_id)
        .order("numero", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const criarMutation = useMutation({
    mutationFn: async () => {
      // Get next numero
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  const statusColor = (s: string) => {
    if (s === "aberta") return "default";
    if (s === "fechada") return "secondary";
    return "destructive";
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground flex-1">Comandas</h1>
        <Button size="sm" onClick={() => criarMutation.mutate()} disabled={criarMutation.isPending}>
          <Plus className="h-4 w-4 mr-1" /> Nova
        </Button>
      </header>

      <div className="max-w-4xl mx-auto p-4 space-y-2">
        {isLoading && <p className="text-muted-foreground">Carregando...</p>}

        {!isLoading && comandas.length === 0 && (
          <p className="text-muted-foreground text-sm">Nenhuma comanda registrada.</p>
        )}

        {comandas.map((c) => (
          <Card
            key={c.id}
            className="cursor-pointer hover:bg-accent/50 transition-colors"
            onClick={() => navigate(`/comandas/${c.id}`)}
          >
            <CardContent className="flex items-center justify-between py-3 px-4">
              <div className="flex items-center gap-3">
                <span className="font-bold text-foreground text-lg">#{c.numero}</span>
                <Badge variant={statusColor(c.status)}>{c.status}</Badge>
              </div>
              <span className="font-semibold text-foreground">
                R$ {Number(c.valor_total).toFixed(2)}
              </span>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
