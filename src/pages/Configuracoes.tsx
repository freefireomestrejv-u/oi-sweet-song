import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Boxes, ChevronRight } from "lucide-react";

export default function Configuracoes() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const { data: estabelecimento, isLoading } = useQuery({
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

  const updateMutation = useMutation({
    mutationFn: async (estilo: string) => {
      const { error } = await supabase
        .from("estabelecimentos")
        .update({ estilo_comanda: estilo })
        .eq("id", usuario!.estabelecimento_id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["estabelecimento"] });
      toast.success("Configuração salva");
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
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b px-4 py-3 flex items-center gap-3">
        <Link to="/">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <h1 className="text-xl font-bold text-foreground">Configurações</h1>
      </header>

      <div className="max-w-2xl mx-auto p-4 space-y-4">
        {/* Insumos link */}
        <Link to="/insumos">
          <Card className="hover:border-primary/50 transition-colors cursor-pointer">
            <CardContent className="py-4 px-4 flex items-center gap-3">
              <div className="rounded-lg bg-primary/10 p-2">
                <Boxes className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="font-medium text-foreground">Insumos</p>
                <p className="text-xs text-muted-foreground">Gerencie ingredientes e custos dinâmicos</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </CardContent>
          </Card>
        </Link>

        {isLoading ? (
          <p className="text-muted-foreground">Carregando...</p>
        ) : (
          <Card>
            <CardContent className="py-4 px-4 space-y-4">
              <div className="space-y-2">
                <Label>Estilo de Comanda</Label>
                <Select
                  value={estabelecimento?.estilo_comanda ?? "numero_sequencial"}
                  onValueChange={(v) => updateMutation.mutate(v)}
                  disabled={updateMutation.isPending}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="numero_sequencial">Número Sequencial</SelectItem>
                    <SelectItem value="numero_mesa">Número da Mesa</SelectItem>
                    <SelectItem value="nome_cliente">Nome do Cliente</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Define como novas comandas serão identificadas.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
