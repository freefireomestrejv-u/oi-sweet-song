import { useState, useRef, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShoppingCart, Plus, FileDown, Camera, Loader2, X, Pencil, Info, Receipt, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";
import { format } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import jsPDF from "jspdf";

const EXTRACT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/extrair-nota`;

type Nota = {
  id: string;
  data_compra: string;
  fornecedor: string | null;
  cnpj_fornecedor: string | null;
  numero_nota: string | null;
  valor_total: number;
  descricao_itens: string | null;
  foto_url: string | null;
  criado_em: string;
  tem_nota: boolean;
};

type Periodo = "hoje" | "7dias" | "30dias" | "custom";

function getRange(periodo: Periodo, customInicio?: string, customFim?: string) {
  const now = getDataBrasilia();
  let inicio: string;
  let fim: string = format(now, "yyyy-MM-dd");
  if (periodo === "hoje") {
    inicio = fim;
  } else if (periodo === "7dias") {
    const d = new Date(now);
    d.setDate(d.getDate() - 6);
    inicio = format(d, "yyyy-MM-dd");
  } else if (periodo === "30dias") {
    const d = new Date(now);
    d.setDate(d.getDate() - 29);
    inicio = format(d, "yyyy-MM-dd");
  } else {
    inicio = customInicio || format(new Date(now.getFullYear(), now.getMonth(), 1), "yyyy-MM-dd");
    fim = customFim || fim;
  }
  return { inicio, fim };
}

export default function Compras() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const [periodo, setPeriodo] = useState<Periodo>("30dias");
  const [abaLista, setAbaLista] = useState<"com_nota" | "sem_nota">("com_nota");
  const [customInicio, setCustomInicio] = useState("");
  const [customFim, setCustomFim] = useState("");
  const [notas, setNotas] = useState<Nota[]>([]);
  const [showModal, setShowModal] = useState(false);
  const queryClient = useQueryClient();

  const { inicio, fim } = getRange(periodo, customInicio, customFim);

  const { isLoading: loading } = useQuery({
    queryKey: ["compras-notas", estabId, inicio, fim],
    enabled: !!estabId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notas_compras" as any)
        .select("*")
        .eq("estabelecimento_id", estabId!)
        .gte("data_compra", inicio)
        .lte("data_compra", fim)
        .order("data_compra", { ascending: false });
      if (error) throw error;
      const result = (data ?? []) as any as Nota[];
      setNotas(result);
      return result;
    },
  });

  const fetchNotas = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ["compras-notas", estabId] });
  }, [estabId, queryClient]);

  const notasComNota = notas.filter(n => n.tem_nota);
  const notasSemNota = notas.filter(n => !n.tem_nota);
  const listaAtual = abaLista === "com_nota" ? notasComNota : notasSemNota;

  const totalGasto = notas.reduce((s, n) => s + Number(n.valor_total), 0);

  // ── Export PDF ──
  const exportPDF = () => {
    if (notas.length === 0) { toast.error("Nenhuma nota no período"); return; }
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const w = doc.internal.pageSize.getWidth();
    let y = 20;
    const mx = 15;

    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Relatório de Compras", mx, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Período: ${format(new Date(inicio + "T12:00:00"), "dd/MM/yyyy")} a ${format(new Date(fim + "T12:00:00"), "dd/MM/yyyy")}`, mx, y);
    y += 5;
    doc.text(`Gerado em ${format(getDataBrasilia(), "dd/MM/yyyy 'às' HH:mm")}`, mx, y);
    y += 10;

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text(`Total no período: ${formatBRL(totalGasto)}`, mx, y);
    y += 3;
    doc.setDrawColor(163, 230, 53);
    doc.setLineWidth(0.5);
    doc.line(mx, y, w - mx, y);
    y += 8;

    // Com Nota section
    if (notasComNota.length > 0) {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("Com Nota Fiscal", mx, y);
      y += 6;
      doc.setFontSize(9);
      for (const n of notasComNota) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont("helvetica", "bold");
        doc.text(format(new Date(n.data_compra + "T12:00:00"), "dd/MM/yyyy"), mx, y);
        doc.text(formatBRL(Number(n.valor_total)), w - mx, y, { align: "right" });
        y += 4.5;
        doc.setFont("helvetica", "normal");
        if (n.fornecedor) { doc.text(`Fornecedor: ${n.fornecedor}`, mx + 2, y); y += 4; }
        if (n.cnpj_fornecedor) { doc.text(`CNPJ: ${n.cnpj_fornecedor}`, mx + 2, y); y += 4; }
        if (n.numero_nota) { doc.text(`NF: ${n.numero_nota}`, mx + 2, y); y += 4; }
        if (n.descricao_itens) {
          const lines = doc.splitTextToSize(`Itens: ${n.descricao_itens}`, w - mx * 2 - 4);
          doc.text(lines, mx + 2, y);
          y += lines.length * 4;
        }
        y += 3;
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.2);
        doc.line(mx, y, w - mx, y);
        y += 5;
      }
    }

    // Sem Nota section
    if (notasSemNota.length > 0) {
      if (y > 250) { doc.addPage(); y = 20; }
      y += 4;
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("Sem Nota Fiscal", mx, y);
      y += 6;
      doc.setFontSize(9);
      for (const n of notasSemNota) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont("helvetica", "bold");
        doc.text(format(new Date(n.data_compra + "T12:00:00"), "dd/MM/yyyy"), mx, y);
        doc.text(formatBRL(Number(n.valor_total)), w - mx, y, { align: "right" });
        y += 4.5;
        doc.setFont("helvetica", "normal");
        if (n.fornecedor) { doc.text(`Fornecedor: ${n.fornecedor}`, mx + 2, y); y += 4; }
        if (n.descricao_itens) {
          const lines = doc.splitTextToSize(`Itens: ${n.descricao_itens}`, w - mx * 2 - 4);
          doc.text(lines, mx + 2, y);
          y += lines.length * 4;
        }
        y += 3;
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.2);
        doc.line(mx, y, w - mx, y);
        y += 5;
      }
    }

    // Footer
    const lastPage = doc.getNumberOfPages();
    doc.setPage(lastPage);
    y = 285;
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text("Documento gerado para fins de controle fiscal. Consulte seu contador.", mx, y);
    doc.text("Vaibly — Gestão Inteligente", w - mx, y, { align: "right" });

    const slug = estabId?.slice(0, 8) || "empresa";
    const mesAno = format(new Date(inicio + "T12:00:00"), "MM-yyyy");
    doc.save(`Compras_${slug}_${mesAno}.pdf`);
  };

  return (
    <div className="space-y-6 px-4 py-6 max-w-4xl mx-auto relative">
      
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center">
            <ShoppingCart className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">Compras</h1>
            <p className="text-xs text-muted-foreground">Notas fiscais e controle de compras</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={exportPDF} disabled={notas.length === 0}>
            <FileDown className="h-4 w-4 mr-1" /> PDF
          </Button>
          <Button size="sm" onClick={() => setShowModal(true)} data-tour="nova-nota">
            <Plus className="h-4 w-4 mr-1" /> Adicionar
          </Button>
        </div>
      </div>

      {/* Aviso importante */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4">
        <Info className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-200/80">
          <strong className="text-amber-300">Apenas registro — sem impacto contábil.</strong>{" "}
          As compras aqui registradas servem apenas como controle e organização. 
          Elas <strong className="text-amber-300">não são contabilizadas como gastos</strong> no DRE nem no financeiro.
          Os dados preenchidos aparecerão no PDF ao exportar.
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Select value={periodo} onValueChange={v => setPeriodo(v as Periodo)}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="hoje">Hoje</SelectItem>
            <SelectItem value="7dias">Últimos 7 dias</SelectItem>
            <SelectItem value="30dias">Últimos 30 dias</SelectItem>
            <SelectItem value="custom">Personalizado</SelectItem>
          </SelectContent>
        </Select>
        {periodo === "custom" && (
          <div className="flex gap-2 items-center">
            <Input type="date" value={customInicio} onChange={e => setCustomInicio(e.target.value)} className="w-36" />
            <span className="text-muted-foreground text-sm">a</span>
            <Input type="date" value={customFim} onChange={e => setCustomFim(e.target.value)} className="w-36" />
          </div>
        )}
      </div>

      {/* Resumo */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total gasto</p>
          <p className="text-xl font-bold text-foreground">{formatBRL(totalGasto)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Registros</p>
          <p className="text-xl font-bold text-foreground">{notas.length}</p>
        </Card>
      </div>

      {/* Tabs Com Nota / Sem Nota */}
      <Tabs value={abaLista} onValueChange={v => setAbaLista(v as any)}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="com_nota" className="gap-1.5">
            <ReceiptText className="h-4 w-4" />
            Com nota ({notasComNota.length})
          </TabsTrigger>
          <TabsTrigger value="sem_nota" className="gap-1.5">
            <Receipt className="h-4 w-4" />
            Sem nota ({notasSemNota.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Lista */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : listaAtual.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground text-sm">
          Nenhuma compra {abaLista === "com_nota" ? "com nota" : "sem nota"} neste período.
        </div>
      ) : (
        <div className="space-y-2" data-tour="lista-notas">
          {listaAtual.map(n => (
            <Card key={n.id} className="p-4 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{n.fornecedor || "Fornecedor não informado"}</p>
                <p className="text-xs text-muted-foreground">
                  {format(new Date(n.data_compra + "T12:00:00"), "dd/MM/yyyy")}
                  {n.numero_nota && ` — NF ${n.numero_nota}`}
                </p>
              </div>
              <p className="text-sm font-bold text-foreground whitespace-nowrap">{formatBRL(Number(n.valor_total))}</p>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Adicionar */}
      <AddNotaModal
        open={showModal}
        onClose={() => setShowModal(false)}
        estabId={estabId!}
        usuarioId={usuario?.id!}
        onSaved={() => { setShowModal(false); fetchNotas(); }}
      />
    </div>
  );
}

// ── Add Nota Modal ─────────────────────────────────────────────────────────

function AddNotaModal({
  open, onClose, estabId, usuarioId, onSaved,
}: {
  open: boolean;
  onClose: () => void;
  estabId: string;
  usuarioId: string;
  onSaved: () => void;
}) {
  const [step, setStep] = useState<"tipo" | "form">("tipo");
  const [temNota, setTemNota] = useState(true);
  const [tab, setTab] = useState<"foto" | "manual">("foto");
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Form fields
  const [dataCompra, setDataCompra] = useState(format(getDataBrasilia(), "yyyy-MM-dd"));
  const [fornecedor, setFornecedor] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [numeroNota, setNumeroNota] = useState("");
  const [valorTotal, setValorTotal] = useState("");
  const [descricao, setDescricao] = useState("");

  const reset = () => {
    setStep("tipo");
    setTemNota(true);
    setImagePreview(null);
    setImageFile(null);
    setDataCompra(format(getDataBrasilia(), "yyyy-MM-dd"));
    setFornecedor("");
    setCnpj("");
    setNumeroNota("");
    setValorTotal("");
    setDescricao("");
    setTab("foto");
  };

  const handleImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { toast.error("Imagem muito grande. Máximo: 4MB."); return; }
    setImageFile(file);
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const extractData = async () => {
    if (!imagePreview) return;
    setExtracting(true);
    try {
      const resp = await fetch(EXTRACT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({ image_base64: imagePreview }),
      });
      if (!resp.ok) throw new Error("Erro ao extrair dados");
      const { extracted } = await resp.json();
      if (extracted.data_compra) setDataCompra(extracted.data_compra);
      if (extracted.fornecedor) setFornecedor(extracted.fornecedor);
      if (extracted.cnpj_fornecedor) setCnpj(extracted.cnpj_fornecedor);
      if (extracted.numero_nota) setNumeroNota(extracted.numero_nota);
      if (extracted.valor_total) setValorTotal(extracted.valor_total);
      if (extracted.descricao_itens) setDescricao(extracted.descricao_itens);
      setTab("manual");
      toast.success("Dados extraídos! Confira e ajuste se necessário.");
    } catch (err: any) {
      toast.error(err.message || "Erro ao processar imagem");
    } finally {
      setExtracting(false);
    }
  };

  const handleSave = async () => {
    const valor = parseFloat(valorTotal.replace(",", "."));
    if (isNaN(valor) || valor <= 0) { toast.error("Informe um valor válido."); return; }
    setSaving(true);
    try {
      let fotoUrl: string | null = null;

      if (imageFile) {
        const ext = imageFile.name.split(".").pop() || "jpg";
        const path = `${estabId}/${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage.from("notas-compras").upload(path, imageFile);
        if (!upErr) {
          const { data: urlData } = supabase.storage.from("notas-compras").getPublicUrl(path);
          fotoUrl = urlData.publicUrl;
        }
      }

      const { error } = await supabase.from("notas_compras" as any).insert({
        estabelecimento_id: estabId,
        usuario_id: usuarioId,
        data_compra: dataCompra,
        fornecedor: fornecedor || null,
        cnpj_fornecedor: cnpj || null,
        numero_nota: numeroNota || null,
        valor_total: valor,
        descricao_itens: descricao || null,
        foto_url: fotoUrl,
        tem_nota: temNota,
      } as any);

      if (error) throw error;
      toast.success("Compra registrada!");
      reset();
      onSaved();
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  const chooseTipo = (comNota: boolean) => {
    setTemNota(comNota);
    setTab(comNota ? "foto" : "manual");
    setStep("form");
  };

  return (
    <Dialog open={open} onOpenChange={v => { if (!v) { reset(); onClose(); } }}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>
            {step === "tipo" ? "Tipo de compra" : temNota ? "Compra com nota" : "Compra sem nota"}
          </DialogTitle>
        </DialogHeader>

        {step === "tipo" ? (
          <div className="grid grid-cols-2 gap-3 py-4">
            <button
              onClick={() => chooseTipo(true)}
              className="flex flex-col items-center gap-3 rounded-2xl border border-border p-6 hover:border-primary/50 hover:bg-primary/5 transition-all"
            >
              <ReceiptText className="h-8 w-8 text-primary" />
              <span className="text-sm font-medium text-foreground">Com nota</span>
              <span className="text-[11px] text-muted-foreground text-center">Foto, CNPJ, NF e outros campos</span>
            </button>
            <button
              onClick={() => chooseTipo(false)}
              className="flex flex-col items-center gap-3 rounded-2xl border border-border p-6 hover:border-primary/50 hover:bg-primary/5 transition-all"
            >
              <Receipt className="h-8 w-8 text-muted-foreground" />
              <span className="text-sm font-medium text-foreground">Sem nota</span>
              <span className="text-[11px] text-muted-foreground text-center">Registro rápido de valor e data</span>
            </button>
          </div>
        ) : (
          <>
            {temNota ? (
              <Tabs value={tab} onValueChange={v => setTab(v as any)} className="flex-1 overflow-hidden flex flex-col">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="foto"><Camera className="h-4 w-4 mr-1" /> Foto da Nota</TabsTrigger>
                  <TabsTrigger value="manual"><Pencil className="h-4 w-4 mr-1" /> Manual</TabsTrigger>
                </TabsList>

                <ScrollArea className="flex-1 mt-4">
                  <TabsContent value="foto" className="space-y-4 px-1">
                    <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImage} />

                    {imagePreview ? (
                      <div className="relative">
                        <img src={imagePreview} alt="Nota" className="w-full rounded-lg border border-border max-h-48 object-cover" />
                        <button onClick={() => { setImagePreview(null); setImageFile(null); }} className="absolute top-2 right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center">
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => fileRef.current?.click()}
                        className="w-full border-2 border-dashed border-border rounded-xl py-12 flex flex-col items-center gap-2 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
                      >
                        <Camera className="h-8 w-8" />
                        <span className="text-sm font-medium">Tirar foto ou enviar imagem</span>
                      </button>
                    )}

                    {imagePreview && (
                      <Button onClick={extractData} disabled={extracting} className="w-full">
                        {extracting ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Extraindo dados...</> : "Extrair dados da nota"}
                      </Button>
                    )}
                  </TabsContent>

                  <TabsContent value="manual" className="space-y-3 px-1">
                    {imagePreview && (
                      <img src={imagePreview} alt="Nota" className="w-full rounded-lg border border-border max-h-32 object-cover" />
                    )}
                    <div className="space-y-1">
                      <Label>Data da compra</Label>
                      <Input type="date" value={dataCompra} onChange={e => setDataCompra(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>Fornecedor <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                      <Input value={fornecedor} onChange={e => setFornecedor(e.target.value)} placeholder="Nome do fornecedor" />
                    </div>
                    <div className="space-y-1">
                      <Label>CNPJ <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                      <Input value={cnpj} onChange={e => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" />
                    </div>
                    <div className="space-y-1">
                      <Label>Número da NF <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                      <Input value={numeroNota} onChange={e => setNumeroNota(e.target.value)} placeholder="Número da nota fiscal" />
                    </div>
                    <div className="space-y-1">
                      <Label>Valor total (R$)</Label>
                      <Input value={valorTotal} onChange={e => setValorTotal(e.target.value)} placeholder="0,00" inputMode="decimal" />
                    </div>
                    <div className="space-y-1">
                      <Label>Descrição dos itens <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                      <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="Farinha 5kg, Açúcar 2kg..." rows={3} />
                    </div>
                  </TabsContent>
                </ScrollArea>
              </Tabs>
            ) : (
              <ScrollArea className="flex-1">
                <div className="space-y-3 px-1 py-2">
                  <div className="space-y-1">
                    <Label>Data da compra</Label>
                    <Input type="date" value={dataCompra} onChange={e => setDataCompra(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label>Valor total (R$)</Label>
                    <Input value={valorTotal} onChange={e => setValorTotal(e.target.value)} placeholder="0,00" inputMode="decimal" />
                  </div>
                  <div className="space-y-1">
                    <Label>Fornecedor <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                    <Input value={fornecedor} onChange={e => setFornecedor(e.target.value)} placeholder="Nome do fornecedor" />
                  </div>
                  <div className="space-y-1">
                    <Label>Descrição <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                    <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} placeholder="O que foi comprado?" rows={3} />
                  </div>
                </div>
              </ScrollArea>
            )}

            <DialogFooter className="pt-3 border-t border-border">
              <Button variant="outline" onClick={() => { if (step === "form") setStep("tipo"); else { reset(); onClose(); } }}>
                {step === "form" ? "Voltar" : "Cancelar"}
              </Button>
              <Button onClick={handleSave} disabled={saving || !valorTotal}>
                {saving ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Salvando...</> : "Confirmar e salvar"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
