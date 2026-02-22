/**
 * Formata um valor numérico como moeda brasileira (BRL).
 * Ex: 1234.56 → "R$ 1.234,56"
 */
export function formatBRL(val: number): string {
  return Number(val).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Formata um valor abreviado para dashboards.
 * Ex: 318600 → "R$ 318,6K"
 */
export function formatBRLShort(val: number): string {
  if (val >= 1_000_000)
    return `R$ ${(val / 1_000_000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`;
  if (val >= 1_000)
    return `R$ ${(val / 1_000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}K`;
  return formatBRL(val);
}
