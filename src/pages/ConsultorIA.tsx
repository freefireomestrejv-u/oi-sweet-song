import { useState, useEffect, useRef, useCallback } from "react";
import { ArrowLeft, Send, Loader2, Camera, X, Bot, User, Volume2, VolumeX, Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import ReactMarkdown from "react-markdown";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { getDataBrasilia } from "@/utils/dataBrasilia";

const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/consultor-ia`;

type MsgContent = string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
type Msg = { role: "user" | "assistant"; content: MsgContent; timestamp?: Date };

function getMessageText(content: MsgContent): string {
  if (typeof content === "string") return content;
  return content.filter(c => c.type === "text").map(c => (c as any).text).join("");
}

function getMessageImage(content: MsgContent): string | null {
  if (typeof content === "string") return null;
  const img = content.find(c => c.type === "image_url");
  return img ? (img as any).image_url.url : null;
}

// ── TTS helpers ────────────────────────────────────────────────────────────
const hasTTS = typeof window !== "undefined" && "speechSynthesis" in window;

function speakText(text: string, onStart?: () => void, onEnd?: () => void) {
  if (!hasTTS) return;
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "pt-BR";
  utterance.rate = 1.3;
  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

function stopSpeaking() {
  if (hasTTS) window.speechSynthesis.cancel();
}

// ── Hook: business context ─────────────────────────────────────────────────
function useBusinessContext(estabelecimentoId: string | undefined) {
  const [contexto, setContexto] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!estabelecimentoId) return;
    const fetch = async () => {
      setLoading(true);
      try {
        const now = getDataBrasilia();
        const mesAtualInicio = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
        const mesAnteriorInicio = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString();
        const mesAnteriorFim = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString();

        const [
          { data: comandasMesAtual },
          { data: comandasMesAnterior },
          { data: gastosFixos },
          { data: gastosVariaveis },
          { data: estoqueCritico },
          { data: pagamentosMes },
        ] = await Promise.all([
          supabase.from("comandas").select("valor_total, forma_pagamento").eq("estabelecimento_id", estabelecimentoId).eq("status", "fechada").gte("closed_at", mesAtualInicio).is("parent_comanda_id", null),
          supabase.from("comandas").select("valor_total").eq("estabelecimento_id", estabelecimentoId).eq("status", "fechada").gte("closed_at", mesAnteriorInicio).lte("closed_at", mesAnteriorFim).is("parent_comanda_id", null),
          supabase.from("gastos_fixos").select("valor").eq("estabelecimento_id", estabelecimentoId).eq("ativo", true),
          supabase.from("gastos_variaveis").select("valor").eq("estabelecimento_id", estabelecimentoId).gte("created_at", mesAtualInicio),
          supabase.from("insumos").select("nome, estoque_atual, estoque_minimo, unidade_medida").eq("estabelecimento_id", estabelecimentoId).eq("controla_estoque", true),
          supabase.from("pagamentos").select("metodo, valor").eq("estabelecimento_id", estabelecimentoId).gte("criado_em", mesAtualInicio),
        ]);

        const fatAtual = (comandasMesAtual || []).reduce((s, c) => s + Number(c.valor_total), 0);
        const fatAnterior = (comandasMesAnterior || []).reduce((s, c) => s + Number(c.valor_total), 0);
        const totalFixos = (gastosFixos || []).reduce((s, g) => s + Number(g.valor), 0);
        const totalVariaveis = (gastosVariaveis || []).reduce((s, g) => s + Number(g.valor), 0);
        const ticketMedio = comandasMesAtual?.length ? fatAtual / comandasMesAtual.length : 0;

        const formas: Record<string, number> = {};
        (comandasMesAtual || []).forEach(c => { const fp = c.forma_pagamento || "não informado"; formas[fp] = (formas[fp] || 0) + 1; });
        const formaMaisUsada = Object.entries(formas).sort((a, b) => b[1] - a[1])[0]?.[0] || "N/A";

        const { data: itens } = await supabase
          .from("comanda_itens")
          .select("nome_produto, quantidade, preco_unitario, comanda_id")
          .in("comanda_id", (comandasMesAtual || []).map(() => "").length > 0
            ? (await supabase.from("comandas").select("id").eq("estabelecimento_id", estabelecimentoId).eq("status", "fechada").gte("closed_at", mesAtualInicio).is("parent_comanda_id", null)).data?.map(c => c.id) || []
            : []);

        const prodMap: Record<string, { quantidade: number; nome: string }> = {};
        (itens || []).forEach(i => {
          if (!prodMap[i.nome_produto]) prodMap[i.nome_produto] = { quantidade: 0, nome: i.nome_produto };
          prodMap[i.nome_produto].quantidade += i.quantidade;
        });
        const topProdutos = Object.values(prodMap).sort((a, b) => b.quantidade - a.quantidade).slice(0, 10);
        const criticos = (estoqueCritico || []).filter(e => Number(e.estoque_atual) < Number(e.estoque_minimo));

        const formasPagamento: Record<string, number> = {};
        (pagamentosMes || []).forEach((p: any) => { const m = p.metodo || "outros"; formasPagamento[m] = (formasPagamento[m] || 0) + Number(p.valor); });

        setContexto({
          faturamento_mes_atual: fatAtual, faturamento_mes_anterior: fatAnterior,
          ticket_medio: ticketMedio, forma_pagamento_mais_usada: formaMaisUsada,
          lucro_liquido: fatAtual - totalFixos - totalVariaveis,
          gastos_fixos: totalFixos, gastos_variaveis: totalVariaveis,
          top_produtos: topProdutos, estoque_critico: criticos,
          faturamento_por_forma: formasPagamento,
        });
      } catch (err) { console.error("Erro ao carregar contexto:", err); }
      finally { setLoading(false); }
    };
    fetch();
  }, [estabelecimentoId]);

  return { contexto, loading };
}


// ── Main Component ─────────────────────────────────────────────────────────
export default function ConsultorIA() {
  const { usuario } = useAuth();
  const navigate = useNavigate();
  const estabelecimentoId = usuario?.estabelecimento_id;
  const { contexto, loading: contextoLoading } = useBusinessContext(estabelecimentoId);

  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isMuted, setIsMuted] = useState(() => {
    try { return localStorage.getItem("consultor-ia-muted") === "true"; } catch { return false; }
  });
  const scrollRef = useRef<HTMLDivElement>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const lastSpokenMsgIndex = useRef(-1);

  // ── Voice recording state ──
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4" });
      audioChunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mediaRecorder.start();
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => setRecordingSeconds(s => s + 1), 1000);
    } catch (err: any) {
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        toast.error("Permita o acesso ao microfone nas configurações do navegador.");
      } else {
        toast.error("Não foi possível acessar o microfone.");
      }
    }
  }, []);

  const stopRecording = useCallback(async () => {
    if (!mediaRecorderRef.current) return;
    const recorder = mediaRecorderRef.current;
    const elapsedSeconds = recordingSeconds;

    return new Promise<void>((resolve) => {
      recorder.onstop = async () => {
        if (recordingTimerRef.current) { clearInterval(recordingTimerRef.current); recordingTimerRef.current = null; }
        setIsRecording(false);
        setRecordingSeconds(0);

        recorder.stream.getTracks().forEach(t => t.stop());

        // Ignore audio shorter than 1 second
        if (elapsedSeconds < 1) { resolve(); return; }

        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType });
        if (audioBlob.size < 500) { resolve(); return; }

        setIsTranscribing(true);
        try {
          const formData = new FormData();
          const ext = recorder.mimeType.includes("webm") ? "webm" : "mp4";
          formData.append("file", audioBlob, `audio.${ext}`);

          const resp = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/transcrever-audio`, {
            method: "POST",
            headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` },
            body: formData,
          });

          if (!resp.ok) throw new Error("Erro na transcrição");
          const { text } = await resp.json();
          if (text?.trim()) {
            setInput(prev => prev ? `${prev} ${text.trim()}` : text.trim());
          } else {
            toast.error("Não foi possível transcrever. Tente novamente.");
          }
        } catch {
          toast.error("Não foi possível transcrever. Tente novamente.");
        } finally {
          setIsTranscribing(false);
        }
        resolve();
      };
      recorder.stop();
    });
  }, [recordingSeconds]);

  // Cleanup recording on unmount
  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  // Persist mute state
  useEffect(() => {
    try { localStorage.setItem("consultor-ia-muted", String(isMuted)); } catch {}
  }, [isMuted]);

  // Load chat history
  useEffect(() => {
    if (!estabelecimentoId || !usuario) return;
    const loadHistory = async () => {
      const { data } = await supabase
        .from("consultor_mensagens" as any)
        .select("role, conteudo, criado_em")
        .eq("estabelecimento_id", estabelecimentoId)
        .eq("usuario_id", usuario.id)
        .order("criado_em", { ascending: true })
        .limit(50);
      if (data) {
        setMessages((data as any[]).map(m => ({ role: m.role, content: m.conteudo, timestamp: new Date(m.criado_em) })));
      }
    };
    loadHistory();
  }, [estabelecimentoId, usuario]);

  // Auto-scroll
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // Auto-speak new assistant messages
  useEffect(() => {
    if (isMuted || !hasTTS || isLoading) return;
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== "assistant") return;
    const idx = messages.length - 1;
    if (idx <= lastSpokenMsgIndex.current) return;
    lastSpokenMsgIndex.current = idx;

    const text = getMessageText(lastMsg.content);
    if (!text.trim()) return;

    speakText(text, () => setIsSpeaking(true), () => setIsSpeaking(false));
  }, [messages, isLoading, isMuted]);

  // Cleanup TTS on unmount
  useEffect(() => () => stopSpeaking(), []);


  const handleImageSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) { toast.error("Imagem muito grande. Máximo: 4MB."); return; }
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  }, []);

  const removeImage = useCallback(() => setImagePreview(null), []);

  const handleStopSpeaking = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  const send = useCallback(async () => {
    const text = input.trim();
    const hasImage = !!imagePreview;
    if ((!text && !hasImage) || isLoading || !usuario || !estabelecimentoId) return;

    // Stop any ongoing speech when user sends new message
    stopSpeaking();
    setIsSpeaking(false);

    let userContent: MsgContent;
    if (hasImage) {
      const parts: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }> = [];
      parts.push({ type: "text", text: text || "Analise esta imagem." });
      parts.push({ type: "image_url", image_url: { url: imagePreview! } });
      userContent = parts;
    } else {
      userContent = text;
    }

    const userMsg: Msg = { role: "user", content: userContent, timestamp: getDataBrasilia() };
    setInput("");
    setImagePreview(null);
    setMessages(prev => [...prev, userMsg]);
    setIsLoading(true);

    const textForDb = typeof userContent === "string" ? userContent : getMessageText(userContent);
    await supabase.from("consultor_mensagens" as any).insert({
      estabelecimento_id: estabelecimentoId, usuario_id: usuario.id,
      role: "user", conteudo: hasImage ? `[Imagem] ${textForDb}` : textForDb,
    } as any);

    let assistantSoFar = "";
    const upsertAssistant = (chunk: string) => {
      assistantSoFar += chunk;
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant") {
          return prev.map((m, i) => (i === prev.length - 1 ? { ...m, content: assistantSoFar } : m));
        }
        return [...prev, { role: "assistant", content: assistantSoFar, timestamp: getDataBrasilia() }];
      });
    };

    try {
      const apiMessages = [...messages, userMsg].slice(-10).map(m => ({ role: m.role, content: m.content }));
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` },
        body: JSON.stringify({ mode: "chat", contexto, messages: apiMessages, hasImage, estabelecimento_id: estabelecimentoId, usuario_id: usuario?.id }),
      });

      if (!resp.ok || !resp.body) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData.error || "Consultor temporariamente indisponível.");
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let streamDone = false;

      while (!streamDone) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });
        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") { streamDone = true; break; }
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content as string | undefined;
            if (content) upsertAssistant(content);
          } catch { textBuffer = line + "\n" + textBuffer; break; }
        }
      }

      if (textBuffer.trim()) {
        for (let raw of textBuffer.split("\n")) {
          if (!raw) continue;
          if (raw.endsWith("\r")) raw = raw.slice(0, -1);
          if (raw.startsWith(":") || raw.trim() === "") continue;
          if (!raw.startsWith("data: ")) continue;
          const jsonStr = raw.slice(6).trim();
          if (jsonStr === "[DONE]") continue;
          try { const parsed = JSON.parse(jsonStr); const content = parsed.choices?.[0]?.delta?.content as string | undefined; if (content) upsertAssistant(content); } catch { /* ignore */ }
        }
      }

      if (assistantSoFar) {
        await supabase.from("consultor_mensagens" as any).insert({
          estabelecimento_id: estabelecimentoId, usuario_id: usuario.id,
          role: "assistant", conteudo: assistantSoFar,
        } as any);
      }
    } catch (e: any) {
      toast.error(e.message || "Consultor temporariamente indisponível.");
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.role === "assistant" && !last.content) return prev.slice(0, -1);
        return prev;
      });
    } finally { setIsLoading(false); }
  }, [input, imagePreview, isLoading, messages, contexto, usuario, estabelecimentoId]);

  return (
    <div className="h-[100dvh] bg-background relative">
      
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-card/95 backdrop-blur-md px-4 py-3">
        <div className="flex items-center gap-3 max-w-4xl mx-auto">
          <button onClick={() => navigate(-1)} className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center hover:bg-accent transition-colors">
            <ArrowLeft className="h-4 w-4 text-muted-foreground" />
          </button>
          <div className="h-10 w-10 rounded-xl bg-orange-400/10 flex items-center justify-center">
            <Bot className="h-5 w-5 text-orange-400" />
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-sm font-bold text-foreground leading-tight">Consultor IA</h1>
            <p className="text-[11px] text-muted-foreground">Seu assistente financeiro inteligente</p>
          </div>
          <div className="flex items-center gap-2">
            {contextoLoading && <Loader2 className="h-4 w-4 text-muted-foreground animate-spin" />}
            {hasTTS && (
              <button
                onClick={() => { setIsMuted(m => !m); if (!isMuted) handleStopSpeaking(); }}
                className="h-9 w-9 rounded-xl bg-muted flex items-center justify-center hover:bg-accent transition-colors"
                title={isMuted ? "Ativar voz" : "Silenciar voz"}
              >
                {isMuted
                  ? <VolumeX className="h-4 w-4 text-muted-foreground" />
                  : <Volume2 className="h-4 w-4 text-orange-400" />
                }
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="h-full overflow-y-auto bg-background pt-[68px] pb-[76px]" style={{ paddingBottom: 'calc(76px + env(safe-area-inset-bottom))' }} data-tour="chat-messages">
        <div className="max-w-4xl mx-auto px-4 py-4 space-y-4">
          {messages.length === 0 && !isLoading && (
            <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground gap-4">
              <div className="h-16 w-16 rounded-2xl bg-muted flex items-center justify-center">
                <Bot className="h-8 w-8 text-orange-400/40" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground mb-1">Como posso te ajudar?</p>
                <p className="text-xs max-w-xs text-muted-foreground">Pergunte sobre faturamento, produtos mais vendidos, estoque ou peça sugestões para melhorar o negócio.</p>
              </div>
            </div>
          )}

          {messages.map((msg, i) => {
            const text = getMessageText(msg.content);
            const image = getMessageImage(msg.content);
            const isUser = msg.role === "user";
            const isLastAssistant = !isUser && i === messages.length - 1;

            return (
              <div key={i} className={`flex gap-2.5 ${isUser ? "justify-end" : "justify-start"}`}>
                {!isUser && (
                  <button
                    onClick={isSpeaking && isLastAssistant ? handleStopSpeaking : undefined}
                    className={`shrink-0 h-7 w-7 rounded-lg bg-orange-400/10 flex items-center justify-center mt-1 transition-all ${
                      isSpeaking && isLastAssistant ? "cursor-pointer ring-2 ring-orange-400/40 animate-pulse" : ""
                    }`}
                    title={isSpeaking && isLastAssistant ? "Parar leitura" : undefined}
                  >
                    {isSpeaking && isLastAssistant ? (
                      <Volume2 className="h-3.5 w-3.5 text-orange-400 animate-pulse" />
                    ) : (
                      <Bot className="h-3.5 w-3.5 text-orange-400" />
                    )}
                  </button>
                )}
                <div className="flex flex-col max-w-[80%]">
                  <div className={`rounded-2xl px-4 py-3 text-sm ${
                    isUser
                      ? "bg-orange-500 text-white rounded-br-md"
                      : "bg-card text-card-foreground border border-border rounded-bl-md"
                  }`}>
                    {image && (
                      <img src={image} alt="Imagem enviada" className="rounded-lg mb-2 max-h-48 object-cover" />
                    )}
                    {!isUser ? (
                      <div className="prose prose-sm max-w-none [&>p]:my-1 [&>ul]:my-1 [&>ol]:my-1 text-card-foreground">
                        <ReactMarkdown>{text}</ReactMarkdown>
                      </div>
                    ) : (
                      text && <p>{text}</p>
                    )}
                  </div>
                  {msg.timestamp && (
                    <span className={`text-[10px] text-muted-foreground mt-1 ${isUser ? "text-right" : "text-left"}`}>
                      {format(msg.timestamp, "HH:mm")}
                    </span>
                  )}
                </div>
                {isUser && (
                  <div className="shrink-0 h-7 w-7 rounded-lg bg-muted flex items-center justify-center mt-1">
                    <User className="h-3.5 w-3.5 text-muted-foreground" />
                  </div>
                )}
              </div>
            );
          })}

          {isLoading && messages[messages.length - 1]?.role === "user" && (
            <div className="flex gap-2.5 justify-start">
              <div className="shrink-0 h-7 w-7 rounded-lg bg-orange-400/10 flex items-center justify-center mt-1">
                <Bot className="h-3.5 w-3.5 text-orange-400" />
              </div>
              <div className="bg-card border border-border rounded-2xl rounded-bl-md px-4 py-3 flex items-center gap-2 text-sm text-muted-foreground">
                <span className="flex gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                </span>
                <span className="ml-1">Pensando...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleImageSelect} />

      {/* Input area */}
      <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-card/95 backdrop-blur-md" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        {imagePreview && (
          <div className="max-w-4xl mx-auto px-4 pt-3">
            <div className="relative inline-block">
              <img src={imagePreview} alt="Preview" className="h-16 w-16 rounded-lg object-cover border border-border" />
              <button onClick={removeImage} className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-red-500 text-white flex items-center justify-center">
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
        <form onSubmit={e => { e.preventDefault(); send(); }} className="flex items-center gap-2 max-w-4xl mx-auto px-4 py-3" data-tour="chat-input">
          <Button type="button" size="icon" variant="ghost" onClick={() => fileInputRef.current?.click()} disabled={isLoading || isRecording} className="shrink-0 text-muted-foreground hover:text-foreground hover:bg-accent">
            <Camera className="h-4 w-4" />
          </Button>

          {/* Mic button */}
          {isRecording ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={() => stopRecording()}
              className="shrink-0 relative"
            >
              <Square className="h-4 w-4 text-red-400 animate-pulse" />
              <span className="absolute -top-1 -right-1 text-[9px] font-bold text-red-400 bg-card rounded-full px-1">
                {recordingSeconds}s
              </span>
            </Button>
          ) : (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              onClick={startRecording}
              disabled={isLoading || isTranscribing}
              className="shrink-0 text-muted-foreground hover:text-foreground hover:bg-accent"
            >
              {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin text-orange-400" /> : <Mic className="h-4 w-4" />}
            </Button>
          )}

            <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder={isRecording ? "Gravando..." : isTranscribing ? "Transcrevendo..." : "Pergunte ao consultor..."}
            disabled={isLoading || isRecording}
            className="flex-1"
          />
          <Button type="submit" size="icon" disabled={isLoading || isRecording || (!input.trim() && !imagePreview)} className="shrink-0 bg-orange-500 text-white hover:bg-orange-400 disabled:opacity-30">
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
