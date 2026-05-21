import { useRef, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { formatBRL } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Download, Share2, Loader2, Link2 } from "lucide-react";
import html2canvas from "html2canvas";

type ComandaItem = {
  nome_produto: string;
  quantidade: number;
  preco_unitario: number;
  subtotal: number;
};

type FiadoComandaItem = {
  id: string;
  comanda_id: string;
  valor_original: number;
  valor_pago: number;
  status: string;
  criado_em: string;
  quitado_em: string | null;
  comanda_numero?: number;
  itens?: ComandaItem[];
};

interface ComprovanteExtratoProps {
  open: boolean;
  onClose: () => void;
  nomeCliente: string;
  nomeEstabelecimento: string;
  comandas: FiadoComandaItem[];
  clienteId?: string;
  shareBaseUrl?: string;
}

interface ComprovanteIndividualProps {
  open: boolean;
  onClose: () => void;
  nomeCliente: string;
  nomeEstabelecimento: string;
  comanda: FiadoComandaItem;
}

async function captureAndAction(ref: HTMLDivElement, action: "download" | "share", fileName: string) {
  const canvas = await html2canvas(ref, {
    backgroundColor: "#ffffff",
    scale: 3,
    useCORS: true,
    logging: false,
  });
  const blob = await new Promise<Blob>((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/png")
  );

  if (action === "share" && navigator.share && navigator.canShare?.({ files: [new File([blob], fileName, { type: "image/png" })] })) {
    const file = new File([blob], fileName, { type: "image/png" });
    await navigator.share({ files: [file], title: "Comprovante de Fiado" });
  } else {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }
}

function ReceiptFooter() {
  return (
    <div style={{ borderTop: "1px dashed #e5e7eb", paddingTop: 12, marginTop: 16, textAlign: "center" }}>
      <p style={{ fontSize: 10, color: "#9ca3af", margin: 0 }}>
        Gerado em {format(new Date(), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })} via VAIBLY
      </p>
    </div>
  );
}

function ReceiptHeader({ nomeEstabelecimento }: { nomeEstabelecimento: string }) {
  return (
    <div style={{ textAlign: "center", paddingBottom: 12, borderBottom: "1px dashed #e5e7eb", marginBottom: 16 }}>
      <div style={{
        width: 40, height: 40, borderRadius: 10, background: "linear-gradient(135deg, #fb923c, #f59e0b)",
        display: "flex", alignItems: "center", justifyContent: "center",
        margin: "0 auto 8px", color: "#fff", fontWeight: 800, fontSize: 18,
      }}>
        V
      </div>
      <p style={{ fontSize: 14, fontWeight: 700, color: "#18181b", margin: 0 }}>{nomeEstabelecimento}</p>
    </div>
  );
}

function StatusBadge({ status, valorPago }: { status: string; valorPago: number }) {
  const isParcial = status === "pendente" && valorPago > 0;
  const isQuitado = status === "quitado";

  const bg = isQuitado ? "#dcfce7" : isParcial ? "#fef9c3" : "#fee2e2";
  const color = isQuitado ? "#166534" : isParcial ? "#854d0e" : "#991b1b";
  const label = isQuitado ? "Quitado" : isParcial ? "Parcialmente pago" : "Em aberto";

  return (
    <span style={{
      display: "inline-block", padding: "3px 10px", borderRadius: 999,
      fontSize: 11, fontWeight: 600, backgroundColor: bg, color,
    }}>
      {label}
    </span>
  );
}

function ItemsList({ itens }: { itens: ComandaItem[] }) {
  if (!itens?.length) return null;
  return (
    <div style={{ marginTop: 6 }}>
      {itens.map((item, i) => (
        <div key={i} style={{
          display: "flex", justifyContent: "space-between", alignItems: "center",
          padding: "3px 0", fontSize: 11, color: "#52525b",
        }}>
          <span>{item.quantidade}x {item.nome_produto}</span>
          <span style={{ fontWeight: 600 }}>{formatBRL(item.subtotal)}</span>
        </div>
      ))}
    </div>
  );
}

