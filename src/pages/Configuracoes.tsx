import { useAuth } from "@/hooks/useAuth";
import { Navigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Settings } from "lucide-react";
import AdicionaisConfig from "@/components/configuracoes/AdicionaisConfig";

export default function Configuracoes() {
  const { usuario, loading } = useAuth();
  const queryClient = useQueryClient();

  const { data: estabelecimento, isLoading: loadingEstab } = useQuery({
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

  const updateEstabMutation = useMutation({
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
        {loadingEstab ? (
          <p className="text-muted-foreground text-sm">Carregando...</p>
        ) : (
          <Card>
            <CardContent className="py-4 px-4 space-y-4">
              <div className="flex items-center gap-2 mb-1">
                <Settings className="h-4 w-4 text-primary" />
                <span className="text-sm font-semibold text-foreground">Geral</span>
              </div>
              <div className="space-y-2">
                <Label>Estilo de Comanda</Label>
                <Select
                  value={estabelecimento?.estilo_comanda ?? "numero_sequencial"}
                  onValueChange={(v) => updateEstabMutation.mutate(v)}
                  disabled={updateEstabMutation.isPending}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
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

        {/* Adicionais configuráveis */}
        <Card>
          <CardContent className="py-4 px-4">
            <AdicionaisConfig />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
