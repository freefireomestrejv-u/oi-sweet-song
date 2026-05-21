import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import imageCompression from "browser-image-compression";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getHojeBrasilia } from "@/utils/dataBrasilia";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  ArrowLeft, Plus, Pencil, Trash2, GripVertical, Power, Image as ImageIcon,
  Copy, ExternalLink, Settings2, Tag, ShoppingBag, Upload, X, Clock, MapPin, Star, Layers, DollarSign, ListOrdered, CalendarDays, CalendarClock, Pin, RefreshCw,
  Store, UtensilsCrossed, Truck, Eye, Palette, ChevronRight, Sun, Moon, QrCode, Download, Share2,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import QRCode from "qrcode";

// ── QR Code Modal ──
function QRCodeModal({ open, onClose, url, nomeEstabelecimento }: { open: boolean; onClose: () => void; url: string; nomeEstabelecimento: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [qrDataUrl, setQrDataUrl] = useState("");

  useEffect(() => {
    if (!open || !url) return;
    QRCode.toDataURL(url, { width: 512, margin: 2, color: { dark: "#000000", light: "#ffffff" } })
      .then(setQrDataUrl);
  }, [open, url]);

  const generateShareImage = useCallback(async (): Promise<Blob | null> => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    canvas.width = 600;
    canvas.height = 750;

    // White background
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Title
    ctx.fillStyle = "#111111";
    ctx.textAlign = "center";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    ctx.fillText("Acesse o cardápio do", canvas.width / 2, 60);
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(nomeEstabelecimento, canvas.width / 2, 100);

    // QR Code
    if (qrDataUrl) {
      const img = new Image();
      img.src = qrDataUrl;
      await new Promise(r => { img.onload = r; });
      const qrSize = 400;
      ctx.drawImage(img, (canvas.width - qrSize) / 2, 140, qrSize, qrSize);
    }

    // Footer
    ctx.fillStyle = "#999999";
    ctx.font = "14px system-ui, -apple-system, sans-serif";
    ctx.fillText("Aponte a câmera do celular para o QR Code", canvas.width / 2, 590);
    ctx.font = "bold 12px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#bbbbbb";
    ctx.fillText("Powered by Vaibly", canvas.width / 2, 720);

    return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
  }, [qrDataUrl, nomeEstabelecimento]);

  const handleDownload = useCallback(async () => {
    const blob = await generateShareImage();
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `qrcode-${nomeEstabelecimento.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("QR Code baixado!");
  }, [generateShareImage, nomeEstabelecimento]);

  const handleShareWhatsApp = useCallback(async () => {
    const blob = await generateShareImage();
    if (!blob) return;
    const file = new File([blob], "qrcode-cardapio.png", { type: "image/png" });

    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: `Cardápio ${nomeEstabelecimento}` });
        return;
      } catch {}
    }
    // Fallback: open WhatsApp with text
    const text = encodeURIComponent(`Acesse o cardápio do ${nomeEstabelecimento}: ${url}`);
    window.open(`https://wa.me/?text=${text}`, "_blank");
  }, [generateShareImage, nomeEstabelecimento, url]);

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-sm p-6">
        <DialogHeader>
          <DialogTitle className="text-foreground text-center">QR Code do Cardápio</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-6 mt-2">
          {/* Preview */}
          <div className="bg-white rounded-2xl p-6 w-full flex flex-col items-center">
            <p className="text-gray-800 text-sm font-medium mb-1">Acesse o cardápio do</p>
            <p className="text-gray-900 text-lg font-black mb-4">{nomeEstabelecimento}</p>
            {qrDataUrl && <img src={qrDataUrl} alt="QR Code" className="w-48 h-48" />}
            <p className="text-gray-400 text-xs mt-4">Aponte a câmera do celular</p>
          </div>

          {/* Actions */}
          <div className="flex gap-3 w-full">
            <Button variant="outline" className="flex-1 gap-2" onClick={handleDownload}>
              <Download className="h-4 w-4" /> Baixar PNG
            </Button>
            <Button className="flex-1 gap-2 bg-green-600 hover:bg-green-700 text-white" onClick={handleShareWhatsApp}>
              <Share2 className="h-4 w-4" /> WhatsApp
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function slugify(text: string) {
  return text
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const DIAS_SEMANA = [
  { key: 0, label: "Dom", full: "Domingo" },
  { key: 1, label: "Seg", full: "Segunda" },
  { key: 2, label: "Ter", full: "Terça" },
  { key: 3, label: "Qua", full: "Quarta" },
  { key: 4, label: "Qui", full: "Quinta" },
  { key: 5, label: "Sex", full: "Sexta" },
  { key: 6, label: "Sáb", full: "Sábado" },
];

const BADGES = [
  { value: "nenhum", label: "Nenhum" },
  { value: "novidade", label: "Novidade" },
  { value: "recomendado", label: "Recomendado" },
  { value: "mais_pedido", label: "Mais Pedido" },
  { value: "promocao", label: "Promoção" },
];

type HorarioItem = { dia: number; aberto: boolean; hora_abre: string; hora_fecha: string };

const DEFAULT_HORARIOS: HorarioItem[] = DIAS_SEMANA.map(d => ({
  dia: d.key, aberto: d.key >= 1 && d.key <= 5, hora_abre: "09:00", hora_fecha: "22:00",
}));

// ── Shared helpers ──
const compressImage = async (file: File) => {
  return imageCompression(file, { maxSizeMB: 0.4, maxWidthOrHeight: 1200, initialQuality: 0.8, useWebWorker: true });
};

// ══════════════════════════════════════════════════
// ── ABA 1: PERFIL ──
// ══════════════════════════════════════════════════
function PerfilTab({ cardapio, onSaved }: { cardapio: any; onSaved: () => void }) {
  const [nome, setNome] = useState(cardapio?.nome_estabelecimento ?? "");
  const [slug, setSlug] = useState(cardapio?.slug ?? "");
  const [cor, setCor] = useState(cardapio?.cor_principal || "#84cc16");
  const [tema, setTema] = useState(cardapio?.tema ?? "claro");
  const [logoUrl, setLogoUrl] = useState(cardapio?.logo_url ?? "");
  const [bannerUrl, setBannerUrl] = useState(cardapio?.banner_url ?? "");
  const [enderecoVal, setEnderecoVal] = useState(cardapio?.endereco ?? "");
  const [uploading, setUploading] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugTimer, setSlugTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!cardapio?.slug && nome) setSlug(slugify(nome));
  }, [nome, cardapio?.slug]);

  useEffect(() => {
    if (slugTimer) clearTimeout(slugTimer);
    const s = slugify(slug);
    if (!s) { setSlugStatus("idle"); return; }
    if (s === cardapio?.slug) { setSlugStatus("available"); return; }
    setSlugStatus("checking");
    const timer = setTimeout(async () => {
      const { data } = await supabase
        .from("cardapio_digital")
        .select("id")
        .eq("slug", s)
        .neq("id", cardapio?.id ?? "")
        .maybeSingle();
      setSlugStatus(data ? "taken" : "available");
    }, 400);
    setSlugTimer(timer);
    return () => clearTimeout(timer);
  }, [slug, cardapio?.id, cardapio?.slug]);

  const uploadFile = async (file: File, folder: string, setter: (url: string) => void, setLoading: (v: boolean) => void) => {
    setLoading(true);
    try {
      const compressed = await compressImage(file);
      const ext = file.name.split(".").pop();
      const path = `${folder}/${cardapio?.id ?? "new"}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("cardapio-digital").upload(path, compressed, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("cardapio-digital").getPublicUrl(path);
      setter(data.publicUrl);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    if (!nome.trim() || !slug.trim()) {
      toast.error("Preencha nome e slug");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        nome_estabelecimento: nome,
        slug: slugify(slug),
        logo_url: logoUrl || null,
        banner_url: bannerUrl || null,
        endereco: enderecoVal || null,
      };
      if (cardapio?.id) {
        const { error } = await supabase.from("cardapio_digital").update(payload).eq("id", cardapio.id);
        if (error) throw error;
      }
      toast.success("Perfil salvo!");
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="grid gap-5 grid-cols-1 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground font-bold">Nome do estabelecimento</Label>
            <Input value={nome} onChange={e => setNome(e.target.value)} className="border-input bg-secondary text-foreground text-base font-semibold" placeholder="Meu Restaurante" />
          </div>
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground font-bold">Nome que aparecerá no link</Label>
            <Input value={slug} onChange={e => setSlug(e.target.value)} className="border-input bg-secondary text-foreground text-sm" placeholder="meu-restaurante" />
            <div className="rounded-xl bg-secondary px-3 py-2">
              <p className="text-[10px] text-muted-foreground mb-0.5">Seu link ficará assim:</p>
              <p className="text-xs text-foreground font-semibold font-mono break-all">{window.location.origin}/cardapio-digital/<span className="text-primary">{slugify(slug) || "..."}</span></p>
            </div>
            {slugStatus === "checking" && <p className="text-xs text-warning">Verificando...</p>}
            {slugStatus === "available" && slug && <p className="text-xs text-success font-bold">Disponível</p>}
            {slugStatus === "taken" && <p className="text-xs text-destructive font-bold">Este nome já está em uso</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-6">
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground font-bold">Logo</Label>
            <div className="flex items-center gap-4">
              {logoUrl ? (
                <div className="relative shrink-0">
                  <img src={logoUrl} alt="Logo" className="h-20 w-20 rounded-2xl object-cover border border-border" />
                  <button onClick={() => setLogoUrl("")} className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-lg"><X className="h-3 w-3" /></button>
                </div>
              ) : (
                <div className="h-20 w-20 rounded-2xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground shrink-0"><ImageIcon className="h-8 w-8" /></div>
              )}
              <label className="cursor-pointer">
                <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], "logos", setLogoUrl, setUploading)} />
                <span className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary/80 transition-colors">
                  <Upload className="h-4 w-4" />{uploading ? "Enviando..." : "Enviar logo"}
                </span>
              </label>
            </div>
          </div>
          <div className="border-t border-border" />
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground font-bold">Banner</Label>
            {bannerUrl ? (
              <div className="relative">
                <img src={bannerUrl} alt="Banner" className="w-full h-28 rounded-xl object-cover border border-border" />
                <button onClick={() => setBannerUrl("")} className="absolute top-1 right-1 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center shadow-lg"><X className="h-3 w-3" /></button>
              </div>
            ) : (
              <div className="w-full h-28 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground"><ImageIcon className="h-8 w-8" /></div>
            )}
            <label className="cursor-pointer inline-block">
              <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], "banners", setBannerUrl, setUploadingBanner)} />
              <span className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary/80 transition-colors">
                <Upload className="h-4 w-4" />{uploadingBanner ? "Enviando..." : "Enviar banner"}
              </span>
            </label>
            <p className="text-[11px] text-muted-foreground leading-relaxed">Dimensão ideal: <strong className="text-foreground">1200 × 675 px</strong> (16:9).</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
        <Label className="text-xs text-muted-foreground font-bold">Endereço</Label>
        <Input value={enderecoVal} onChange={e => setEnderecoVal(e.target.value)} className="border-input bg-secondary text-foreground" placeholder="Rua X, 123 - Bairro, Cidade" />
        <p className="text-[11px] text-muted-foreground">Exibido no cardápio com link para o Google Maps</p>
      </div>

      <Button onClick={save} disabled={saving || slugStatus === "taken" || slugStatus === "checking"} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-xl px-8 py-3 text-base">
        {saving ? "Salvando..." : "Salvar Perfil"}
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════
// ── APARÊNCIA ──
// ══════════════════════════════════════════════════
function AparenciaTab({ cardapio, onSaved }: { cardapio: any; onSaved: () => void }) {
  const [cor, setCor] = useState(cardapio?.cor_principal || "#84cc16");
  const [tema, setTema] = useState(cardapio?.tema ?? "claro");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.from("cardapio_digital").update({ cor_principal: cor, tema }).eq("id", cardapio.id);
      if (error) throw error;
      toast.success("Aparência salva!");
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="rounded-2xl border border-border bg-card p-5 space-y-5">
        <div className="space-y-3">
          <Label className="text-xs text-muted-foreground font-bold">Cor de destaque</Label>
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl border-2 border-border shadow-inner shrink-0" style={{ backgroundColor: cor }} />
            <label className="cursor-pointer">
              <input type="color" value={cor || "#84cc16"} onChange={e => setCor(e.target.value)} className="sr-only" />
              <span className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-sm font-bold text-foreground hover:bg-secondary/80 transition-colors">
                Escolher cor
              </span>
            </label>
          </div>
        </div>
        <div className="space-y-2">
          <span className="text-sm text-muted-foreground font-medium">Tema</span>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setTema("claro")}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 transition-all ${tema === "claro" ? "border-primary bg-primary/10" : "border-border bg-secondary hover:border-muted-foreground/30"}`}
            >
              <Sun className="h-5 w-5 text-foreground" />
              <span className="text-sm font-bold text-foreground">Claro</span>
            </button>
            <button
              type="button"
              onClick={() => setTema("escuro")}
              className={`flex flex-col items-center gap-2 rounded-xl border-2 px-4 py-4 transition-all ${tema === "escuro" ? "border-primary bg-primary/10" : "border-border bg-secondary hover:border-muted-foreground/30"}`}
            >
              <Moon className="h-5 w-5 text-foreground" />
              <span className="text-sm font-bold text-foreground">Escuro</span>
            </button>
          </div>
        </div>
      </div>

      <Button onClick={save} disabled={saving} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-xl px-8 py-3 text-base">
        {saving ? "Salvando..." : "Salvar Aparência"}
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════
// ── ABA 2: CARDÁPIO (modo + categorias + produtos + adicionais + hoje) ──
// ══════════════════════════════════════════════════
function CardapioTab({ cardapio, onSaved }: { cardapio: any; onSaved: () => void }) {
  const [modoCardapio, setModoCardapio] = useState(cardapio?.modo_cardapio ?? "fixo");
  const [savingModo, setSavingModo] = useState(false);
  const [modoSheetOpen, setModoSheetOpen] = useState(false);
  const [activeSubView, setActiveSubView] = useState<"categorias" | "produtos" | "adicionais" | "hoje" | null>(null);

  const isDiario = modoCardapio === "diario";

  const saveModo = async (newModo: string) => {
    setSavingModo(true);
    try {
      const { error } = await supabase.from("cardapio_digital").update({ modo_cardapio: newModo }).eq("id", cardapio.id);
      if (error) throw error;
      setModoCardapio(newModo);
      toast.success("Modo do cardápio salvo!");
      setModoSheetOpen(false);
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingModo(false);
    }
  };

  const modoAtual = MODOS_INFO.find(m => m.key === modoCardapio);

  const menuItems = [
    { key: "categorias" as const, label: "Categorias", desc: "Organize as seções do cardápio", icon: Tag },
    { key: "produtos" as const, label: "Produtos", desc: "Gerencie seus itens e preços", icon: ShoppingBag },
    ...(isDiario ? [{ key: "hoje" as const, label: "Itens de Hoje", desc: "Gerencie o cardápio do dia", icon: Clock }] : []),
    { key: "adicionais" as const, label: "Adicionais", desc: "Extras e personalizações dos pedidos", icon: Layers },
  ];

  // Sub-view with back button
  if (activeSubView) {
    const current = menuItems.find(m => m.key === activeSubView);
    return (
      <div className="space-y-4 overflow-x-hidden">
        <button onClick={() => setActiveSubView(null)} className="flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" />
          Voltar
        </button>
        <h3 className="text-lg font-bold text-foreground">{current?.label}</h3>
        {activeSubView === "categorias" && <CategoriasManager cardapioId={cardapio.id} />}
        {activeSubView === "produtos" && <ProdutosManager cardapioId={cardapio.id} />}
        {activeSubView === "hoje" && isDiario && <CardapioDiarioManager cardapioId={cardapio.id} />}
        {activeSubView === "adicionais" && <AdicionaisManager cardapioId={cardapio.id} />}
      </div>
    );
  }

  return (
    <div className="space-y-4 overflow-x-hidden">
      {/* Modo do Cardápio — List Item */}
      <button
        onClick={() => setModoSheetOpen(true)}
        className="w-full flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-secondary/50 transition-colors text-left"
      >
        <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
          <RefreshCw className="h-4 w-4 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-bold text-foreground">Modo do Cardápio</span>
        </div>
        <span className="text-xs font-semibold text-muted-foreground">{modoAtual?.label ?? "Fixo"}</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
      </button>

      {/* Modo bottom sheet */}
      <Dialog open={modoSheetOpen} onOpenChange={setModoSheetOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Modo do Cardápio</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">Como funciona o seu cardápio?</p>
          <div className="space-y-2 mt-2">
            {MODOS_INFO.map(m => (
              <button
                key={m.key}
                onClick={() => saveModo(m.key)}
                disabled={savingModo}
                className={`w-full text-left rounded-xl border-2 p-3 transition-all ${modoCardapio === m.key ? "border-primary bg-primary/10" : "border-border bg-secondary hover:border-primary/40"}`}
              >
                <div className="flex items-center gap-2 mb-0.5">
                  <m.icon className={`h-4 w-4 ${modoCardapio === m.key ? "text-primary" : "text-muted-foreground"}`} />
                  <span className="text-sm font-bold text-foreground">{m.label}</span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">{m.desc}</p>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Submenu cards */}
      <div className="space-y-2">
        {menuItems.map(item => (
          <button
            key={item.key}
            onClick={() => setActiveSubView(item.key)}
            className="w-full flex items-center gap-3 rounded-2xl border border-border bg-card p-4 hover:bg-secondary/50 transition-colors text-left"
          >
            <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <item.icon className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-sm font-bold text-foreground block">{item.label}</span>
              <span className="text-[11px] text-muted-foreground">{item.desc}</span>
            </div>
            <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════
// ── ABA 3: ENTREGA ──
// ══════════════════════════════════════════════════
function EntregaTab({ cardapio, onSaved }: { cardapio: any; onSaved: () => void }) {
  const [whatsapp, setWhatsapp] = useState(cardapio?.whatsapp ?? "");
  const [entrega, setEntrega] = useState(cardapio?.oferece_entrega ?? false);
  const [formas, setFormas] = useState<string[]>(cardapio?.formas_pagamento_entrega ?? []);
  const [pedidoMinimo, setPedidoMinimo] = useState(cardapio?.pedido_minimo_entrega ? String(cardapio.pedido_minimo_entrega) : "");
  const [categoriasSugestao, setCategoriasSugestao] = useState<string[]>((cardapio?.categorias_sugestao as string[]) ?? []);
  const [saving, setSaving] = useState(false);

  const { data: categoriasDisponiveis = [] } = useQuery({
    queryKey: ["cd-cats-sugestao", cardapio?.id],
    queryFn: async () => {
      const { data } = await supabase.from("cardapio_digital_categorias").select("id, nome").eq("cardapio_id", cardapio.id).eq("ativo", true).order("ordem");
      return data ?? [];
    },
    enabled: !!cardapio?.id,
  });

  const toggleForma = (f: string) => {
    setFormas(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);
  };

  const toggleCategoriaSugestao = (catId: string) => {
    setCategoriasSugestao(prev => prev.includes(catId) ? prev.filter(x => x !== catId) : [...prev, catId]);
  };

  const save = async () => {
    if (!whatsapp.trim()) {
      toast.error("Preencha o WhatsApp");
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        whatsapp,
        oferece_entrega: entrega,
        formas_pagamento_entrega: entrega ? formas : [],
        pedido_minimo_entrega: entrega && pedidoMinimo ? Number(pedidoMinimo) : null,
        categorias_sugestao: categoriasSugestao,
      };
      const { error } = await supabase.from("cardapio_digital").update(payload).eq("id", cardapio.id);
      if (error) throw error;
      toast.success("Entrega salva!");
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="grid gap-5 grid-cols-1 md:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <Label className="text-xs text-muted-foreground font-bold">WhatsApp</Label>
          <Input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} className="border-input bg-secondary text-foreground text-base font-semibold" placeholder="(11) 99999-9999" />
          <p className="text-[11px] text-muted-foreground">Pedidos serão enviados para este número</p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
          <Label className="text-xs text-muted-foreground font-bold">Entrega</Label>
          <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3">
            <span className="text-sm text-foreground font-bold">Oferece entrega?</span>
            <Switch checked={entrega} onCheckedChange={setEntrega} className="data-[state=checked]:bg-primary" />
          </div>
          {entrega && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-[11px] text-muted-foreground font-bold">Formas de pagamento na entrega</p>
                {["dinheiro", "pix", "credito", "debito"].map(f => (
                  <label key={f} className="flex items-center gap-3 text-sm text-foreground cursor-pointer rounded-xl bg-secondary px-4 py-2.5 hover:bg-secondary/80 transition-colors">
                    <Checkbox checked={formas.includes(f)} onCheckedChange={() => toggleForma(f)} />
                    <span className="font-medium">{f.charAt(0).toUpperCase() + f.slice(1)}</span>
                  </label>
                ))}
              </div>
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground font-bold">Valor mínimo para entrega (opcional)</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={pedidoMinimo}
                  onChange={e => setPedidoMinimo(e.target.value)}
                  className="border-input bg-secondary text-foreground text-base font-semibold"
                  placeholder="Ex: 20.00"
                />
                <p className="text-[11px] text-muted-foreground">Deixe vazio para não exigir valor mínimo</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Sugestões no carrinho */}
      <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
        <Label className="text-xs text-muted-foreground font-bold">Sugestões no carrinho</Label>
        <p className="text-[11px] text-muted-foreground">Selecione as categorias que aparecerão como sugestão quando o cliente visualizar o carrinho.</p>
        <div className="space-y-1.5">
          {categoriasDisponiveis.map((cat: any) => (
            <label key={cat.id} className="flex items-center gap-3 text-sm text-foreground cursor-pointer rounded-xl bg-secondary px-4 py-2.5 hover:bg-secondary/80 transition-colors">
              <Checkbox checked={categoriasSugestao.includes(cat.id)} onCheckedChange={() => toggleCategoriaSugestao(cat.id)} />
              <span className="font-medium">{cat.nome}</span>
            </label>
          ))}
          {categoriasDisponiveis.length === 0 && (
            <p className="text-xs text-muted-foreground italic">Nenhuma categoria cadastrada ainda.</p>
          )}
        </div>
      </div>

      <Button onClick={save} disabled={saving} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-xl px-8 py-3 text-base">
        {saving ? "Salvando..." : "Salvar Entrega"}
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════
// ── ABA 4: HORÁRIOS ──
// ══════════════════════════════════════════════════
function HorariosTab({ cardapio, onSaved }: { cardapio: any; onSaved: () => void }) {
  const [horarios, setHorarios] = useState<HorarioItem[]>(() => {
    const saved = cardapio?.horario_funcionamento;
    if (Array.isArray(saved) && saved.length === 7) return saved as HorarioItem[];
    return DEFAULT_HORARIOS;
  });
  const [saving, setSaving] = useState(false);

  const updateHorario = (dia: number, field: keyof HorarioItem, value: any) => {
    setHorarios(prev => prev.map(h => h.dia === dia ? { ...h, [field]: value } : h));
  };

  const save = async () => {
    setSaving(true);
    try {
      const { error } = await supabase.from("cardapio_digital").update({ horario_funcionamento: horarios }).eq("id", cardapio.id);
      if (error) throw error;
      toast.success("Horários salvos!");
      onSaved();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="rounded-2xl border border-border bg-card p-4 md:p-6 space-y-3">
        <p className="text-sm font-bold text-foreground mb-2">Dias da semana</p>
        {horarios.map(h => (
          <div key={h.dia} className="flex flex-wrap items-center gap-2 rounded-xl bg-secondary px-3 py-2.5">
            <Switch checked={h.aberto} onCheckedChange={v => updateHorario(h.dia, "aberto", v)} className="data-[state=checked]:bg-primary shrink-0" />
            <span className="text-sm font-bold text-foreground w-[70px] shrink-0">{DIAS_SEMANA[h.dia].full}</span>
            {h.aberto ? (
              <div className="flex items-center gap-1.5 ml-auto">
                <select value={h.hora_abre} onChange={e => updateHorario(h.dia, "hora_abre", e.target.value)} className="bg-background text-foreground text-xs rounded-lg px-2 py-1.5 border border-border appearance-none cursor-pointer">
                  {Array.from({ length: 48 }, (_, i) => { const hh = String(Math.floor(i / 2)).padStart(2, "0"); const mm = i % 2 === 0 ? "00" : "30"; return `${hh}:${mm}`; }).map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <span className="text-muted-foreground text-[10px]">até</span>
                <select value={h.hora_fecha} onChange={e => updateHorario(h.dia, "hora_fecha", e.target.value)} className="bg-background text-foreground text-xs rounded-lg px-2 py-1.5 border border-border appearance-none cursor-pointer">
                  {Array.from({ length: 48 }, (_, i) => { const hh = String(Math.floor(i / 2)).padStart(2, "0"); const mm = i % 2 === 0 ? "00" : "30"; return `${hh}:${mm}`; }).map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            ) : (
              <span className="ml-auto text-xs text-muted-foreground">Fechado</span>
            )}
          </div>
        ))}
      </div>

      <Button onClick={save} disabled={saving} className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-xl px-8 py-3 text-base">
        {saving ? "Salvando..." : "Salvar Horários"}
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════
// ── Categories Manager ──
// ══════════════════════════════════════════════════
function CategoriasManager({ cardapioId }: { cardapioId: string }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [isSugestao, setIsSugestao] = useState(false);

  const { data: categorias = [], isLoading } = useQuery({
    queryKey: ["cd-categorias", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_categorias").select("*").eq("cardapio_id", cardapioId).order("ordem");
      if (error) throw error;
      return data;
    },
  });

  const { data: cardapio } = useQuery({
    queryKey: ["cd-cardapio-modo", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital").select("modo_cardapio, categorias_sugestao").eq("id", cardapioId).single();
      if (error) throw error;
      return data;
    },
  });

  const categoriasSugestao: string[] = (cardapio?.categorias_sugestao as string[]) ?? [];
  const isSemanalOuDiario = cardapio?.modo_cardapio === "semanal" || cardapio?.modo_cardapio === "diario";

  const saveMut = useMutation({
    mutationFn: async () => {
      if (editId) {
        const { error } = await supabase.from("cardapio_digital_categorias").update({ nome }).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cardapio_digital_categorias").insert({ nome, cardapio_id: cardapioId });
        if (error) throw error;
      }
      // Update categorias_sugestao on cardapio_digital
      const catId = editId;
      if (catId) {
        const isCurrentlySugestao = categoriasSugestao.includes(catId);
        if (isSugestao && !isCurrentlySugestao) {
          await supabase.from("cardapio_digital").update({ categorias_sugestao: [...categoriasSugestao, catId] }).eq("id", cardapioId);
        } else if (!isSugestao && isCurrentlySugestao) {
          await supabase.from("cardapio_digital").update({ categorias_sugestao: categoriasSugestao.filter(x => x !== catId) }).eq("id", cardapioId);
        }
      }
    },
    onSuccess: async (_, __, ___) => {
      // For new categories, we need to handle sugestao after insert
      if (!editId && isSugestao) {
        // Fetch the latest category to get the new ID
        const { data: latestCats } = await supabase.from("cardapio_digital_categorias").select("id").eq("cardapio_id", cardapioId).order("criado_em", { ascending: false }).limit(1);
        if (latestCats && latestCats.length > 0) {
          const newId = latestCats[0].id;
          await supabase.from("cardapio_digital").update({ categorias_sugestao: [...categoriasSugestao, newId] }).eq("id", cardapioId);
        }
      }
      qc.invalidateQueries({ queryKey: ["cd-categorias"] });
      qc.invalidateQueries({ queryKey: ["cd-cardapio-modo", cardapioId] });
      qc.invalidateQueries({ queryKey: ["cd-cats-sugestao"] });
      toast.success(editId ? "Categoria atualizada" : "Categoria criada");
      setDialogOpen(false); setEditId(null); setNome(""); setIsSugestao(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cardapio_digital_categorias").delete().eq("id", id);
      if (error) throw error;
      // Also remove from sugestao if present
      if (categoriasSugestao.includes(id)) {
        await supabase.from("cardapio_digital").update({ categorias_sugestao: categoriasSugestao.filter(x => x !== id) }).eq("id", cardapioId);
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-categorias"] }); qc.invalidateQueries({ queryKey: ["cd-cardapio-modo", cardapioId] }); toast.success("Categoria excluída"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleFixa = useMutation({
    mutationFn: async ({ id, fixa }: { id: string; fixa: boolean }) => { const { error } = await supabase.from("cardapio_digital_categorias").update({ fixa }).eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-categorias"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const reorderMut = useMutation({
    mutationFn: async (updates: { id: string; ordem: number }[]) => { for (const u of updates) { await supabase.from("cardapio_digital_categorias").update({ ordem: u.ordem }).eq("id", u.id); } },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cd-categorias"] }),
  });

  const swap = (idx: number, dir: -1 | 1) => {
    const t = idx + dir;
    if (t < 0 || t >= categorias.length) return;
    const a = categorias[idx], b = categorias[t];
    reorderMut.mutate([{ id: a.id, ordem: b.ordem }, { id: b.id, ordem: a.ordem }]);
  };

  const openEdit = (cat: any) => {
    setEditId(cat.id);
    setNome(cat.nome);
    setIsSugestao(categoriasSugestao.includes(cat.id));
    setDialogOpen(true);
  };

  if (isLoading) return <div className="flex h-20 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-foreground">Categorias</h2><p className="text-xs text-muted-foreground">Organize as seções do cardápio</p></div>
        <button onClick={() => { setEditId(null); setNome(""); setIsSugestao(false); setDialogOpen(true); }} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all"><Plus className="h-4 w-4" /> Nova</button>
      </div>

      {categorias.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-border bg-card/30">
          <Tag className="h-10 w-10 text-muted-foreground/50 mb-3" /><p className="text-sm text-muted-foreground">Nenhuma categoria criada</p>
        </div>
      ) : (
        <div className="space-y-2">
          {categorias.map((cat: any, idx: number) => (
            <div key={cat.id} className="flex items-center justify-between rounded-2xl border border-border bg-card/50 p-3 md:p-4 hover:bg-card transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <Tag className="h-5 w-5 text-muted-foreground shrink-0" />
                <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-foreground">{cat.nome}</span>
                  {isSemanalOuDiario && cat.fixa && <span className="text-[10px] font-bold uppercase tracking-wider bg-primary/20 text-primary px-2 py-0.5 rounded-full">Fixa</span>}
                  {categoriasSugestao.includes(cat.id) && <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-600 dark:text-amber-400 px-2 py-0.5 rounded-full">Sugestão</span>}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isSemanalOuDiario && (
                  <button onClick={() => toggleFixa.mutate({ id: cat.id, fixa: !cat.fixa })} className={`px-2 py-1 text-[10px] font-bold uppercase tracking-wider rounded-lg transition-colors mr-1 ${cat.fixa ? "bg-primary/20 text-primary" : "bg-secondary text-muted-foreground hover:bg-primary/10"}`}>
                    {cat.fixa ? "Fixa" : "Fixar"}
                  </button>
                )}
                <button onClick={() => swap(idx, -1)} disabled={idx === 0} className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 rounded-lg hover:bg-secondary">↑</button>
                <button onClick={() => swap(idx, 1)} disabled={idx === categorias.length - 1} className="p-1.5 text-muted-foreground hover:text-foreground disabled:opacity-30 rounded-lg hover:bg-secondary">↓</button>
                <button onClick={() => openEdit(cat)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => { if (confirm("Excluir categoria?")) deleteMut.mutate(cat.id); }} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-secondary"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={o => { if (!o) { setDialogOpen(false); setEditId(null); setNome(""); setIsSugestao(false); } else setDialogOpen(true); }}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl">
          <DialogHeader><DialogTitle className="text-foreground">{editId ? "Editar Categoria" : "Nova Categoria"}</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); saveMut.mutate(); }} className="space-y-4 pt-2">
            <Input value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex: Pizzas" required className="border-input bg-secondary text-foreground" />
            <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3">
              <div>
                <span className="text-sm text-foreground font-bold">Sugestão no carrinho</span>
                <p className="text-[11px] text-muted-foreground">Produtos desta categoria aparecerão como recomendação no resumo do pedido</p>
              </div>
              <Switch checked={isSugestao} onCheckedChange={setIsSugestao} className="data-[state=checked]:bg-primary" />
            </div>
            <Button type="submit" disabled={saveMut.isPending} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold">{saveMut.isPending ? "Salvando..." : "Salvar"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Adicionais Manager ──
function AdicionaisManager({ cardapioId }: { cardapioId: string }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [exibicao, setExibicao] = useState("produto");
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [nomeExibido, setNomeExibido] = useState("");
  const [tipoSelecao, setTipoSelecao] = useState("unica");
  const [tipoAcao, setTipoAcao] = useState("adicionar");
  const [obrigatorio, setObrigatorio] = useState(false);
  const [maxSelecoes, setMaxSelecoes] = useState("");
  const [vinculacaoTipo, setVinculacaoTipo] = useState("todos");
  const [categoriasVinc, setCategoriasVinc] = useState<string[]>([]);
  const [produtosVinc, setProdutosVinc] = useState<string[]>([]);
  const [opcaoNome, setOpcaoNome] = useState("");
  const [opcaoPreco, setOpcaoPreco] = useState("");
  const [opcaoFotoUrl, setOpcaoFotoUrl] = useState("");
  const [uploadingOpcaoFoto, setUploadingOpcaoFoto] = useState(false);
  const [addingOpcaoTo, setAddingOpcaoTo] = useState<string | null>(null);

  const { data: grupos = [], isLoading } = useQuery({
    queryKey: ["cd-adicionais-all", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_adicionais_grupos")
        .select("*, cardapio_digital_adicionais_opcoes(*)")
        .eq("cardapio_id", cardapioId)
        .order("ordem");
      if (error) throw error;
      return data;
    },
  });

  const { data: categorias = [] } = useQuery({
    queryKey: ["cd-categorias", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_categorias").select("*").eq("cardapio_id", cardapioId).order("ordem");
      if (error) throw error;
      return data;
    },
  });

  const { data: produtos = [] } = useQuery({
    queryKey: ["cd-produtos", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_produtos").select("id, nome").eq("cardapio_id", cardapioId).order("nome");
      if (error) throw error;
      return data;
    },
  });

  const resetForm = () => {
    setDialogOpen(false); setEditId(null); setNome(""); setNomeExibido(""); setTipoSelecao("unica");
    setTipoAcao("adicionar"); setObrigatorio(false); setMaxSelecoes(""); setVinculacaoTipo("todos");
    setCategoriasVinc([]); setProdutosVinc([]); setExibicao("produto");
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload: any = {
        cardapio_id: cardapioId, nome, nome_exibido: nomeExibido.trim() || "Adicionais",
        tipo_selecao: tipoSelecao, tipo_acao: tipoAcao, obrigatorio,
        max_selecoes: maxSelecoes ? Number(maxSelecoes) : null,
        vinculacao_tipo: vinculacaoTipo,
        produto_id: vinculacaoTipo === "produto" && produtosVinc.length === 1 ? produtosVinc[0] : null,
        categoria_id: vinculacaoTipo === "categoria" && categoriasVinc.length === 1 ? categoriasVinc[0] : null,
        produto_ids: vinculacaoTipo === "produto" ? produtosVinc : [],
        categoria_ids: vinculacaoTipo === "categoria" ? categoriasVinc : [],
        exibicao,
      };
      if (editId) {
        const { error } = await supabase.from("cardapio_digital_adicionais_grupos").update(payload).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cardapio_digital_adicionais_grupos").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-adicionais-all"] }); toast.success(editId ? "Grupo atualizado" : "Grupo criado"); resetForm(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteGrupo = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("cardapio_digital_adicionais_opcoes").delete().eq("grupo_id", id);
      const { error } = await supabase.from("cardapio_digital_adicionais_grupos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-adicionais-all"] }); toast.success("Grupo excluído"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const uploadOpcaoFoto = async (file: File) => {
    setUploadingOpcaoFoto(true);
    try {
      const compressed = await compressImage(file);
      const ext = file.name.split(".").pop();
      const path = `adicionais/${cardapioId}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("cardapio-digital").upload(path, compressed, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("cardapio-digital").getPublicUrl(path);
      setOpcaoFotoUrl(data.publicUrl);
    } catch (e: any) { toast.error(e.message); } finally { setUploadingOpcaoFoto(false); }
  };

  const addOpcao = useMutation({
    mutationFn: async (grupoId: string) => {
      const { error } = await supabase.from("cardapio_digital_adicionais_opcoes").insert({
        grupo_id: grupoId, nome: opcaoNome, preco: Number(opcaoPreco) || 0,
        foto_url: opcaoFotoUrl || null,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-adicionais-all"] }); toast.success("Opção adicionada"); setOpcaoNome(""); setOpcaoPreco(""); setOpcaoFotoUrl(""); setAddingOpcaoTo(null); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteOpcao = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("cardapio_digital_adicionais_opcoes").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-adicionais-all"] }); toast.success("Opção removida"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openEdit = (g: any) => {
    setEditId(g.id); setNome(g.nome); setNomeExibido(g.nome_exibido || ""); setTipoSelecao(g.tipo_selecao);
    setTipoAcao(g.tipo_acao || "adicionar"); setObrigatorio(g.obrigatorio);
    setMaxSelecoes(g.max_selecoes ? String(g.max_selecoes) : "");
    setVinculacaoTipo(g.vinculacao_tipo || "todos");
    // Load from array columns, fallback to single columns for backward compat
    const catIds = (g.categoria_ids && g.categoria_ids.length > 0) ? g.categoria_ids : (g.categoria_id ? [g.categoria_id] : []);
    const prodIds = (g.produto_ids && g.produto_ids.length > 0) ? g.produto_ids : (g.produto_id ? [g.produto_id] : []);
    setCategoriasVinc(catIds);
    setProdutosVinc(prodIds);
    setExibicao(g.exibicao || "produto");
    setDialogOpen(true);
  };

  const TIPO_LABELS: Record<string, string> = { unica: "Escolha única", multipla: "Múltipla escolha" };
  const VINC_LABELS: Record<string, string> = { todos: "Todos", categoria: "Categoria", produto: "Produto" };

  if (isLoading) return <div className="flex h-20 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-foreground">Grupos de Adicionais</h2>
          <p className="text-xs text-muted-foreground">Crie opções extras que aparecem ao cliente</p>
        </div>
        <button onClick={() => { resetForm(); setDialogOpen(true); }} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all shrink-0">
          <Plus className="h-4 w-4" /> Novo grupo
        </button>
      </div>

      {grupos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-border bg-card/30">
          <Layers className="h-10 w-10 text-muted-foreground/50 mb-3" />
          <p className="text-sm text-muted-foreground">Nenhum grupo de adicional criado</p>
        </div>
      ) : (
        <div className="space-y-3">
          {grupos.map((g: any) => {
            const opcoes = g.cardapio_digital_adicionais_opcoes || [];
            const vincLabel = VINC_LABELS[g.vinculacao_tipo] || "Todos";
            let vincDetail = "";
            if (g.vinculacao_tipo === "categoria") {
              const ids = (g.categoria_ids && g.categoria_ids.length > 0) ? g.categoria_ids : (g.categoria_id ? [g.categoria_id] : []);
              const names = ids.map((id: string) => categorias.find((c: any) => c.id === id)?.nome).filter(Boolean);
              vincDetail = names.length > 0 ? names.join(", ") : "—";
            } else if (g.vinculacao_tipo === "produto") {
              const ids = (g.produto_ids && g.produto_ids.length > 0) ? g.produto_ids : (g.produto_id ? [g.produto_id] : []);
              const names = ids.map((id: string) => produtos.find((p: any) => p.id === id)?.nome).filter(Boolean);
              vincDetail = names.length > 0 ? names.join(", ") : "—";
            }
            return (
              <div key={g.id} className="rounded-2xl border border-border bg-card/50 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-bold text-foreground">{g.nome}</h3>
                    {g.nome_exibido && g.nome_exibido !== g.nome && <p className="text-[11px] text-muted-foreground">Exibido como: "{g.nome_exibido}"</p>}
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary text-muted-foreground px-2 py-0.5 rounded-full">{TIPO_LABELS[g.tipo_selecao] || g.tipo_selecao}</span>
                      {g.obrigatorio && <span className="text-[10px] font-bold uppercase tracking-wider bg-destructive/10 text-destructive px-2 py-0.5 rounded-full">Obrigatório</span>}
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${g.tipo_acao === "remover" ? "bg-orange-500/10 text-orange-500" : "bg-primary/10 text-primary"}`}>
                        {g.tipo_acao === "remover" ? "Remover" : "Adicionar"}
                      </span>
                       {g.max_selecoes && <span className="text-[10px] font-bold uppercase tracking-wider bg-secondary text-muted-foreground px-2 py-0.5 rounded-full">Máx {g.max_selecoes}</span>}
                       {g.exibicao === "carrinho" && <span className="text-[10px] font-bold uppercase tracking-wider bg-blue-500/10 text-blue-500 px-2 py-0.5 rounded-full">Carrinho</span>}
                       <span className="text-[10px] text-muted-foreground">{vincLabel}{vincDetail ? `: ${vincDetail}` : ""}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => openEdit(g)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => { if (confirm("Excluir grupo e todas as opções?")) deleteGrupo.mutate(g.id); }} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-secondary"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>

                {opcoes.length > 0 && (
                  <div className="space-y-1">
                    {opcoes.map((op: any) => (
                      <div key={op.id} className="flex items-center justify-between rounded-xl bg-secondary/50 px-3 py-2 gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {op.foto_url && <img src={op.foto_url} alt={op.nome} className="h-8 w-8 rounded-lg object-cover shrink-0" />}
                          <span className="text-sm text-foreground truncate">{op.nome}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground">{Number(op.preco) > 0 ? `+R$ ${Number(op.preco).toFixed(2).replace(".", ",")}` : "Grátis"}</span>
                          <button onClick={() => deleteOpcao.mutate(op.id)} className="p-1 text-muted-foreground hover:text-destructive"><X className="h-3 w-3" /></button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {addingOpcaoTo === g.id ? (
                  <div className="space-y-2">
                    <div className="flex gap-2 flex-wrap">
                      <Input value={opcaoNome} onChange={e => setOpcaoNome(e.target.value)} placeholder="Nome da opção" className="border-input bg-secondary text-foreground text-xs h-9 flex-1 min-w-[120px]" />
                      <Input value={opcaoPreco} onChange={e => setOpcaoPreco(e.target.value)} placeholder="Preço (0 = grátis)" type="number" step="0.01" className="border-input bg-secondary text-foreground text-xs h-9 w-28" />
                    </div>
                    <div className="flex items-center gap-2">
                      {opcaoFotoUrl ? (
                        <div className="relative shrink-0">
                          <img src={opcaoFotoUrl} alt="" className="h-9 w-9 rounded-lg object-cover border border-border" />
                          <button type="button" onClick={() => setOpcaoFotoUrl("")} className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"><X className="h-2.5 w-2.5" /></button>
                        </div>
                      ) : (
                        <label className="cursor-pointer shrink-0">
                          <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadOpcaoFoto(e.target.files[0])} />
                          <span className="flex items-center gap-1 rounded-lg bg-secondary px-2.5 py-1.5 text-[11px] text-muted-foreground hover:bg-secondary/80 transition-colors border border-border">
                            <ImageIcon className="h-3 w-3" />{uploadingOpcaoFoto ? "..." : "Foto"}
                          </span>
                        </label>
                      )}
                      <div className="flex gap-1.5 ml-auto">
                        <Button type="button" size="sm" onClick={() => { addOpcao.mutate(g.id); }} disabled={!opcaoNome} className="bg-primary text-primary-foreground h-9 text-xs">Adicionar</Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => { setAddingOpcaoTo(null); setOpcaoNome(""); setOpcaoPreco(""); setOpcaoFotoUrl(""); }} className="h-9 text-xs">Cancelar</Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button onClick={() => { setAddingOpcaoTo(g.id); setOpcaoNome(""); setOpcaoPreco(""); setOpcaoFotoUrl(""); }} className="flex items-center gap-1.5 text-sm text-primary font-medium hover:underline">
                    <Plus className="h-3.5 w-3.5" /> Adicionar opção
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={o => { if (!o) resetForm(); else setDialogOpen(true); }}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editId ? "Editar Grupo" : "Novo Grupo de Adicional"}</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); saveMut.mutate(); }} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nome do grupo (interno)</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} required className="border-input bg-secondary text-foreground" placeholder="Ex: Ponto da carne, Adicionais" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nome exibido ao cliente</Label>
              <Input value={nomeExibido} onChange={e => setNomeExibido(e.target.value)} className="border-input bg-secondary text-foreground" placeholder="Ex: Adicionais, Guarnições" />
              <p className="text-[11px] text-muted-foreground">Se vazio, será "Adicionais".</p>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Ação do cliente</Label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setTipoAcao("adicionar")} className={`rounded-xl px-3 py-3 text-sm font-bold transition-all text-left ${tipoAcao === "adicionar" ? "bg-primary/10 border-2 border-primary text-primary" : "bg-secondary border-2 border-transparent text-muted-foreground"}`}>
                  <span className="block">Adicionar</span>
                  <span className="text-[10px] font-normal block mt-0.5 opacity-70">Cliente adiciona itens extras</span>
                </button>
                <button type="button" onClick={() => setTipoAcao("remover")} className={`rounded-xl px-3 py-3 text-sm font-bold transition-all text-left ${tipoAcao === "remover" ? "bg-orange-500/10 border-2 border-orange-500 text-orange-500" : "bg-secondary border-2 border-transparent text-muted-foreground"}`}>
                  <span className="block">Remover</span>
                  <span className="text-[10px] font-normal block mt-0.5 opacity-70">Cliente remove ingredientes</span>
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Tipo de seleção</Label>
              <Select value={tipoSelecao} onValueChange={setTipoSelecao}>
                <SelectTrigger className="border-input bg-secondary text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="border-border bg-background text-foreground">
                  <SelectItem value="unica">Seleção única</SelectItem>
                  <SelectItem value="multipla">Seleção múltipla</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3">
              <div>
                <span className="text-sm text-foreground font-bold">Obrigatório</span>
                <p className="text-[11px] text-muted-foreground">Cliente precisa escolher antes de adicionar ao carrinho</p>
              </div>
              <Switch checked={obrigatorio} onCheckedChange={setObrigatorio} className="data-[state=checked]:bg-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Onde exibir</Label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setExibicao("produto")} className={`rounded-xl px-3 py-3 text-sm font-bold transition-all text-left ${exibicao === "produto" ? "bg-primary/10 border-2 border-primary text-primary" : "bg-secondary border-2 border-transparent text-muted-foreground"}`}>
                  <span className="block">No produto</span>
                  <span className="text-[10px] font-normal block mt-0.5 opacity-70">Aparece ao abrir o produto</span>
                </button>
                <button type="button" onClick={() => setExibicao("carrinho")} className={`rounded-xl px-3 py-3 text-sm font-bold transition-all text-left ${exibicao === "carrinho" ? "bg-blue-500/10 border-2 border-blue-500 text-blue-500" : "bg-secondary border-2 border-transparent text-muted-foreground"}`}>
                  <span className="block">No carrinho</span>
                  <span className="text-[10px] font-normal block mt-0.5 opacity-70">Aparece no resumo do pedido</span>
                </button>
              </div>
            </div>
            {tipoSelecao === "multipla" && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Limite máximo de seleções</Label>
                <Input value={maxSelecoes} onChange={e => setMaxSelecoes(e.target.value)} type="number" min="1" className="border-input bg-secondary text-foreground" placeholder="Sem limite" />
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Vincular a</Label>
              <Select value={vinculacaoTipo} onValueChange={v => { setVinculacaoTipo(v); setCategoriasVinc([]); setProdutosVinc([]); }}>
                <SelectTrigger className="border-input bg-secondary text-foreground"><SelectValue /></SelectTrigger>
                <SelectContent className="border-border bg-background text-foreground">
                  <SelectItem value="todos">Todos os produtos</SelectItem>
                  <SelectItem value="categoria">Categorias específicas</SelectItem>
                  <SelectItem value="produto">Produtos específicos</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {vinculacaoTipo === "categoria" && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Categorias</Label>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-input bg-secondary p-2 space-y-1">
                  {categorias.map((c: any) => {
                    const checked = categoriasVinc.includes(c.id);
                    return (
                      <label key={c.id} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 cursor-pointer transition-all ${checked ? "bg-primary/10" : "hover:bg-secondary/80"}`}>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => {
                            if (v) setCategoriasVinc(prev => [...prev, c.id]);
                            else setCategoriasVinc(prev => prev.filter(id => id !== c.id));
                          }}
                          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                        />
                        <span className="text-sm text-foreground">{c.nome}</span>
                      </label>
                    );
                  })}
                </div>
                {categoriasVinc.length > 0 && <p className="text-[11px] text-muted-foreground">{categoriasVinc.length} selecionada(s)</p>}
              </div>
            )}
            {vinculacaoTipo === "produto" && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Produtos</Label>
                <div className="max-h-48 overflow-y-auto rounded-xl border border-input bg-secondary p-2 space-y-1">
                  {produtos.map((p: any) => {
                    const checked = produtosVinc.includes(p.id);
                    return (
                      <label key={p.id} className={`flex items-center gap-2.5 rounded-lg px-3 py-2 cursor-pointer transition-all ${checked ? "bg-primary/10" : "hover:bg-secondary/80"}`}>
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(v) => {
                            if (v) setProdutosVinc(prev => [...prev, p.id]);
                            else setProdutosVinc(prev => prev.filter(id => id !== p.id));
                          }}
                          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                        />
                        <span className="text-sm text-foreground">{p.nome}</span>
                      </label>
                    );
                  })}
                </div>
                {produtosVinc.length > 0 && <p className="text-[11px] text-muted-foreground">{produtosVinc.length} selecionado(s)</p>}
              </div>
            )}
            <Button type="submit" disabled={saveMut.isPending || !nome} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {saveMut.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Products Manager ──
function ProdutosManager({ cardapioId }: { cardapioId: string }) {
  const qc = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [fotoUrl, setFotoUrl] = useState("");
  const [badge, setBadge] = useState("nenhum");
  const [destaque, setDestaque] = useState(false);
  const [precoOriginal, setPrecoOriginal] = useState("");
  const [uploading, setUploading] = useState(false);
  const [diaAtivo, setDiaAtivo] = useState<number | null>(null);
  const [diasSemana, setDiasSemana] = useState<number[]>([]);
  const [temVariacoes, setTemVariacoes] = useState(false);
  const [variacoes, setVariacoes] = useState<{ id?: string; nome: string; preco: string }[]>([]);

  const { data: cardapio } = useQuery({
    queryKey: ["cd-cardapio-modo", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital").select("modo_cardapio").eq("id", cardapioId).single();
      if (error) throw error;
      return data;
    },
  });
  const isSemanal = cardapio?.modo_cardapio === "semanal";

  const { data: categorias = [] } = useQuery({
    queryKey: ["cd-categorias", cardapioId],
    queryFn: async () => { const { data, error } = await supabase.from("cardapio_digital_categorias").select("*").eq("cardapio_id", cardapioId).order("ordem"); if (error) throw error; return data; },
  });

  const { data: produtos = [], isLoading } = useQuery({
    queryKey: ["cd-produtos", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_produtos").select("*, cardapio_digital_categorias(nome, fixa)").eq("cardapio_id", cardapioId).order("ordem");
      if (error) throw error;
      return data;
    },
  });

  const resetForm = () => { setDialogOpen(false); setEditId(null); setNome(""); setDescricao(""); setPreco(""); setCategoriaId(""); setFotoUrl(""); setBadge("nenhum"); setDestaque(false); setPrecoOriginal(""); setDiasSemana([]); setTemVariacoes(false); setVariacoes([]); };

  const uploadFoto = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const ext = file.name.split(".").pop();
      const path = `produtos/${cardapioId}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("cardapio-digital").upload(path, compressed, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("cardapio-digital").getPublicUrl(path);
      setFotoUrl(data.publicUrl);
    } catch (e: any) { toast.error(e.message); } finally { setUploading(false); }
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload: any = {
        nome, descricao: descricao || null, preco: temVariacoes ? 0 : (Number(preco) || 0),
        categoria_id: categoriaId, cardapio_id: cardapioId,
        foto_url: fotoUrl || null,
        badge: badge && badge !== "nenhum" ? badge : null,
        destaque,
        preco_original: badge === "promocao" && precoOriginal ? Number(precoOriginal) : null,
        dias_semana: isSemanal ? diasSemana : [],
        tem_variacoes: temVariacoes,
      };
      let productId = editId;
      if (editId) {
        const { error } = await supabase.from("cardapio_digital_produtos").update(payload).eq("id", editId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from("cardapio_digital_produtos").insert(payload).select("id").single();
        if (error) throw error;
        productId = data.id;
      }
      if (temVariacoes && productId) {
        await supabase.from("cardapio_digital_produto_variacoes").delete().eq("produto_id", productId);
        const validVariacoes = variacoes.filter(v => v.nome.trim());
        if (validVariacoes.length > 0) {
          const { error: vErr } = await supabase.from("cardapio_digital_produto_variacoes").insert(
            validVariacoes.map((v, i) => ({ produto_id: productId!, nome: v.nome.trim(), preco: Number(v.preco) || 0, ordem: i }))
          );
          if (vErr) throw vErr;
        }
      } else if (!temVariacoes && productId) {
        await supabase.from("cardapio_digital_produto_variacoes").delete().eq("produto_id", productId);
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-produtos"] }); toast.success(editId ? "Produto atualizado" : "Produto criado"); resetForm(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      await supabase.from("cardapio_digital_produto_variacoes").delete().eq("produto_id", id);
      const { error } = await supabase.from("cardapio_digital_produtos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-produtos"] }); toast.success("Produto excluído"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMut = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from("cardapio_digital_produtos").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cd-produtos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleDiaProduto = useMutation({
    mutationFn: async ({ produtoId, dia, dias_atuais }: { produtoId: string; dia: number; dias_atuais: number[] }) => {
      const novosDias = dias_atuais.includes(dia) ? dias_atuais.filter(d => d !== dia) : [...dias_atuais, dia].sort();
      const { error } = await supabase.from("cardapio_digital_produtos").update({ dias_semana: novosDias }).eq("id", produtoId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cd-produtos"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const openEdit = async (p: any) => {
    setEditId(p.id); setNome(p.nome); setDescricao(p.descricao ?? ""); setPreco(String(p.preco));
    setCategoriaId(p.categoria_id); setFotoUrl(p.foto_url ?? "");
    setBadge(p.badge ?? "nenhum"); setDestaque(p.destaque ?? false);
    setPrecoOriginal(p.preco_original ? String(p.preco_original) : "");
    setDiasSemana(p.dias_semana || []);
    setTemVariacoes(p.tem_variacoes ?? false);
    if (p.tem_variacoes) {
      const { data: vars } = await supabase.from("cardapio_digital_produto_variacoes").select("*").eq("produto_id", p.id).order("ordem");
      setVariacoes((vars || []).map((v: any) => ({ id: v.id, nome: v.nome, preco: String(v.preco) })));
    } else { setVariacoes([]); }
    setDialogOpen(true);
  };

  if (isLoading) return <div className="flex h-20 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-4 overflow-x-hidden">
      <div className="flex items-center justify-between">
        <div><h2 className="text-xl font-bold text-foreground">Produtos</h2><p className="text-xs text-muted-foreground">Itens do seu cardápio digital</p></div>
        <button onClick={() => { resetForm(); setDialogOpen(true); }} disabled={categorias.length === 0} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50"><Plus className="h-4 w-4" /> Novo</button>
      </div>

      {categorias.length === 0 && (
        <div className="rounded-2xl bg-primary/10 border border-primary/30 p-4">
          <p className="text-sm text-foreground font-bold">Crie uma categoria primeiro</p>
          <p className="text-xs text-muted-foreground mt-1">Antes de adicionar produtos, você precisa ter pelo menos uma categoria.</p>
        </div>
      )}

      {isSemanal && (
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          <button onClick={() => setDiaAtivo(null)} className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${diaAtivo === null ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>Todos</button>
          {DIAS_SEMANA.map(d => (
            <button key={d.key} onClick={() => setDiaAtivo(d.key)} className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${diaAtivo === d.key ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{d.label}</button>
          ))}
        </div>
      )}

      {produtos.length === 0 && categorias.length > 0 ? (
        <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-border bg-card/30">
          <ShoppingBag className="h-10 w-10 text-muted-foreground/50 mb-3" /><p className="text-sm text-muted-foreground">Nenhum produto criado</p>
        </div>
      ) : (
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {produtos.map((p: any) => {
            const catFixa = (p as any).cardapio_digital_categorias?.fixa;
            const diasProd = p.dias_semana || [];
            if (isSemanal && diaAtivo !== null && !catFixa && !diasProd.includes(diaAtivo)) return null;
            return (
              <div key={p.id} className={`rounded-2xl border bg-card/50 overflow-hidden transition-all ${p.ativo ? "border-border" : "border-destructive/30 opacity-60"}`}>
                {p.foto_url && <img src={p.foto_url} alt={p.nome} className="w-full h-32 object-cover" loading="lazy" />}
                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className={`font-bold text-foreground truncate ${!p.ativo ? "line-through" : ""}`}>{p.nome}</h3>
                      <p className="text-xs text-muted-foreground">{(p as any).cardapio_digital_categorias?.nome}{catFixa ? " (fixa)" : ""}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-primary font-bold text-sm whitespace-nowrap">
                        {p.tem_variacoes ? "Variável" : `R$ ${Number(p.preco).toFixed(2).replace(".", ",")}`}
                      </span>
                      <button onClick={() => toggleMut.mutate({ id: p.id, ativo: !p.ativo })} className={`p-1 rounded-lg transition-colors ${p.ativo ? "text-emerald-500" : "text-muted-foreground"}`}>
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {p.badge && <span className="text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary px-2 py-0.5 rounded-full">{p.badge}</span>}
                  {p.descricao && <p className="text-xs text-muted-foreground line-clamp-2">{p.descricao}</p>}
                  {isSemanal && diaAtivo !== null && !catFixa && (
                    <button onClick={() => toggleDiaProduto.mutate({ produtoId: p.id, dia: diaAtivo, dias_atuais: diasProd })} className={`w-full py-2 rounded-xl text-xs font-bold transition-all ${diasProd.includes(diaAtivo) ? "bg-primary/20 text-primary border border-primary/30" : "bg-secondary text-muted-foreground border border-border"}`}>
                      {diasProd.includes(diaAtivo) ? `Ativo na ${DIAS_SEMANA[diaAtivo].full}` : `+ Adicionar na ${DIAS_SEMANA[diaAtivo].full}`}
                    </button>
                  )}
                  {isSemanal && diaAtivo === null && !catFixa && diasProd.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">{diasProd.map((d: number) => <span key={d} className="text-[10px] font-bold bg-secondary text-muted-foreground px-1.5 py-0.5 rounded">{DIAS_SEMANA[d]?.label}</span>)}</div>
                  )}
                  <div className="flex gap-1 pt-1">
                    <button onClick={() => openEdit(p)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => { if (confirm("Excluir produto?")) deleteMut.mutate(p.id); }} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-secondary"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={o => { if (!o) resetForm(); else setDialogOpen(true); }}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editId ? "Editar Produto" : "Novo Produto"}</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); saveMut.mutate(); }} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Foto</Label>
              <div className="flex items-center gap-3">
                {fotoUrl ? (
                  <div className="relative shrink-0">
                    <img src={fotoUrl} alt="" className="h-16 w-16 rounded-xl object-cover border border-border" />
                    <button type="button" onClick={() => setFotoUrl("")} className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"><X className="h-3 w-3" /></button>
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground shrink-0"><ImageIcon className="h-6 w-6" /></div>
                )}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFoto(e.target.files[0])} />
                  <span className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-foreground hover:bg-secondary/80 transition-colors"><Upload className="h-4 w-4" />{uploading ? "..." : "Upload"}</span>
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Categoria</Label>
              <Select value={categoriaId} onValueChange={setCategoriaId} required>
                <SelectTrigger className="border-input bg-secondary text-foreground"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent className="border-border bg-background text-foreground">{categorias.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nome</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} required className="border-input bg-secondary text-foreground" placeholder="Ex: Pizza Margherita" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Descrição</Label>
              <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} className="border-input bg-secondary text-foreground resize-none" placeholder="Ingredientes, detalhes..." rows={3} />
            </div>
            <div className="space-y-3">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Tipo de precificação</Label>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => { setTemVariacoes(false); }} className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-4 py-3.5 transition-all ${!temVariacoes ? "border-primary bg-primary/10 text-foreground" : "border-border bg-secondary text-muted-foreground hover:border-primary/40"}`}>
                  <DollarSign className={`h-5 w-5 ${!temVariacoes ? "text-primary" : ""}`} />
                  <span className="text-sm font-bold">Preço único</span>
                  <span className="text-[10px] leading-tight text-center">Valor fixo para este item</span>
                </button>
                <button type="button" onClick={() => { setTemVariacoes(true); if (variacoes.length === 0) setVariacoes([{ nome: "", preco: "" }]); }} className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-4 py-3.5 transition-all ${temVariacoes ? "border-primary bg-primary/10 text-foreground" : "border-border bg-secondary text-muted-foreground hover:border-primary/40"}`}>
                  <ListOrdered className={`h-5 w-5 ${temVariacoes ? "text-primary" : ""}`} />
                  <span className="text-sm font-bold">Preço variável</span>
                  <span className="text-[10px] leading-tight text-center">Tamanho, sabor, etc.</span>
                </button>
              </div>
            </div>
            {temVariacoes ? (
              <div className="space-y-3 rounded-xl border border-border bg-card/50 p-4">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Variações</Label>
                {variacoes.map((v, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input value={v.nome} onChange={e => setVariacoes(prev => prev.map((x, i) => i === idx ? { ...x, nome: e.target.value } : x))} placeholder="Ex: Grande" className="border-input bg-secondary text-foreground flex-1" />
                    <Input type="number" step="0.01" min="0" value={v.preco} onChange={e => setVariacoes(prev => prev.map((x, i) => i === idx ? { ...x, preco: e.target.value } : x))} placeholder="R$" className="border-input bg-secondary text-foreground w-24" />
                    <button type="button" onClick={() => setVariacoes(prev => prev.filter((_, i) => i !== idx))} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-secondary shrink-0"><X className="h-4 w-4" /></button>
                  </div>
                ))}
                <button type="button" onClick={() => setVariacoes(prev => [...prev, { nome: "", preco: "" }])} className="flex items-center gap-1.5 text-sm font-bold text-primary hover:text-primary/80 transition-colors">
                  <Plus className="h-4 w-4" /> Adicionar variação
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Preço (R$)</Label>
                <Input type="number" step="0.01" min="0" value={preco} onChange={e => setPreco(e.target.value)} required className="border-input bg-secondary text-foreground" placeholder="29.90" />
              </div>
            )}
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Badge</Label>
              <Select value={badge} onValueChange={setBadge}>
                <SelectTrigger className="border-input bg-secondary text-foreground"><SelectValue placeholder="Nenhum" /></SelectTrigger>
                <SelectContent className="border-border bg-background text-foreground">{BADGES.map(b => <SelectItem key={b.value} value={b.value}>{b.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {badge === "promocao" && (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Preço original</Label>
                <Input type="number" step="0.01" min="0" value={precoOriginal} onChange={e => setPrecoOriginal(e.target.value)} className="border-input bg-secondary text-foreground" placeholder="39.90" />
              </div>
            )}
            <div className="flex items-center justify-between rounded-xl bg-secondary px-4 py-3">
              <span className="text-sm text-foreground font-bold">Marcar como destaque</span>
              <Switch checked={destaque} onCheckedChange={setDestaque} className="data-[state=checked]:bg-primary" />
            </div>
            {isSemanal ? (
              <div className="space-y-2">
                <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Dias da semana</Label>
                <p className="text-[11px] text-muted-foreground">Em quais dias este produto deve aparecer?</p>
                <div className="flex flex-wrap gap-1.5">
                  {DIAS_SEMANA.map(d => {
                    const isActive = diasSemana.includes(d.key);
                    return (
                      <button key={d.key} type="button" onClick={() => setDiasSemana(prev => isActive ? prev.filter(x => x !== d.key) : [...prev, d.key].sort())} className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${isActive ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:bg-secondary/80"}`}>
                        {d.full}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-secondary/50 px-4 py-3">
                <p className="text-xs text-muted-foreground">Este produto aparecerá <span className="font-bold text-foreground">todos os dias</span> no cardápio.</p>
              </div>
            )}
            <Button type="submit" disabled={saveMut.isPending || !categoriaId || (temVariacoes && variacoes.filter(v => v.nome.trim()).length === 0)} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {saveMut.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Cardápio Diário Manager ──
function CardapioDiarioManager({ cardapioId }: { cardapioId: string }) {
  const qc = useQueryClient();
  const hoje = getHojeBrasilia();
  // Dialog states
  const [choiceOpen, setChoiceOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [descricao, setDescricao] = useState("");
  const [preco, setPreco] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [fotoUrl, setFotoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [importSearch, setImportSearch] = useState("");

  const { data: categorias = [] } = useQuery({
    queryKey: ["cd-categorias", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital_categorias").select("*").eq("cardapio_id", cardapioId).order("ordem");
      if (error) throw error;
      return data;
    },
  });

  const { data: itensDoDia = [], isLoading } = useQuery({
    queryKey: ["cd-itens-diarios", cardapioId, hoje],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_itens_diarios")
        .select("*, cardapio_digital_categorias(nome)")
        .eq("cardapio_id", cardapioId)
        .eq("data_referencia", hoje)
        .eq("arquivado", false)
        .order("criado_em");
      if (error) throw error;
      return data;
    },
  });

  const { data: produtosFixos = [] } = useQuery({
    queryKey: ["cd-produtos-fixos-diario", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_produtos")
        .select("*, cardapio_digital_categorias(nome, fixa)")
        .eq("cardapio_id", cardapioId)
        .eq("ativo", true)
        .order("ordem");
      if (error) throw error;
      return (data || []).filter((p: any) => p.cardapio_digital_categorias?.fixa);
    },
  });

  // All active products for import
  const { data: allProducts = [] } = useQuery({
    queryKey: ["cd-all-products-import", cardapioId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cardapio_digital_produtos")
        .select("*, cardapio_digital_categorias(nome)")
        .eq("cardapio_id", cardapioId)
        .eq("ativo", true)
        .order("ordem");
      if (error) throw error;
      return data || [];
    },
  });

  // IDs already added today (to filter out from import)
  const itensDoDiaNomes = useMemo(() => new Set(itensDoDia.map((i: any) => i.nome)), [itensDoDia]);

  const filteredProducts = useMemo(() => {
    let list = allProducts.filter((p: any) => !itensDoDiaNomes.has(p.nome));
    if (importSearch.trim()) {
      const s = importSearch.toLowerCase();
      list = list.filter((p: any) => p.nome.toLowerCase().includes(s) || (p.cardapio_digital_categorias?.nome || "").toLowerCase().includes(s));
    }
    return list;
  }, [allProducts, itensDoDiaNomes, importSearch]);

  const resetForm = () => { setManualOpen(false); setEditId(null); setNome(""); setDescricao(""); setPreco(""); setCategoriaId(""); setFotoUrl(""); };

  const uploadFoto = async (file: File) => {
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      const ext = file.name.split(".").pop();
      const path = `diario/${cardapioId}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("cardapio-digital").upload(path, compressed, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from("cardapio-digital").getPublicUrl(path);
      setFotoUrl(data.publicUrl);
    } catch (e: any) { toast.error(e.message); } finally { setUploading(false); }
  };

  const saveMut = useMutation({
    mutationFn: async () => {
      const payload: any = {
        cardapio_id: cardapioId, categoria_id: categoriaId,
        nome, descricao: descricao || null, preco: Number(preco) || 0,
        foto_url: fotoUrl || null, data_referencia: hoje,
      };
      if (editId) {
        const { error } = await supabase.from("cardapio_digital_itens_diarios").update(payload).eq("id", editId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("cardapio_digital_itens_diarios").insert(payload);
        if (error) throw error;
      }
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-itens-diarios"] }); toast.success(editId ? "Item atualizado" : "Item adicionado ao dia"); resetForm(); },
    onError: (e: Error) => toast.error(e.message),
  });

  const importMut = useMutation({
    mutationFn: async (productIds: string[]) => {
      const toImport = allProducts.filter((p: any) => productIds.includes(p.id));
      const payloads = toImport.map((p: any) => ({
        cardapio_id: cardapioId,
        categoria_id: p.categoria_id,
        nome: p.nome,
        descricao: p.descricao || null,
        preco: Number(p.preco) || 0,
        foto_url: p.foto_url || null,
        data_referencia: hoje,
      }));
      if (payloads.length === 0) return;
      const { error } = await supabase.from("cardapio_digital_itens_diarios").insert(payloads);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["cd-itens-diarios"] });
      toast.success(`${selectedProducts.length} item(ns) importado(s) para hoje`);
      setSelectedProducts([]);
      setImportSearch("");
      setImportOpen(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cardapio_digital_itens_diarios").update({ arquivado: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["cd-itens-diarios"] }); toast.success("Item removido do dia"); },
    onError: (e: Error) => toast.error(e.message),
  });

  const openEdit = (item: any) => {
    setEditId(item.id); setNome(item.nome); setDescricao(item.descricao ?? "");
    setPreco(String(item.preco)); setCategoriaId(item.categoria_id); setFotoUrl(item.foto_url ?? "");
    setManualOpen(true);
  };

  const toggleProduct = (id: string) => {
    setSelectedProducts(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  if (isLoading) return <div className="flex h-20 items-center justify-center"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;

  return (
    <div className="space-y-6 overflow-x-hidden">
      <div className="flex justify-between items-start gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-foreground">Cardápio de Hoje</h2>
          <p className="text-xs text-muted-foreground">{new Date(hoje + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <button onClick={() => setChoiceOpen(true)} disabled={categorias.length === 0} className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50 shrink-0">
          <Plus className="h-4 w-4" /> Item de hoje
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-xl bg-secondary px-4 py-3">
        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
        <p className="text-xs text-muted-foreground">Os itens do dia serão limpos automaticamente à meia-noite</p>
      </div>

      <section className="space-y-3">
        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Itens do dia ({itensDoDia.length})</h3>
        {itensDoDia.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 rounded-2xl border border-dashed border-border bg-card/30">
            <ShoppingBag className="h-10 w-10 text-muted-foreground/50 mb-3" />
            <p className="text-sm text-muted-foreground">Nenhum item do dia cadastrado</p>
          </div>
        ) : (
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {itensDoDia.map((item: any) => (
              <div key={item.id} className="rounded-2xl border border-primary/30 bg-card/80 overflow-hidden">
                {item.foto_url && <img src={item.foto_url} alt={item.nome} className="w-full h-32 object-cover" loading="lazy" />}
                <div className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-foreground truncate">{item.nome}</h3>
                      <p className="text-xs text-muted-foreground">{(item as any).cardapio_digital_categorias?.nome}</p>
                    </div>
                    <span className="text-primary font-bold text-sm whitespace-nowrap shrink-0">R$ {Number(item.preco).toFixed(2).replace(".", ",")}</span>
                  </div>
                  {item.descricao && <p className="text-xs text-muted-foreground line-clamp-2">{item.descricao}</p>}
                  <div className="flex gap-1 pt-1">
                    <button onClick={() => openEdit(item)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg hover:bg-secondary"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => { if (confirm("Remover este item do dia?")) deleteMut.mutate(item.id); }} className="p-1.5 text-muted-foreground hover:text-destructive rounded-lg hover:bg-secondary"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Itens fixos ({produtosFixos.length})</h3>
          <p className="text-[11px] text-muted-foreground">Marque categorias como fixas na aba Categorias</p>
        </div>
        {produtosFixos.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card/30 p-6 text-center">
            <p className="text-sm text-muted-foreground">Nenhum produto fixo.</p>
          </div>
        ) : (
          <div className="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {produtosFixos.map((p: any) => (
              <div key={p.id} className="flex items-center gap-3 rounded-xl border border-border bg-card/50 p-3">
                {p.foto_url && <img src={p.foto_url} alt={p.nome} className="h-10 w-10 rounded-lg object-cover shrink-0" />}
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-foreground truncate">{p.nome}</h4>
                  <p className="text-[10px] text-muted-foreground">{(p as any).cardapio_digital_categorias?.nome} <span className="text-primary font-bold">(fixa)</span></p>
                </div>
                <span className="text-xs text-primary font-bold shrink-0">R$ {Number(p.preco).toFixed(2).replace(".", ",")}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Choice Dialog ── */}
      <Dialog open={choiceOpen} onOpenChange={setChoiceOpen}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-md">
          <DialogHeader><DialogTitle className="text-foreground">Adicionar itens de hoje</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Como deseja adicionar itens ao cardápio de hoje?</p>
          <div className="grid gap-3 pt-2">
            <button
              onClick={() => { setChoiceOpen(false); setSelectedProducts([]); setImportSearch(""); setImportOpen(true); }}
              className="flex items-start gap-4 rounded-xl border-2 border-border bg-secondary p-4 text-left transition-all hover:border-primary"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0"><ShoppingBag className="h-5 w-5" /></div>
              <div className="min-w-0">
                <span className="font-bold text-foreground text-sm">Usar produtos do cardápio</span>
                <p className="text-xs text-muted-foreground mt-0.5">Selecione vários produtos já cadastrados para aparecerem hoje</p>
              </div>
            </button>
            <button
              onClick={() => { setChoiceOpen(false); resetForm(); setManualOpen(true); }}
              className="flex items-start gap-4 rounded-xl border-2 border-border bg-secondary p-4 text-left transition-all hover:border-primary"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary shrink-0"><Plus className="h-5 w-5" /></div>
              <div className="min-w-0">
                <span className="font-bold text-foreground text-sm">Criar item temporário</span>
                <p className="text-xs text-muted-foreground mt-0.5">Cadastre um item novo que ficará disponível apenas hoje</p>
              </div>
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Import Dialog ── */}
      <Dialog open={importOpen} onOpenChange={o => { if (!o) { setImportOpen(false); setSelectedProducts([]); setImportSearch(""); } else setImportOpen(true); }}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">Selecionar produtos do cardápio</DialogTitle></DialogHeader>
          <Input
            placeholder="Buscar produto..."
            value={importSearch}
            onChange={e => setImportSearch(e.target.value)}
            className="border-input bg-secondary text-foreground"
          />
          <div className="space-y-1 max-h-[50vh] overflow-y-auto">
            {filteredProducts.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">Nenhum produto disponível para importar</p>
            ) : (
              filteredProducts.map((p: any) => {
                const selected = selectedProducts.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => toggleProduct(p.id)}
                    className={`flex items-center gap-3 w-full rounded-xl p-3 text-left transition-all ${selected ? "bg-primary/10 border-2 border-primary" : "bg-secondary border-2 border-transparent hover:border-border"}`}
                  >
                    <div className={`flex h-5 w-5 items-center justify-center rounded-md border-2 shrink-0 transition-colors ${selected ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/30"}`}>
                      {selected && <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                    </div>
                    {p.foto_url && <img src={p.foto_url} alt={p.nome} className="h-10 w-10 rounded-lg object-cover shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-bold text-foreground truncate block">{p.nome}</span>
                      <span className="text-[11px] text-muted-foreground">{(p as any).cardapio_digital_categorias?.nome}</span>
                    </div>
                    <span className="text-xs text-primary font-bold shrink-0 whitespace-nowrap">R$ {Number(p.preco).toFixed(2).replace(".", ",")}</span>
                  </button>
                );
              })
            )}
          </div>
          {selectedProducts.length > 0 && (
            <Button
              onClick={() => importMut.mutate(selectedProducts)}
              disabled={importMut.isPending}
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold"
            >
              {importMut.isPending ? "Importando..." : `Adicionar ${selectedProducts.length} item(ns) ao dia`}
            </Button>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Manual / Edit Dialog ── */}
      <Dialog open={manualOpen} onOpenChange={o => { if (!o) resetForm(); else setManualOpen(true); }}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle className="text-foreground">{editId ? "Editar Item do Dia" : "Novo Item Temporário"}</DialogTitle></DialogHeader>
          <form onSubmit={e => { e.preventDefault(); saveMut.mutate(); }} className="space-y-4 pt-2">
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Foto</Label>
              <div className="flex items-center gap-3">
                {fotoUrl ? (
                  <div className="relative shrink-0">
                    <img src={fotoUrl} alt="" className="h-16 w-16 rounded-xl object-cover border border-border" />
                    <button type="button" onClick={() => setFotoUrl("")} className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center"><X className="h-3 w-3" /></button>
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-xl border-2 border-dashed border-border flex items-center justify-center text-muted-foreground shrink-0"><ImageIcon className="h-6 w-6" /></div>
                )}
                <label className="cursor-pointer">
                  <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFoto(e.target.files[0])} />
                  <span className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-foreground hover:bg-secondary/80 transition-colors"><Upload className="h-4 w-4" />{uploading ? "..." : "Upload"}</span>
                </label>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Categoria</Label>
              <Select value={categoriaId} onValueChange={setCategoriaId} required>
                <SelectTrigger className="border-input bg-secondary text-foreground"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent className="border-border bg-background text-foreground">{categorias.map((c: any) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Nome</Label>
              <Input value={nome} onChange={e => setNome(e.target.value)} required className="border-input bg-secondary text-foreground" placeholder="Ex: Prato do dia" />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Descrição</Label>
              <Textarea value={descricao} onChange={e => setDescricao(e.target.value)} className="border-input bg-secondary text-foreground resize-none" placeholder="Detalhes..." rows={2} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Preço (R$)</Label>
              <Input type="number" step="0.01" min="0" value={preco} onChange={e => setPreco(e.target.value)} required className="border-input bg-secondary text-foreground" placeholder="29.90" />
            </div>
            <Button type="submit" disabled={saveMut.isPending || !categoriaId || !nome} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold">
              {saveMut.isPending ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Constants ──
const MODOS_INFO = [
  { key: "fixo" as const, label: "Cardápio Fixo", icon: Pin, desc: "O mesmo cardápio todos os dias.", short: "Mesmo cardápio sempre" },
  { key: "semanal" as const, label: "Cardápio Semanal", icon: CalendarDays, desc: "Cada dia da semana pode ter produtos diferentes.", short: "Produtos por dia da semana" },
  { key: "diario" as const, label: "Cardápio Diário", icon: CalendarClock, desc: "Você escolhe manualmente os itens do dia.", short: "Cadastro manual todo dia" },
];

function ModoWizardDialog({ open, onSelect }: { open: boolean; onSelect: (modo: string) => void }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  return (
    <Dialog open={open}>
      <DialogContent className="sm:max-w-lg [&>button]:hidden" onPointerDownOutside={e => e.preventDefault()} onEscapeKeyDown={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-foreground text-center">Bem-vindo ao Cardápio Digital</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground text-center -mt-1">Como funciona o seu cardápio? Escolha o estilo que melhor se encaixa.</p>
        <div className="space-y-3 mt-2">
          {MODOS_INFO.map(m => (
            <button key={m.key} onClick={() => setSelected(m.key)} className={`w-full text-left rounded-2xl border-2 p-4 transition-all ${selected === m.key ? "border-primary bg-primary/10" : "border-border bg-secondary hover:border-primary/40"}`}>
              <div className="flex items-start gap-3">
                <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${selected === m.key ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>
                  <m.icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-foreground">{m.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{m.desc}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
        <Button disabled={!selected || saving} onClick={async () => { if (!selected) return; setSaving(true); await onSelect(selected); setSaving(false); }} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-bold rounded-xl mt-2">
          {saving ? "Salvando..." : "Confirmar e Continuar"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}

// ══════════════════════════════════════════════════
// ── MAIN PAGE ──
// ══════════════════════════════════════════════════
export default function CardapioDigitalAdmin() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [activeSection, setActiveSection] = useState<string | null>(null);
  const [showModeWizard, setShowModeWizard] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showQRCode, setShowQRCode] = useState(false);
  const wizardShownRef = useRef(false);

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  const { data: cardapio, isLoading: loadingCardapio } = useQuery({
    queryKey: ["cardapio-digital", estabId],
    enabled: !!estabId && !!usuario,
    queryFn: async () => {
      const { data, error } = await supabase.from("cardapio_digital").select("*").eq("estabelecimento_id", estabId!).maybeSingle();
      if (error) throw error;
      if (data) return data;
      const { data: estab } = await supabase.from("estabelecimentos").select("nome").eq("id", estabId!).single();
      const nome = estab?.nome ?? "Meu Estabelecimento";
      const slug = slugify(nome);
      const { data: { user } } = await supabase.auth.getUser();
      const { data: created, error: err2 } = await supabase.from("cardapio_digital").insert({
        estabelecimento_id: estabId, user_id: user?.id ?? null, nome_estabelecimento: nome, slug, whatsapp: "", cor_principal: "#84cc16",
      }).select().single();
      if (err2) throw err2;
      return created;
    },
  });

  useEffect(() => {
    if (cardapio && cardapio.whatsapp === "" && !wizardShownRef.current) {
      setShowModeWizard(true);
      wizardShownRef.current = true;
    }
  }, [cardapio]);

  const handleModeSelect = async (modo: string) => {
    if (!cardapio) return;
    const { error } = await supabase.from("cardapio_digital").update({ modo_cardapio: modo }).eq("id", cardapio.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Modo do cardápio definido!");
    setShowModeWizard(false);
    qc.invalidateQueries({ queryKey: ["cardapio-digital"] });
  };

  if (loading || loadingCardapio) return <div className="flex-1 flex items-center justify-center bg-background"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (!usuario) return <Navigate to="/login" replace />;

  const publicUrl = cardapio?.slug ? `${window.location.origin}/cardapio-digital/${cardapio.slug}` : "";
  const onSaved = () => qc.invalidateQueries({ queryKey: ["cardapio-digital"] });

  const sections = [
    { key: "perfil", label: "Perfil", subtitle: "Nome, logo, banner e endereço", icon: Store },
    { key: "aparencia", label: "Aparência", subtitle: "Cor de destaque e tema", icon: Palette },
    { key: "cardapio", label: "Cardápio", subtitle: "Modo, categorias e produtos", icon: UtensilsCrossed },
    { key: "entrega", label: "Entrega", subtitle: "WhatsApp e formas de pagamento", icon: Truck },
    { key: "horarios", label: "Horários", subtitle: "Dias e horários de funcionamento", icon: Clock },
  ];

  const activeSectionData = sections.find(s => s.key === activeSection);

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8 lg:p-10 font-sans text-foreground overflow-x-hidden">
      <ModoWizardDialog open={showModeWizard} onSelect={handleModeSelect} />
      <QRCodeModal open={showQRCode} onClose={() => setShowQRCode(false)} url={publicUrl} nomeEstabelecimento={cardapio?.nome_estabelecimento ?? "Meu Restaurante"} />

      {/* Preview Dialog */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="border-border bg-background text-foreground sm:rounded-2xl max-w-2xl h-[80vh] p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle className="text-foreground flex items-center justify-between">
              Pré-visualização
              {publicUrl && (
                <div className="flex items-center gap-2">
                  <button onClick={() => { navigator.clipboard.writeText(publicUrl); toast.success("Link copiado!"); }} className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground transition-colors"><Copy className="h-4 w-4" /></button>
                  <a href={publicUrl} target="_blank" rel="noreferrer" className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground transition-colors"><ExternalLink className="h-4 w-4" /></a>
                </div>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 p-4 pt-2">
            {cardapio?.slug ? (
              <iframe src={publicUrl} className="w-full h-full border-0 rounded-xl" title="Pré-visualização" />
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3">
                <ShoppingBag className="h-12 w-12 text-muted-foreground/30" />
                <p className="text-sm font-bold text-muted-foreground">Nenhum cardápio criado ainda</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <div className="mx-auto max-w-3xl">
        {/* Header */}
        <header className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => activeSection ? setActiveSection(null) : navigate("/")}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors shrink-0"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                {activeSection ? activeSectionData?.label : "Cardápio Digital"}
              </h1>
              <p className="text-sm text-muted-foreground mt-0.5">
                {activeSection ? activeSectionData?.subtitle : "Configure seu cardápio online"}
              </p>
            </div>
          </div>
        </header>

        {/* Main view: settings list or detail */}
        {!activeSection ? (
          <>
            {/* Link Card */}
            {publicUrl && (
              <div className="rounded-2xl bg-primary p-5 mb-8">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <span className="text-sm font-bold text-primary-foreground font-mono break-all min-w-0">{publicUrl}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button onClick={() => { navigator.clipboard.writeText(publicUrl); toast.success("Link copiado!"); }} className="h-10 w-10 rounded-xl bg-primary-foreground/10 hover:bg-primary-foreground/20 flex items-center justify-center text-primary-foreground transition-colors">
                      <Copy className="h-4 w-4" />
                    </button>
                    <button onClick={() => setShowQRCode(true)} className="h-10 w-10 rounded-xl bg-primary-foreground/10 hover:bg-primary-foreground/20 flex items-center justify-center text-primary-foreground transition-colors">
                      <QrCode className="h-4 w-4" />
                    </button>
                    <a href={publicUrl} target="_blank" rel="noreferrer" className="h-10 w-10 rounded-xl bg-primary-foreground/10 hover:bg-primary-foreground/20 flex items-center justify-center text-primary-foreground transition-colors">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            )}

            {/* Settings list */}
            <div className="rounded-2xl border border-border bg-card overflow-hidden">
              {sections.map((s, idx) => (
                <button
                  key={s.key}
                  onClick={() => setActiveSection(s.key)}
                  className={`w-full flex items-center gap-4 px-5 py-5 text-left hover:bg-secondary/50 transition-colors ${idx < sections.length - 1 ? "border-b border-border" : ""}`}
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-primary shrink-0">
                    <s.icon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-foreground">{s.label}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{s.subtitle}</p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="min-h-[400px]">
            {activeSection === "perfil" && cardapio && <PerfilTab cardapio={cardapio} onSaved={onSaved} />}
            {activeSection === "aparencia" && cardapio && <AparenciaTab cardapio={cardapio} onSaved={onSaved} />}
            {activeSection === "cardapio" && cardapio && <CardapioTab cardapio={cardapio} onSaved={onSaved} />}
            {activeSection === "entrega" && cardapio && <EntregaTab cardapio={cardapio} onSaved={onSaved} />}
            {activeSection === "horarios" && cardapio && <HorariosTab cardapio={cardapio} onSaved={onSaved} />}
          </div>
        )}
      </div>
    </div>
  );
}
