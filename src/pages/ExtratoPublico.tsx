import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatBRL } from "@/utils/format";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, ChevronRight, ArrowLeft, Clock, ShoppingBag, AlertCircle } from "lucide-react";

type ComandaItem = {
  nome_produto: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
};

type FiadoComanda = {
  id: string;
  comanda_id: string | null;
  valor_original: number;
  valor_pago: number;
  status: string;
  criado_em: string;
  quitado_em: string | null;
  comanda_numero?: number;
  itens: ComandaItem[];
};

function StatusBadge({ status, valorPago }: { status: string; valorPago: number }) {
  const isParcial = status === "pendente" && valorPago > 0;
  const isQuitado = status === "quitado";
  const bg = isQuitado ? "bg-emerald-50 text-emerald-700 border-emerald-200" : isParcial ? "bg-amber-50 text-amber-700 border-amber-200" : "bg-red-50 text-red-700 border-red-200";
  const label = isQuitado ? "Quitado" : isParcial ? "Parcialmente pago" : "Em aberto";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${bg}`}>
      {label}
    </span>
  );
}

export default function ExtratoPublico() {
  const { clienteId } = useParams<{ clienteId: string }>();
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const [selectedComanda, setSelectedComanda] = useState<FiadoComanda | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ["extrato-publico", clienteId],
    queryFn: async () => {
      if (!clienteId) throw new Error("ID inválido");

      const { data: cliente, error: cErr } = await supabase
        .from("fiado_clientes")
        .select("id, nome, estabelecimento_id")
        .eq("id", clienteId)
        .single();
      if (cErr || !cliente) throw new Error("Cliente não encontrado");

      const { data: estab } = await supabase
        .from("estabelecimentos")
        .select("nome, tema")
        .eq("id", cliente.estabelecimento_id)
        .single();

      const { data: comandas } = await supabase
        .from("fiado_comandas")
        .select("id, comanda_id, valor_original, valor_pago, status, criado_em, quitado_em")
        .eq("cliente_id", clienteId)
        .order("criado_em", { ascending: false });

      const enriched: FiadoComanda[] = await Promise.all(
        (comandas ?? []).map(async (fc: any) => {
          let itens: ComandaItem[] = [];
          let comanda_numero: number | undefined;
          if (fc.comanda_id) {
            const [{ data: ci }, { data: cmd }] = await Promise.all([
              supabase.from("comanda_itens").select("nome_produto, quantidade, preco_unitario, subtotal").eq("comanda_id", fc.comanda_id),
              supabase.from("comandas").select("numero").eq("id", fc.comanda_id).single(),
            ]);
            itens = (ci ?? []) as ComandaItem[];
            comanda_numero = (cmd as any)?.numero;
          }
          return { ...fc, itens, comanda_numero };
        })
      );

      return {
        nomeCliente: cliente.nome,
        nomeEstabelecimento: estab?.nome ?? "Estabelecimento",
        tema: (estab as any)?.tema ?? "dark",
        comandas: enriched,
      };
    },
    enabled: !!clienteId,
  });

  // Apply establishment theme to the page
  const tema = data?.tema ?? "dark";
  const isDark = tema === "dark" || (tema === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, [isDark]);

  // Theme-adaptive colors
  const t = {
    bg: isDark ? "#0a0a0a" : "#f8f8f8",
    card: isDark ? "#18181b" : "#fff",
    cardBorder: isDark ? "#27272a" : "#f4f4f5",
    text: isDark ? "#fafafa" : "#18181b",
    textSecondary: isDark ? "#a1a1aa" : "#71717a",
    textMuted: isDark ? "#71717a" : "#a1a1aa",
    subtle: isDark ? "#27272a" : "#fafafa",
    shadow: isDark ? "0 1px 4px rgba(0,0,0,0.3)" : "0 1px 4px rgba(0,0,0,0.04)",
    shadowHeavy: isDark ? "0 4px 20px rgba(0,0,0,0.4)" : "0 4px 20px rgba(0,0,0,0.08)",
    shadowWelcome: isDark ? "0 8px 40px rgba(0,0,0,0.5)" : "0 8px 40px rgba(0,0,0,0.08)",
    welcomeBg: isDark ? "linear-gradient(180deg, #1c1410 0%, #0a0a0a 100%)" : "linear-gradient(180deg, #fff7ed 0%, #f8f8f8 100%)",
    hoverBorder: isDark ? "#fb923c60" : "#fb923c40",
    hoverShadow: isDark ? "0 2px 8px rgba(251,146,60,0.2)" : "0 2px 8px rgba(251,146,60,0.1)",
    divider: isDark ? "#27272a" : "#f4f4f5",
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: t.bg }}>
        <Loader2 className="h-8 w-8 animate-spin" style={{ color: "#fb923c" }} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: t.bg }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <AlertCircle style={{ width: 48, height: 48, color: t.textMuted, margin: "0 auto 12px" }} />
          <p style={{ fontSize: 16, fontWeight: 700, color: t.text }}>Extrato não encontrado</p>
          <p style={{ fontSize: 13, color: t.textMuted, marginTop: 4 }}>Verifique o link e tente novamente.</p>
        </div>
      </div>
    );
  }

  const { nomeCliente, nomeEstabelecimento, comandas } = data;
  const abertas = comandas.filter((c) => c.status === "pendente");
  const totalAberto = abertas.reduce((s, c) => s + (Number(c.valor_original) - Number(c.valor_pago)), 0);

  // ── Welcome screen ──
  if (!welcomeDismissed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: t.welcomeBg }}>
        <div style={{
          background: t.card, borderRadius: 24, padding: 32, maxWidth: 380, width: "100%",
          boxShadow: t.shadowWelcome, textAlign: "center",
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: 16, background: "linear-gradient(135deg, #fb923c, #f59e0b)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 20px", color: "#fff", fontWeight: 800, fontSize: 24,
          }}>V</div>
          <p style={{ fontSize: 20, fontWeight: 800, color: t.text, margin: "0 0 4px" }}>
            Olá, {nomeCliente}! 👋
          </p>
          <p style={{ fontSize: 13, color: t.textSecondary, margin: "0 0 20px", lineHeight: 1.6 }}>
            Este é o seu extrato de fiado em <strong style={{ color: t.text }}>{nomeEstabelecimento}</strong>.
          </p>
          <div style={{
            background: t.subtle, borderRadius: 16, padding: 16, marginBottom: 24,
            textAlign: "left", fontSize: 12, color: t.textSecondary, lineHeight: 1.7,
          }}>
            <p style={{ margin: "0 0 8px" }}>📋 Veja todas as suas <strong>comandas</strong> e os itens de cada uma.</p>
            <p style={{ margin: "0 0 8px" }}>💰 Acompanhe o <strong>valor total em aberto</strong> e pagamentos já realizados.</p>
            <p style={{ margin: 0 }}>📅 Confira <strong>datas, horários</strong> e status de cada registro.</p>
          </div>
          <p style={{ fontSize: 11, color: t.textMuted, marginBottom: 20 }}>
            Qualquer dúvida, entre em contato diretamente com <strong>{nomeEstabelecimento}</strong>.
          </p>
          <button
            onClick={() => setWelcomeDismissed(true)}
            style={{
              width: "100%", padding: "14px 0", borderRadius: 14, border: "none", cursor: "pointer",
              background: "linear-gradient(135deg, #fb923c, #f59e0b)", color: "#fff",
              fontWeight: 700, fontSize: 15, boxShadow: "0 4px 16px rgba(251,146,60,0.3)",
            }}
          >
            Ver meu extrato
          </button>
        </div>
      </div>
    );
  }

  // ── Comanda detail view ──
  if (selectedComanda) {
    const c = selectedComanda;
    const saldo = Number(c.valor_original) - Number(c.valor_pago);
    const isQuitado = c.status === "quitado";

    return (
      <div className="min-h-screen" style={{ background: t.bg }}>
        {/* Header */}
        <div style={{
          background: t.card, padding: "16px 20px", borderBottom: `1px solid ${t.divider}`,
          display: "flex", alignItems: "center", gap: 12, position: "sticky", top: 0, zIndex: 10,
        }}>
          <button
            onClick={() => setSelectedComanda(null)}
            style={{
              width: 36, height: 36, borderRadius: 10, border: `1px solid ${t.cardBorder}`,
              background: t.card, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
            }}
          >
            <ArrowLeft style={{ width: 18, height: 18, color: t.textSecondary }} />
          </button>
          <div>
            <p style={{ fontSize: 14, fontWeight: 700, color: t.text, margin: 0 }}>
              {c.comanda_numero ? `Comanda #${c.comanda_numero}` : "Registro manual"}
            </p>
            <p style={{ fontSize: 11, color: t.textMuted, margin: 0 }}>
              {format(new Date(c.criado_em), "EEEE, dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
            </p>
          </div>
        </div>

        <div style={{ padding: 20, maxWidth: 480, margin: "0 auto" }}>
          {/* Status card */}
          <div style={{
            background: t.card, borderRadius: 16, padding: 20, marginBottom: 16,
            boxShadow: t.shadow,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <StatusBadge status={c.status} valorPago={Number(c.valor_pago)} />
              <p style={{ fontSize: 11, color: t.textMuted, margin: 0 }}>
                <Clock style={{ width: 12, height: 12, display: "inline", verticalAlign: "middle", marginRight: 4 }} />
                {format(new Date(c.criado_em), "dd/MM/yy HH:mm")}
              </p>
            </div>

            {/* Values */}
            <div style={{ display: "flex", gap: 12 }}>
              <div style={{ flex: 1, background: t.subtle, borderRadius: 12, padding: 12, textAlign: "center" }}>
                <p style={{ fontSize: 10, color: t.textMuted, margin: "0 0 4px", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>Valor original</p>
                <p style={{ fontSize: 18, fontWeight: 800, color: t.text, margin: 0 }}>{formatBRL(Number(c.valor_original))}</p>
              </div>
              {Number(c.valor_pago) > 0 && (
                <div style={{ flex: 1, background: isDark ? "#052e16" : "#f0fdf4", borderRadius: 12, padding: 12, textAlign: "center" }}>
                  <p style={{ fontSize: 10, color: "#16a34a", margin: "0 0 4px", fontWeight: 600, textTransform: "uppercase", letterSpacing: 0.5 }}>Pago</p>
                  <p style={{ fontSize: 18, fontWeight: 800, color: "#16a34a", margin: 0 }}>{formatBRL(Number(c.valor_pago))}</p>
                </div>
              )}
            </div>

            {!isQuitado && (
              <div style={{
                marginTop: 12, padding: 12, borderRadius: 12,
                background: isDark ? "#450a0a" : "#fef2f2", textAlign: "center",
              }}>
                <p style={{ fontSize: 10, color: isDark ? "#fca5a5" : "#991b1b", margin: "0 0 2px", fontWeight: 600, textTransform: "uppercase" }}>Saldo restante</p>
                <p style={{ fontSize: 22, fontWeight: 800, color: "#dc2626", margin: 0 }}>{formatBRL(saldo)}</p>
              </div>
            )}

            {c.quitado_em && (
              <p style={{ textAlign: "center", fontSize: 11, color: "#16a34a", marginTop: 10, fontWeight: 600 }}>
                ✓ Quitado em {format(new Date(c.quitado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            )}
          </div>

          {/* Items */}
          {c.itens.length > 0 && (
            <div style={{
              background: t.card, borderRadius: 16, overflow: "hidden",
              boxShadow: t.shadow,
            }}>
              <div style={{
                padding: "14px 20px", borderBottom: `1px solid ${t.divider}`,
                display: "flex", alignItems: "center", gap: 8,
              }}>
                <ShoppingBag style={{ width: 16, height: 16, color: "#fb923c" }} />
                <p style={{ fontSize: 13, fontWeight: 700, color: t.text, margin: 0 }}>
                  Itens da comanda ({c.itens.length})
                </p>
              </div>
              {c.itens.map((item, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "14px 20px",
                    borderBottom: i < c.itens.length - 1 ? `1px solid ${t.divider}` : "none",
                  }}
                >
                  <div>
                    <p style={{ fontSize: 13, fontWeight: 600, color: t.text, margin: 0 }}>{item.nome_produto}</p>
                    <p style={{ fontSize: 11, color: t.textMuted, margin: "2px 0 0" }}>
                      {item.quantidade}x {formatBRL(item.preco_unitario)}
                    </p>
                  </div>
                  <p style={{ fontSize: 14, fontWeight: 700, color: t.text, margin: 0 }}>
                    {formatBRL(item.subtotal)}
                  </p>
                </div>
              ))}
            </div>
          )}

          {c.itens.length === 0 && (
            <div style={{
              background: t.card, borderRadius: 16, padding: 24, textAlign: "center",
              boxShadow: t.shadow,
            }}>
              <p style={{ fontSize: 13, color: t.textMuted }}>Registro manual — sem itens detalhados.</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Main list view ──
  return (
    <div className="min-h-screen" style={{ background: t.bg }}>
      {/* Header */}
      <div style={{
        background: "linear-gradient(135deg, #fb923c, #f59e0b)",
        padding: "24px 20px 32px", color: "#fff",
      }}>
        <div style={{ maxWidth: 480, margin: "0 auto" }}>
          <p style={{ fontSize: 11, margin: "0 0 4px", opacity: 0.8, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>
            {nomeEstabelecimento}
          </p>
          <p style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>{nomeCliente}</p>
          <p style={{ fontSize: 12, margin: 0, opacity: 0.85 }}>
            Extrato atualizado • {format(new Date(), "dd/MM/yyyy", { locale: ptBR })}
          </p>
        </div>
      </div>

      {/* Total card overlapping header */}
      <div style={{ maxWidth: 480, margin: "-16px auto 0", padding: "0 20px" }}>
        <div style={{
          background: t.card, borderRadius: 16, padding: 20,
          boxShadow: t.shadowHeavy, textAlign: "center",
        }}>
          <p style={{ fontSize: 10, color: totalAberto > 0 ? (isDark ? "#fca5a5" : "#991b1b") : "#166534", margin: "0 0 4px", fontWeight: 700, textTransform: "uppercase", letterSpacing: 1 }}>
            Total em aberto
          </p>
          <p style={{ fontSize: 32, fontWeight: 800, color: totalAberto > 0 ? "#dc2626" : "#16a34a", margin: 0 }}>
            {formatBRL(totalAberto)}
          </p>
          <p style={{ fontSize: 11, color: t.textMuted, margin: "6px 0 0" }}>
            {abertas.length} comanda{abertas.length !== 1 ? "s" : ""} em aberto • {comandas.length} total
          </p>
        </div>
      </div>

      {/* Comandas list */}
      <div style={{ maxWidth: 480, margin: "0 auto", padding: "20px 20px 40px" }}>
        {abertas.length > 0 && (
          <p style={{ fontSize: 10, fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: 1, margin: "0 0 12px", paddingLeft: 4 }}>
            Em aberto
          </p>
        )}
        {abertas.map((c) => {
          const saldo = Number(c.valor_original) - Number(c.valor_pago);
          return (
            <button
              key={c.id}
              onClick={() => setSelectedComanda(c)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 14,
                background: t.card, borderRadius: 14, padding: "16px 16px 16px 18px",
                marginBottom: 10, border: `1px solid ${t.cardBorder}`, cursor: "pointer",
                textAlign: "left", transition: "all 0.15s",
                boxShadow: "0 1px 3px rgba(0,0,0,0.03)",
              }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = t.hoverBorder; (e.currentTarget as HTMLElement).style.boxShadow = t.hoverShadow; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = t.cardBorder; (e.currentTarget as HTMLElement).style.boxShadow = "0 1px 3px rgba(0,0,0,0.03)"; }}
            >
              <div style={{
                width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                background: isDark ? "#450a0a" : "#fef2f2", display: "flex", alignItems: "center", justifyContent: "center",
                color: "#dc2626", fontWeight: 800, fontSize: 13,
              }}>
                {c.comanda_numero ? `#${c.comanda_numero}` : "M"}
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p style={{ fontSize: 13, fontWeight: 700, color: t.text, margin: 0 }}>
                  {c.comanda_numero ? `Comanda #${c.comanda_numero}` : "Registro manual"}
                </p>
                <p style={{ fontSize: 11, color: t.textMuted, margin: "2px 0 0" }}>
                  {format(new Date(c.criado_em), "dd/MM/yy 'às' HH:mm", { locale: ptBR })}
                  {c.itens.length > 0 && ` • ${c.itens.length} ite${c.itens.length > 1 ? "ns" : "m"}`}
                </p>
              </div>
              <p style={{ fontSize: 14, fontWeight: 800, color: "#dc2626", margin: 0, flexShrink: 0 }}>
                {formatBRL(saldo)}
              </p>
              <ChevronRight style={{ width: 16, height: 16, color: t.textMuted, flexShrink: 0 }} />
            </button>
          );
        })}

        {/* Quitados */}
        {comandas.filter(c => c.status === "quitado").length > 0 && (
          <>
            <p style={{ fontSize: 10, fontWeight: 700, color: t.textMuted, textTransform: "uppercase", letterSpacing: 1, margin: "24px 0 12px", paddingLeft: 4 }}>
              Quitados
            </p>
            {comandas.filter(c => c.status === "quitado").map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedComanda(c)}
                style={{
                  width: "100%", display: "flex", alignItems: "center", gap: 14,
                  background: t.card, borderRadius: 14, padding: "14px 16px 14px 18px",
                  marginBottom: 8, border: `1px solid ${t.cardBorder}`, cursor: "pointer",
                  textAlign: "left", opacity: 0.7,
                }}
              >
                <div style={{
                  width: 40, height: 40, borderRadius: 12, flexShrink: 0,
                  background: isDark ? "#052e16" : "#f0fdf4", display: "flex", alignItems: "center", justifyContent: "center",
                  color: "#16a34a", fontWeight: 800, fontSize: 13,
                }}>
                  ✓
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 600, color: t.textSecondary, margin: 0 }}>
                    {c.comanda_numero ? `Comanda #${c.comanda_numero}` : "Registro manual"}
                  </p>
                  <p style={{ fontSize: 11, color: t.textMuted, margin: "2px 0 0" }}>
                    {format(new Date(c.criado_em), "dd/MM/yy", { locale: ptBR })}
                  </p>
                </div>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#16a34a", margin: 0, flexShrink: 0 }}>
                  {formatBRL(Number(c.valor_original))}
                </p>
                <ChevronRight style={{ width: 16, height: 16, color: t.textMuted, flexShrink: 0 }} />
              </button>
            ))}
          </>
        )}
      </div>

      {/* Footer */}
      <div style={{ textAlign: "center", padding: "0 20px 24px" }}>
        <p style={{ fontSize: 10, color: t.textMuted }}>
          Powered by VAIBLY
        </p>
      </div>
    </div>
  );
}
