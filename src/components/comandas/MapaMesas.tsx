import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Armchair, Clock } from "lucide-react";
import { useCheckPermissao } from "@/hooks/useCheckPermissao";
import { useCaixaAtivo } from "@/hooks/useCaixaAtivo";
import { formatBRL } from "@/utils/format";

function tempoAberto(createdAt: string): string {
  const diff = Date.now() - new Date(createdAt).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${m}min`;
}

interface MapaMesasProps {
  totalMesas: number;
  comandas: any[];
  onCaixaFechado: () => void;
}

export default function MapaMesas({ totalMesas, comandas, onCaixaFechado }: MapaMesasProps) {
  const navigate = useNavigate();
  const checkPermissao = useCheckPermissao();
  const { data: caixaAtivo } = useCaixaAtivo();

  // Map mesa number -> comanda
  const mesaMap = useMemo(() => {
    const map: Record<string, any> = {};
    for (const c of comandas) {
      if (c.status === "aberta" && c.numero_mesa) {
        map[c.numero_mesa] = c;
      }
    }
    return map;
  }, [comandas]);

  const mesas = Array.from({ length: totalMesas }, (_, i) => i + 1);

  function handleClick(num: number) {
    const comanda = mesaMap[String(num)];
    if (comanda) {
      navigate(`/comandas/${comanda.id}`);
    } else {
      if (!checkPermissao("comandas", "criar")) return;
      if (!caixaAtivo) {
        onCaixaFechado();
        return;
      }
      navigate("/comandas/nova", { state: { numero_mesa: String(num) } });
    }
  }

  const isOdd = mesas.length % 2 !== 0;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pb-24">
      {mesas.map((num, idx) => {
        const comanda = mesaMap[String(num)];
        const ocupada = !!comanda;
        const isLastAndAlone = isOdd && idx === mesas.length - 1;

        return (
          <button
            key={num}
            onClick={() => handleClick(num)}
            className={`relative flex flex-col items-center justify-center gap-2 rounded-[1.5rem] border p-5 min-h-[120px] transition-all cursor-pointer ${
              ocupada
                ? "border-red-500/30 bg-red-500/10 hover:bg-red-500/15 hover:border-red-500/50"
                : "border-orange-500/20 bg-orange-500/5 hover:bg-orange-500/10 hover:border-orange-500/40"
            } ${isLastAndAlone ? "col-span-2 sm:col-span-1 max-w-[50%] mx-auto sm:max-w-none" : ""}`}
          >
            <span className={`text-2xl font-black ${ocupada ? "text-red-400" : "text-orange-400"}`}>
              {num}
            </span>

            {ocupada ? (
              <div className="flex flex-col items-center gap-1 text-center">
                {comanda.nome_cliente && (
                  <span className="text-[11px] font-semibold text-white/80 truncate max-w-full">
                    {comanda.nome_cliente}
                  </span>
                )}
                <span className="text-xs font-bold text-red-300">
                  {formatBRL(comanda.valor_total)}
                </span>
                <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {tempoAberto(comanda.created_at)}
                </span>
              </div>
            ) : (
              <Armchair className="h-5 w-5 text-orange-500/60" />
            )}

            <span className={`absolute top-2 right-3 text-[9px] font-bold uppercase tracking-wider ${
              ocupada ? "text-red-400/70" : "text-orange-500/50"
            }`}>
              {ocupada ? "Ocupada" : "Livre"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
