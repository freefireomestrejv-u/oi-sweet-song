import { format, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { getDataBrasilia } from "@/utils/dataBrasilia";

/**
 * Calcula o ciclo financeiro atual baseado no dia de fechamento configurado.
 * 
 * - Ciclo = do dia X do mês anterior até o dia X-1 do mês atual
 * - Exemplo: dia_fechamento = 20 → ciclo de 20/jan até 19/fev
 * - Se dia não existir no mês (ex: 31 em fev), usa último dia do mês como fallback
 */
export function getCicloAtual(diaFechamento: number, referencia?: Date): { inicio: Date; fim: Date; label: string } {
  const hoje = referencia ?? getDataBrasilia();
  const dia = Math.max(1, Math.min(31, diaFechamento));

  if (dia === 1) {
    const inicio = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fim = endOfMonth(hoje);
    const label = `${format(inicio, "dd/MM", { locale: ptBR })} a ${format(fim, "dd/MM/yyyy", { locale: ptBR })}`;
    return { inicio, fim, label };
  }

  // Calcular data de fechamento deste mês (clamped ao último dia do mês)
  const lastDayThisMonth = endOfMonth(new Date(hoje.getFullYear(), hoje.getMonth(), 1)).getDate();
  const diaClampedThisMonth = Math.min(dia, lastDayThisMonth);
  const fechamentoEsteMes = new Date(hoje.getFullYear(), hoje.getMonth(), diaClampedThisMonth);

  let inicio: Date;
  let fim: Date;

  if (hoje < fechamentoEsteMes) {
    // Estamos antes do fechamento — ciclo começou no mês anterior
    const lastDayPrevMonth = endOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1)).getDate();
    const diaClampedPrev = Math.min(dia, lastDayPrevMonth);
    inicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, diaClampedPrev);
    fim = new Date(fechamentoEsteMes.getTime() - 86400000); // dia anterior ao fechamento
    // Ajustar para fim do dia
    fim.setHours(23, 59, 59, 999);
  } else {
    // Estamos no fechamento ou depois — ciclo começa hoje (no dia do fechamento)
    inicio = fechamentoEsteMes;
    const lastDayNextMonth = endOfMonth(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)).getDate();
    const diaClampedNext = Math.min(dia, lastDayNextMonth);
    const proximoFechamento = new Date(hoje.getFullYear(), hoje.getMonth() + 1, diaClampedNext);
    fim = new Date(proximoFechamento.getTime() - 86400000);
    fim.setHours(23, 59, 59, 999);
  }

  const label = `${format(inicio, "dd/MM", { locale: ptBR })} a ${format(fim, "dd/MM/yyyy", { locale: ptBR })}`;
  return { inicio, fim, label };
}

/**
 * Calcula o ciclo anterior ao ciclo atual (para comparações)
 */
export function getCicloAnterior(diaFechamento: number, referencia?: Date): { inicio: Date; fim: Date; label: string } {
  const cicloAtual = getCicloAtual(diaFechamento, referencia);
  // O ciclo anterior termina 1 dia antes do início do ciclo atual
  const fimAnterior = new Date(cicloAtual.inicio.getTime() - 86400000);
  fimAnterior.setHours(23, 59, 59, 999);
  return getCicloAtual(diaFechamento, fimAnterior);
}
