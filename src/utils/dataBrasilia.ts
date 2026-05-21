/**
 * Retorna a data/hora atual no timezone de Brasília (America/Sao_Paulo).
 * Sempre usar esta função ao invés de `new Date()` para cálculos de data no sistema.
 */
export function getDataBrasilia(): Date {
  // Gera uma string ISO no fuso de SP e re-parseia como Date local
  const now = new Date();
  const brString = now.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" });
  return new Date(brString);
}

/**
 * Retorna a data de hoje em Brasília no formato "YYYY-MM-DD".
 */
export function getHojeBrasilia(): string {
  const d = getDataBrasilia();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
