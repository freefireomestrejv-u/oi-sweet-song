import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { User, Plus, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type FiadoCliente = {
  id: string;
  nome: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  estabelecimentoId: string;
  comandaId: string;
  valorTotal: number;
  onSuccess: () => void;
};

export function FiadoModal({ open, onOpenChange, estabelecimentoId, comandaId, valorTotal, onSuccess }: Props) {
  const [step, setStep] = useState<"pergunta" | "novo" | "existente">("pergunta");
  const [nomeNovo, setNomeNovo] = useState("");
  const [clientes, setClientes] = useState<FiadoCliente[]>([]);
  const [clienteSelecionado, setClienteSelecionado] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setStep("pergunta");
      setNomeNovo("");
      setClienteSelecionado(null);
      // Fetch existing clients
      (supabase as any)
        .from("fiado_clientes")
        .select("id, nome")
        .eq("estabelecimento_id", estabelecimentoId)
        .order("nome")
        .then(({ data }: any) => {
          setClientes(data ?? []);
        });
    }
  }, [open, estabelecimentoId]);

  const criarFiado = async (clienteId: string) => {
    setLoading(true);
    try {
      // Create fiado_comanda record
      const { error } = await (supabase as any)
        .from("fiado_comandas")
        .insert({
          estabelecimento_id: estabelecimentoId,
          cliente_id: clienteId,
          comanda_id: comandaId,
          valor_original: valorTotal,
          valor_pago: 0,
          status: "pendente",
        });

      if (error) throw error;

      toast.success("Comanda registrada como fiado!");
      onOpenChange(false);
      onSuccess();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao registrar fiado");
    } finally {
      setLoading(false);
    }
  };

  const handleNovoCliente = async () => {
    if (!nomeNovo.trim()) return;
    setLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from("fiado_clientes")
        .insert({ estabelecimento_id: estabelecimentoId, nome: nomeNovo.trim() })
        .select()
        .single();

      if (error) throw error;
      await criarFiado(data.id);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao criar cliente");
      setLoading(false);
    }
  };

  const handleClienteExistente = async () => {
    if (!clienteSelecionado) return;
    await criarFiado(clienteSelecionado);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Fiado</DialogTitle>
        </DialogHeader>

        {step === "pergunta" && (
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground text-center">
              Este cliente já tem histórico de fiado?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Button
                variant="outline"
                className="h-20 flex-col gap-2 rounded-xl"
                onClick={() => setStep("novo")}
              >
                <Plus className="h-5 w-5" />
                <span className="text-sm">Não, é novo</span>
              </Button>
              <Button
                variant="outline"
                className="h-20 flex-col gap-2 rounded-xl"
                onClick={() => {
                  if (clientes.length === 0) {
                    toast.info("Nenhum cliente de fiado cadastrado. Crie um novo.");
                    setStep("novo");
                  } else {
                    setStep("existente");
                  }
                }}
              >
                <User className="h-5 w-5" />
                <span className="text-sm">Sim, já existe</span>
              </Button>
            </div>
          </div>
        )}

        {step === "novo" && (
          <div className="space-y-4 py-2">
            <Input
              placeholder="Nome do cliente"
              value={nomeNovo}
              onChange={(e) => setNomeNovo(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleNovoCliente()}
              autoFocus
            />
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("pergunta")}>Voltar</Button>
              <Button onClick={handleNovoCliente} disabled={!nomeNovo.trim() || loading}>
                {loading ? "Registrando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === "existente" && (
          <div className="space-y-4 py-2">
            <div className="max-h-60 overflow-y-auto space-y-1">
              {clientes.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setClienteSelecionado(c.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-3 rounded-xl text-left transition-colors",
                    clienteSelecionado === c.id
                      ? "bg-primary/10 border border-primary/30"
                      : "hover:bg-accent border border-transparent"
                  )}
                >
                  <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                    {c.nome.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium text-foreground flex-1">{c.nome}</span>
                  {clienteSelecionado === c.id && <Check className="h-4 w-4 text-primary" />}
                </button>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setStep("pergunta")}>Voltar</Button>
              <Button onClick={handleClienteExistente} disabled={!clienteSelecionado || loading}>
                {loading ? "Registrando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
