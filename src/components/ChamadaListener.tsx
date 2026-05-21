import { useEffect, useRef, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ChamadaPendente {
  id: string;
  conteudo: string;
  emitido_por: string;
  emitido_por_nome?: string;
  criado_em: string;
}

// Pleasant notification sound using Web Audio API
function playNotificationSound(audioCtxRef: React.MutableRefObject<AudioContext | null>) {
  try {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    const ctx = audioCtxRef.current;
    const now = ctx.currentTime;

    // Two-tone gentle chime
    const frequencies = [523.25, 659.25]; // C5, E5
    frequencies.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0, now + i * 0.15);
      gain.gain.linearRampToValueAtTime(0.15, now + i * 0.15 + 0.05);
      gain.gain.linearRampToValueAtTime(0, now + i * 0.15 + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.15);
      osc.stop(now + i * 0.15 + 0.5);
    });
  } catch {
    // Audio not available
  }
}

export function ChamadaListener() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;
  const [pendentes, setPendentes] = useState<ChamadaPendente[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Fetch usuario names
  const fetchNome = useCallback(async (userId: string): Promise<string> => {
    const { data } = await supabase
      .from("usuarios")
      .select("nome")
      .eq("id", userId)
      .single();
    return (data as any)?.nome || "Alguém";
  }, []);

  // Start repeating sound
  useEffect(() => {
    if (pendentes.length > 0) {
      // Play immediately
      playNotificationSound(audioCtxRef);
      // Repeat every 4 seconds
      intervalRef.current = setInterval(() => {
        playNotificationSound(audioCtxRef);
      }, 4000);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [pendentes.length]);

  // Subscribe to realtime inserts
  useEffect(() => {
    if (!estabId || !usuario) return;

    const channel = supabase
      .channel("chamadas-listener")
      .on(
        "postgres_changes" as any,
        {
          event: "INSERT",
          schema: "public",
          table: "chamadas",
          filter: `estabelecimento_id=eq.${estabId}`,
        },
        async (payload: any) => {
          const row = payload.new;
          // Skip if I sent it
          if (row.emitido_por === usuario.id) return;
          // Skip if it's targeted to someone else
          if (row.destinatario_id && row.destinatario_id !== usuario.id) return;

          const nome = await fetchNome(row.emitido_por);
          setPendentes(prev => [...prev, {
            id: row.id,
            conteudo: row.conteudo,
            emitido_por: row.emitido_por,
            emitido_por_nome: nome,
            criado_em: row.criado_em,
          }]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [estabId, usuario?.id]);

  const markAsVisto = async (chamadaId: string) => {
    if (!usuario) return;
    await supabase
      .from("chamadas" as any)
      .update({ visto_em: new Date().toISOString(), visto_por: usuario.id } as any)
      .eq("id", chamadaId);
    setPendentes(prev => prev.filter(c => c.id !== chamadaId));
  };

  if (pendentes.length === 0) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm mx-4 space-y-3">
        {pendentes.map(ch => (
          <div
            key={ch.id}
            className={cn(
              "rounded-2xl border border-orange-400/30 bg-zinc-950 p-5 shadow-2xl shadow-orange-400/10",
              "animate-in fade-in zoom-in-95 duration-300"
            )}
          >
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-2xl bg-orange-400/10 flex items-center justify-center shrink-0 animate-pulse">
                <Phone className="h-5 w-5 text-orange-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs text-orange-400 font-bold uppercase tracking-wider mb-1">Chamada recebida</p>
                <p className="text-sm text-white font-medium">{ch.conteudo}</p>
                <p className="text-[11px] text-zinc-500 mt-1.5">
                  De: <strong className="text-zinc-300">{ch.emitido_por_nome}</strong>
                </p>
              </div>
            </div>
            <Button
              onClick={() => markAsVisto(ch.id)}
              className="w-full mt-4 bg-orange-500 text-white hover:bg-orange-400 font-bold rounded-xl gap-2"
            >
              Visto
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