// ========== EXTRATO (GRUPO COMPLETO) ==========
export function ComprovanteExtrato({ open, onClose, nomeCliente, nomeEstabelecimento, comandas, clienteId, shareBaseUrl }: ComprovanteExtratoProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const abertas = comandas.filter((c) => c.status === "pendente");
  const totalAberto = abertas.reduce((s, c) => s + (Number(c.valor_original) - Number(c.valor_pago)), 0);
  const totalPago = comandas.reduce((s, c) => s + Number(c.valor_pago), 0);
  const totalAbertas = abertas.length;

  const handleAction = async (action: "download" | "share") => {
    if (!ref.current) return;
    setBusy(true);
    try {
      await captureAndAction(ref.current, action, `extrato-${nomeCliente.replace(/\s/g, "_")}.png`);
    } catch { /* ignore */ }
    setBusy(false);
  };

  const handleShareLink = async () => {
    if (!clienteId || !shareBaseUrl) return;
    const link = `${shareBaseUrl}/extrato/${clienteId}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Extrato de ${nomeCliente}`, text: `Confira seu extrato de fiado:`, url: link });
        return;
      } catch { /* fallback to clipboard */ }
    }
    await navigator.clipboard.writeText(link);
    // toast handled by caller
  };

  // Determine detail level
  const detailLevel: "full" | "summary" | "minimal" = totalAbertas <= 3 ? "full" : totalAbertas <= 8 ? "summary" : "minimal";

  const oldestDate = abertas.length > 0
    ? abertas.reduce((oldest, c) => new Date(c.criado_em) < new Date(oldest.criado_em) ? c : oldest).criado_em
    : null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-0">
          <DialogTitle className="text-base">Extrato do Cliente</DialogTitle>
        </DialogHeader>

        <div className="overflow-auto max-h-[70vh] px-4 pb-2">
          <div
            ref={ref}
            style={{
              background: "#ffffff", borderRadius: 16, padding: 24, width: "100%",
              fontFamily: "'Inter', 'Segoe UI', sans-serif",
              boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
            }}
          >
            <ReceiptHeader nomeEstabelecimento={nomeEstabelecimento} />

            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <p style={{ fontSize: 11, color: "#71717a", margin: "0 0 2px", textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>Cliente</p>
              <p style={{ fontSize: 18, fontWeight: 800, color: "#18181b", margin: 0 }}>{nomeCliente}</p>
            </div>

            {/* ── FULL: ≤3 comandas — show items ── */}
            {detailLevel === "full" && abertas.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "#71717a", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  Débitos em aberto
                </p>
                {abertas.map((c) => {
                  const saldo = Number(c.valor_original) - Number(c.valor_pago);
                  return (
                    <div key={c.id} style={{ padding: "10px 0", borderBottom: "1px solid #f4f4f5" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <p style={{ fontSize: 12, fontWeight: 600, color: "#18181b", margin: 0 }}>
                            {c.comanda_numero ? `Comanda #${c.comanda_numero}` : "Registro manual"}
                          </p>
                          <p style={{ fontSize: 10, color: "#a1a1aa", margin: 0 }}>
                            {format(new Date(c.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                          </p>
                        </div>
                        <p style={{ fontSize: 13, fontWeight: 700, color: "#dc2626", margin: 0 }}>{formatBRL(saldo)}</p>
                      </div>
                      <ItemsList itens={c.itens ?? []} />
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── SUMMARY: 4-8 comandas — date + total + status, no items ── */}
            {detailLevel === "summary" && abertas.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "#71717a", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  Débitos em aberto ({totalAbertas})
                </p>
                {abertas.map((c) => {
                  const saldo = Number(c.valor_original) - Number(c.valor_pago);
                  const isParcial = c.status === "pendente" && Number(c.valor_pago) > 0;
                  return (
                    <div key={c.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #f4f4f5" }}>
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 600, color: "#18181b", margin: 0 }}>
                          {c.comanda_numero ? `#${c.comanda_numero}` : "Manual"} — {format(new Date(c.criado_em), "dd/MM/yy", { locale: ptBR })}
                        </p>
                        {isParcial && (
                          <p style={{ fontSize: 9, color: "#854d0e", margin: 0 }}>Parcialmente pago</p>
                        )}
                      </div>
                      <p style={{ fontSize: 12, fontWeight: 700, color: "#dc2626", margin: 0 }}>{formatBRL(saldo)}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── MINIMAL: >8 comandas — just a summary block ── */}
            {detailLevel === "minimal" && abertas.length > 0 && (
              <div style={{ marginBottom: 12, padding: 14, borderRadius: 12, background: "#fafafa", textAlign: "center" }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "#71717a", textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>
                  Resumo
                </p>
                <p style={{ fontSize: 13, color: "#18181b", margin: "0 0 4px", fontWeight: 600 }}>
                  {totalAbertas} comandas em aberto
                </p>
                {oldestDate && (
                  <p style={{ fontSize: 11, color: "#a1a1aa", margin: "0 0 8px" }}>
                    Desde {format(new Date(oldestDate), "dd/MM/yyyy", { locale: ptBR })}
                  </p>
                )}
                <p style={{ fontSize: 10, color: "#a1a1aa", margin: 0, fontStyle: "italic" }}>
                  Extrato completo disponível no sistema.
                </p>
              </div>
            )}

            {totalPago > 0 && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 12, color: "#71717a" }}>
                <span>Pagamentos realizados</span>
                <span style={{ fontWeight: 600, color: "#16a34a" }}>- {formatBRL(totalPago)}</span>
              </div>
            )}

            {/* Total — always visible */}
            <div style={{
              marginTop: 12, padding: 14, borderRadius: 12,
              background: totalAberto > 0 ? "#fef2f2" : "#f0fdf4",
              textAlign: "center",
            }}>
              <p style={{ fontSize: 10, color: totalAberto > 0 ? "#991b1b" : "#166534", margin: "0 0 2px", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1 }}>
                Total em aberto
              </p>
              <p style={{ fontSize: 26, fontWeight: 800, color: totalAberto > 0 ? "#dc2626" : "#16a34a", margin: 0 }}>
                {formatBRL(totalAberto)}
              </p>
            </div>

            <ReceiptFooter />
          </div>
        </div>

        <div className="flex gap-2 p-4 pt-2 border-t border-border">
          <Button variant="outline" className="flex-1 gap-2" onClick={() => handleAction("download")} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Baixar
          </Button>
          <Button className="flex-1 gap-2" onClick={() => handleAction("share")} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            Compartilhar
          </Button>
        </div>
        {clienteId && shareBaseUrl && (
          <div className="px-4 pb-4 pt-0">
            <Button
              variant="outline"
              className="w-full gap-2 text-sm font-semibold border-primary/30 text-primary hover:bg-primary/10"
              onClick={handleShareLink}
            >
              <Link2 className="h-4 w-4" />
              Copiar link do extrato online
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ========== COMANDA INDIVIDUAL ==========
export function ComprovanteIndividual({ open, onClose, nomeCliente, nomeEstabelecimento, comanda }: ComprovanteIndividualProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);

  const saldo = Number(comanda.valor_original) - Number(comanda.valor_pago);

  const handleAction = async (action: "download" | "share") => {
    if (!ref.current) return;
    setBusy(true);
    try {
      await captureAndAction(ref.current, action, `comprovante-fiado-${comanda.id.slice(0, 8)}.png`);
    } catch { /* ignore */ }
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-0">
          <DialogTitle className="text-base">Comprovante</DialogTitle>
        </DialogHeader>

        <div className="overflow-auto max-h-[70vh] px-4 pb-2">
          <div
            ref={ref}
            style={{
              background: "#ffffff", borderRadius: 16, padding: 24, width: "100%",
              fontFamily: "'Inter', 'Segoe UI', sans-serif",
              boxShadow: "0 4px 24px rgba(0,0,0,0.08)",
            }}
          >
            <ReceiptHeader nomeEstabelecimento={nomeEstabelecimento} />

            <div style={{ textAlign: "center", marginBottom: 12 }}>
              <p style={{ fontSize: 11, color: "#71717a", margin: "0 0 2px", textTransform: "uppercase", letterSpacing: 1, fontWeight: 600 }}>Cliente</p>
              <p style={{ fontSize: 16, fontWeight: 700, color: "#18181b", margin: 0 }}>{nomeCliente}</p>
            </div>

            <div style={{ textAlign: "center", marginBottom: 16 }}>
              <p style={{ fontSize: 12, color: "#71717a", margin: 0 }}>
                {comanda.comanda_numero ? `Comanda #${comanda.comanda_numero}` : "Registro manual"} — {format(new Date(comanda.criado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            </div>

            {/* Items list */}
            {comanda.itens && comanda.itens.length > 0 && (
              <div style={{ borderTop: "1px solid #f4f4f5", paddingTop: 10, marginBottom: 10 }}>
                <p style={{ fontSize: 10, fontWeight: 700, color: "#71717a", textTransform: "uppercase", letterSpacing: 1, marginBottom: 6 }}>Itens</p>
                {comanda.itens.map((item, i) => (
                  <div key={i} style={{
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    padding: "4px 0", fontSize: 12, color: "#3f3f46",
                  }}>
                    <span>{item.quantidade}x {item.nome_produto}</span>
                    <span style={{ fontWeight: 600, color: "#18181b" }}>{formatBRL(item.subtotal)}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Values */}
            <div style={{ borderTop: "1px solid #f4f4f5", paddingTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13 }}>
                <span style={{ color: "#71717a" }}>Valor original</span>
                <span style={{ fontWeight: 600, color: "#18181b" }}>{formatBRL(Number(comanda.valor_original))}</span>
              </div>
              {Number(comanda.valor_pago) > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between", padding: "6px 0", fontSize: 13 }}>
                  <span style={{ color: "#71717a" }}>Valor pago</span>
                  <span style={{ fontWeight: 600, color: "#16a34a" }}>- {formatBRL(Number(comanda.valor_pago))}</span>
                </div>
              )}
            </div>

            {/* Status */}
            <div style={{ textAlign: "center", margin: "12px 0" }}>
              <StatusBadge status={comanda.status} valorPago={Number(comanda.valor_pago)} />
            </div>

            {/* Total */}
            <div style={{
              padding: 14, borderRadius: 12,
              background: comanda.status === "quitado" ? "#f0fdf4" : "#fef2f2",
              textAlign: "center",
            }}>
              <p style={{
                fontSize: 10, margin: "0 0 2px", fontWeight: 600, textTransform: "uppercase", letterSpacing: 1,
                color: comanda.status === "quitado" ? "#166534" : "#991b1b",
              }}>
                {comanda.status === "quitado" ? "Quitado" : "Saldo restante"}
              </p>
              <p style={{
                fontSize: 26, fontWeight: 800, margin: 0,
                color: comanda.status === "quitado" ? "#16a34a" : "#dc2626",
              }}>
                {comanda.status === "quitado" ? formatBRL(Number(comanda.valor_original)) : formatBRL(saldo)}
              </p>
            </div>

            {comanda.quitado_em && (
              <p style={{ textAlign: "center", fontSize: 10, color: "#16a34a", marginTop: 8 }}>
                Quitado em {format(new Date(comanda.quitado_em), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
              </p>
            )}

            <ReceiptFooter />
          </div>
        </div>

        <div className="flex gap-2 p-4 pt-2 border-t border-border">
          <Button variant="outline" className="flex-1 gap-2" onClick={() => handleAction("download")} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Baixar
          </Button>
          <Button className="flex-1 gap-2" onClick={() => handleAction("share")} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
            Compartilhar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
