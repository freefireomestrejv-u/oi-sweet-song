import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Phone, Plus, Send, Clock, CheckCheck, Users, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Chamada {
  id: string;
  emitido_por: string;
  destinatario_id: string | null;
  conteudo: string;
  criado_em: string;
  visto_em: string | null;
  visto_por: string | null;
}

interface UsuarioSimples {
  id: string;
  nome: string;
  tipo: string;
}

export default function Chamadas() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const [chamadas, setChamadas] = useState<Chamada[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioSimples[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [conteudo, setConteudo] = useState("");
  const [destinatario, setDestinatario] = useState<string>("todos");
  const [sending, setSending] = useState(false);
  const [usuarioNomes, setUsuarioNomes] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();

  const { isLoading: loading } = useQuery({
    queryKey: ["chamadas-list", estabId],
    enabled: !!estabId,
    queryFn: async () => {
      const [chamadasRes, usuariosRes] = await Promise.all([
        supabase
          .from("chamadas" as any)
          .select("*")
          .eq("estabelecimento_id", estabId!)
          .order("criado_em", { ascending: false })
          .limit(100),
        supabase
          .from("usuarios")
          .select("id, nome, tipo")
          .eq("estabelecimento_id", estabId!)
          .eq("ativo", true),
      ]);

      if (chamadasRes.data) setChamadas(chamadasRes.data as unknown as Chamada[]);
      if (usuariosRes.data) {
        setUsuarios(usuariosRes.data as UsuarioSimples[]);
        const nomes: Record<string, string> = {};
        (usuariosRes.data as UsuarioSimples[]).forEach(u => { nomes[u.id] = u.nome; });
        setUsuarioNomes(nomes);
      }
      return { chamadas: chamadasRes.data, usuarios: usuariosRes.data };
    },
  });

  const fetchAll = () => {
    queryClient.invalidateQueries({ queryKey: ["chamadas-list", estabId] });
  };

  const handleSend = async () => {
    if (!conteudo.trim() || !estabId || !usuario) return;
    if (conteudo.trim().length > 200) {
      toast.error("Máximo de 200 caracteres");
      return;
    }
    setSending(true);
    try {
      const payload: any = {
        estabelecimento_id: estabId,
        emitido_por: usuario.id,
        conteudo: conteudo.trim(),
      };
      if (destinatario !== "todos") {
        payload.destinatario_id = destinatario;
      }
      const { error } = await supabase.from("chamadas" as any).insert(payload);
      if (error) throw error;
      toast.success("Chamada enviada!");
      setDialogOpen(false);
      setConteudo("");
      setDestinatario("todos");
      fetchAll();
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao enviar chamada");
    } finally {
      setSending(false);
    }
  };

  return (
      <div className="min-h-full p-4 md:p-8 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-400/10">
              <Phone className="h-5 w-5 text-orange-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">Chamadas</h1>
              <p className="text-sm text-muted-foreground">Comunique-se rapidamente com sua equipe — chame alguém, avise sobre algo ou envie um recado importante.</p>
            </div>
          </div>
          <Button onClick={() => setDialogOpen(true)} className="bg-orange-500 text-white hover:bg-orange-400 font-bold rounded-xl gap-2">
            <Plus className="h-4 w-4" /> Nova Chamada
          </Button>
        </div>

        {/* History */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-orange-400 border-t-transparent" />
          </div>
        ) : chamadas.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Phone className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-muted-foreground font-medium">Nenhuma chamada ainda</p>
            <p className="text-sm text-muted-foreground mt-1">Envie sua primeira chamada para a equipe</p>
          </div>
        ) : (
          <div className="space-y-3">
            {chamadas.map(ch => {
              const emitidoPorNome = usuarioNomes[ch.emitido_por] || "Desconhecido";
              const destNome = ch.destinatario_id ? (usuarioNomes[ch.destinatario_id] || "Desconhecido") : "Todos";
              const vistoPorNome = ch.visto_por ? (usuarioNomes[ch.visto_por] || "Alguém") : null;
              const isVisto = !!ch.visto_em;

              return (
                <div
                  key={ch.id}
                  className={cn(
                    "rounded-2xl border p-4 space-y-2 transition-all",
                    isVisto
                      ? "border-border bg-card/30"
                      : "border-orange-400/20 bg-orange-400/5"
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground font-medium">{ch.conteudo}</p>
                    </div>
                    {isVisto ? (
                      <div className="flex items-center gap-1 text-orange-400 shrink-0">
                        <CheckCheck className="h-4 w-4" />
                        <span className="text-[10px] font-medium">Visto</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 text-amber-400 shrink-0">
                        <Clock className="h-4 w-4" />
                        <span className="text-[10px] font-medium">Pendente</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-4 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <User className="h-3 w-3" />
                      De: <strong className="text-foreground">{emitidoPorNome}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      {ch.destinatario_id ? <User className="h-3 w-3" /> : <Users className="h-3 w-3" />}
                      Para: <strong className="text-foreground">{destNome}</strong>
                    </span>
                    <span>
                      {format(new Date(ch.criado_em), "dd/MM HH:mm", { locale: ptBR })}
                    </span>
                    {isVisto && vistoPorNome && (
                      <span className="text-orange-400">
                        Visto por {vistoPorNome} às {format(new Date(ch.visto_em!), "HH:mm")}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* New Chamada Dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Nova Chamada</DialogTitle>
              <DialogDescription className="text-muted-foreground">
                Envie uma chamada rápida para sua equipe. Ideal para avisar alguém à distância ou comunicar algo urgente.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground font-medium">Quem vai receber?</label>
                <Select value={destinatario} onValueChange={setDestinatario}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">
                      <span className="flex items-center gap-2"><Users className="h-4 w-4 text-orange-400" /> Todos</span>
                    </SelectItem>
                    {usuarios.filter(u => u.id !== usuario?.id).map(u => (
                      <SelectItem key={u.id} value={u.id}>
                        <span className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          {u.nome}
                          <span className="text-[10px] text-muted-foreground ml-1">({u.tipo})</span>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm text-muted-foreground font-medium">Mensagem</label>
                <Textarea
                  value={conteudo}
                  onChange={e => setConteudo(e.target.value.slice(0, 200))}
                  placeholder="Ex: Venha ao balcão, cliente esperando..."
                  rows={3}
                  maxLength={200}
                  className="resize-none"
                />
                <p className="text-[10px] text-muted-foreground text-right">{conteudo.length}/200</p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSend} disabled={sending || !conteudo.trim()} className="bg-orange-500 text-white hover:bg-orange-400 font-bold gap-2">
                {sending ? "Enviando..." : <><Send className="h-4 w-4" /> Enviar</>}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
  );
}
