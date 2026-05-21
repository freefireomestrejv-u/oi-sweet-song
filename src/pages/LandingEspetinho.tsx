import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { ScrollReveal } from "@/components/ScrollReveal";
import { WordReveal } from "@/components/WordReveal";
import {
  Check, ArrowRight, Menu, X, ChevronDown,
  ClipboardList, DollarSign, BarChart3, LayoutDashboard,
  Receipt, Calculator, Smartphone, ShieldCheck, Clock,
  Flame, AlertTriangle, TrendingUp, Users, Star
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

// ── Design primitives (dark landing) ──

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative rounded-3xl border border-white/5 bg-[#0a0a0a]/50 backdrop-blur-md overflow-hidden ${className}`}>
    {children}
  </div>
);

const Btn = ({ children, variant = "primary", className = "", ...props }: any) => {
  const base = "relative inline-flex items-center justify-center font-black transition-all duration-300 rounded-full overflow-hidden tracking-tight whitespace-nowrap";
  const variants: Record<string, string> = {
    primary: "h-14 px-10 text-base bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-400 hover:to-amber-400 shadow-[0_0_40px_rgba(249,115,22,0.3)] hover:-translate-y-1",
    outline: "h-12 px-8 text-sm border border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-md hover:border-white/20",
  };
  return (
    <button className={`${base} ${variants[variant]} ${className}`} {...props}>
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_3s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent blur-[2px] will-change-transform" style={{ animationDelay: '0.5s' }} />
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

// ── Navbar ──

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const h = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", h);
    return () => window.removeEventListener("scroll", h);
  }, []);

  const links = [
    { label: "Dores", href: "#dores" },
    { label: "Funcionalidades", href: "#funcionalidades" },
    { label: "Preço", href: "#preco" },
    { label: "Dúvidas", href: "#faq" },
  ];

  return (
    <nav className="fixed top-6 inset-x-0 z-50 px-4 flex justify-center">
      <div className={`flex w-full max-w-5xl items-center justify-between px-6 py-3 rounded-full border transition-all duration-500 ${scrolled ? "bg-black/60 backdrop-blur-2xl border-white/10 shadow-2xl" : "bg-white/[0.03] backdrop-blur-md border-white/5"}`}>
        <a href="/landing" className="flex items-center">
          <img src="/logo-vaibly.png" alt="Vaibly" className="w-8 h-8 object-contain" width={32} height={32} />
        </a>
        <div className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <a key={l.label} href={l.href} className="text-[10px] font-black text-zinc-400 hover:text-white transition-colors uppercase tracking-[0.2em]">{l.label}</a>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-3">
          <button onClick={() => navigate("/login")} className="text-xs font-bold text-zinc-400 hover:text-white transition-colors">Entrar</button>
          <Btn variant="primary" className="!h-10 !px-6 !text-xs" onClick={() => { const el = document.getElementById("preco"); el?.scrollIntoView({ behavior: "smooth" }); }}>
            Começar agora
          </Btn>
        </div>
        <button className="md:hidden text-zinc-400" onClick={() => setOpen(!open)}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="md:hidden absolute top-20 inset-x-4 bg-black/90 backdrop-blur-2xl border border-white/10 rounded-3xl p-6 flex flex-col gap-4 animate-in slide-in-from-top-2">
          {links.map(l => (
            <a key={l.label} href={l.href} onClick={() => setOpen(false)} className="text-sm font-bold text-zinc-300 hover:text-white">{l.label}</a>
          ))}
          <Btn variant="primary" className="!h-11 !text-sm w-full" onClick={() => { setOpen(false); const el = document.getElementById("preco"); el?.scrollIntoView({ behavior: "smooth" }); }}>
            Começar agora
          </Btn>
        </div>
      )}
    </nav>
  );
}

// ── Pain points ──

const dores = [
  {
    icon: AlertTriangle,
    titulo: "Você anota os pedidos no papel?",
    desc: "Pedido errado, espetinho que não chega, cliente reclamando. Papel se perde, rasura confunde. No fim do dia, você não sabe nem quantos espetinhos vendeu.",
  },
  {
    icon: DollarSign,
    titulo: "Não sabe quanto tá sobrando no fim do mês?",
    desc: "Vende bastante, mas o dinheiro some. Paga fornecedor, paga carvão, paga funcionário... e não sobra nada. Sem controle, você trabalha no escuro.",
  },
  {
    icon: Calculator,
    titulo: "Não sabe o preço certo dos seus espetinhos?",
    desc: "Cobra R$ 8 no espetinho, mas nunca calculou quanto gasta de carne, palito, tempero, carvão e gás. Pode estar perdendo dinheiro a cada espetinho vendido.",
  },
  {
    icon: Receipt,
    titulo: "Perde o controle do caixa todo dia?",
    desc: "Dinheiro entra, dinheiro sai, pix, cartão, fiado... No fim do turno, nunca bate. Você não sabe se faltou troco ou se alguém errou.",
  },
];

// ── Features ──

const funcionalidades = [
  {
    icon: ClipboardList,
    titulo: "Comandas digitais",
    subtitulo: "Chega de papel e confusão",
    desc: "Cada pedido vai direto pro sistema. O garçom seleciona o espetinho, a quantidade, e pronto. Sem rasura, sem perda, sem erro. Você vê tudo em tempo real.",
    beneficio: "Nunca mais erre um pedido",
  },
  {
    icon: DollarSign,
    titulo: "Caixa automático",
    subtitulo: "Abre, registra e fecha sem dor de cabeça",
    desc: "Quando abre o caixa, coloca o troco inicial. Durante o dia, cada venda entra automaticamente — pix, dinheiro ou cartão. No fim, fecha o caixa e vê exatamente quanto entrou.",
    beneficio: "Saiba exatamente quanto entrou e saiu",
  },
  {
    icon: BarChart3,
    titulo: "DRE simplificado",
    subtitulo: "Veja se está tendo lucro de verdade",
    desc: "O DRE mostra: quanto você vendeu, quanto gastou e quanto sobrou. Tudo automático. Sem precisar de contador ou planilha. Se está no vermelho, você descobre antes de quebrar.",
    beneficio: "Descubra se seu espetinho dá lucro",
  },
  {
    icon: LayoutDashboard,
    titulo: "Painel de controle",
    subtitulo: "Tudo num só lugar, fácil de entender",
    desc: "Quando abre o app, já vê: vendas de hoje, ticket médio, produtos mais vendidos, comparação com ontem. Não precisa ser expert — é visual, simples e direto.",
    beneficio: "Veja tudo sem precisar procurar",
  },
  {
    icon: Receipt,
    titulo: "Gestão de gastos e impostos",
    subtitulo: "Saiba onde seu dinheiro está indo",
    desc: "Cadastre seus gastos fixos (aluguel, funcionário) e variáveis (carvão, carne, descartável). O sistema calcula seus impostos automaticamente. Você vê exatamente pra onde o dinheiro vai.",
    beneficio: "Pare de trabalhar sem saber quanto gasta",
  },
  {
    icon: Smartphone,
    titulo: "Cardápio digital",
    subtitulo: "Seu cliente vê o cardápio pelo celular",
    desc: "Crie um cardápio online bonito com fotos, preços e descrições. Compartilhe o link no Instagram, WhatsApp ou imprima o QR Code. Seu cliente vê tudo antes mesmo de chegar.",
    beneficio: "Seu espetinho na mão do cliente",
  },
];

// ── FAQ ──

const faqItems = [
  {
    q: "Preciso saber mexer em computador?",
    a: "Não. O Vaibly foi feito pra ser simples. Se você sabe usar WhatsApp, consegue usar o Vaibly. É tudo no celular ou computador, com botões grandes e linguagem fácil.",
  },
  {
    q: "Funciona no meu celular?",
    a: "Sim! Funciona em qualquer celular, tablet ou computador com internet. Não precisa baixar nada — é só abrir no navegador (Chrome, Safari, etc).",
  },
  {
    q: "E se eu não gostar, posso cancelar?",
    a: "Pode cancelar quando quiser, sem multa e sem burocracia. Você não fica preso a nada.",
  },
  {
    q: "Preciso de impressora ou maquininha?",
    a: "Não. O sistema funciona 100% digital. Se você quiser usar impressora no futuro, dá, mas não é obrigatório.",
  },
  {
    q: "Serve só pra espetinho ou pra outros negócios também?",
    a: "O Vaibly foi feito pro setor alimentício inteiro: espetinho, hamburgueria, pizzaria, restaurante, lanchonete, food truck, etc. Tudo funciona igual.",
  },
  {
    q: "Consigo ver os relatórios do mês passado?",
    a: "Sim! Todo histórico fica salvo. Você consegue comparar meses, ver evolução das vendas e entender se o negócio está crescendo ou não.",
  },
  {
    q: "Quantas pessoas podem usar ao mesmo tempo?",
    a: "Você, seus garçons, caixa — todo mundo pode acessar ao mesmo tempo, cada um no seu celular, sem travar.",
  },
];

// ── Social proof ──

const depoimentos = [
  { nome: "Carlos", tipo: "Espetinho do Carlão", texto: "Eu anotava tudo em papel e perdia dinheiro todo dia. Com o Vaibly, sei exatamente o que vendi e quanto sobrou." },
  { nome: "Jéssica", tipo: "Espetaria da Jéh", texto: "Meu marido achava que a gente tava lucrando. Quando botei no sistema, vi que a gente tava no prejuízo. Mudamos tudo." },
  { nome: "Roberto", tipo: "Espetinho do Beto", texto: "O cardápio digital é demais. Boto o link no Instagram e o pessoal já sabe o preço antes de vir. Minhas vendas aumentaram." },
];

// ── Page ──

export default function LandingEspetinho() {
  const navigate = useNavigate();
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [loadingPlan, setLoadingPlan] = useState(false);
  const planoId = "a127e523-402a-4617-a416-10d7b7c1db68";

  const ctaClick = () => setShowEmailModal(true);

  const handleConfirmCheckout = async () => {
    if (!emailInput.includes("@")) return;
    setLoadingPlan(true);
    setShowEmailModal(false);
    try {
      const response = await fetch(`https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/mercadopago-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plano_id: planoId, periodo: "mensal", email: emailInput.trim() }),
      });
      const data = await response.json();
      if (!response.ok) { toast.error(data.error || "Erro ao criar checkout"); return; }
      if (data.checkout_url) { window.location.href = data.checkout_url; } else { toast.error("Erro ao gerar link de pagamento"); }
    } catch (err) { console.error("Checkout error:", err); toast.error("Erro de conexão. Tente novamente."); } finally { setLoadingPlan(false); }
  };

  return (
    <div className="min-h-screen bg-[#030303] text-white selection:bg-orange-500/30 overflow-x-hidden">
      <Navbar />

      {/* ── Hero ── */}
      <section className="relative pt-40 pb-24 px-4">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(249,115,22,0.08),transparent_60%)]" />
        {/* Diagonal orange glow from top-left */}
        <div className="absolute top-0 left-0 w-[70%] h-[70%] bg-[radial-gradient(ellipse_at_top_left,rgba(249,115,22,0.12),rgba(251,146,60,0.06)_40%,transparent_70%)] pointer-events-none" />
        <div className="absolute top-10 left-10 w-[50%] h-[50%] bg-[conic-gradient(from_200deg_at_20%_30%,rgba(249,115,22,0.08),transparent_40%)] blur-2xl pointer-events-none" />
        <div className="relative max-w-4xl mx-auto text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-4">
            <span className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 text-xs font-bold uppercase tracking-widest">
              <Flame className="h-3.5 w-3.5" /> Feito pro dono de espetinho
            </span>
          </motion.div>

          <WordReveal
            text="Pare de perder dinheiro no seu espetinho"
            as="h1"
            className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tighter leading-[0.95]"
          />

          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.4 }} className="mt-8 text-lg sm:text-xl text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            Controle suas comandas, caixa, gastos e lucro — tudo pelo celular. <span className="text-white font-semibold">Simples assim.</span> Sem planilha, sem caderninho, sem dor de cabeça.
          </motion.p>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.6 }} className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Btn variant="primary" onClick={ctaClick} disabled={loadingPlan}>
              {loadingPlan ? "Redirecionando..." : "Quero organizar meu espetinho"} <ArrowRight className="h-4 w-4" />
            </Btn>
            <p className="text-xs text-zinc-500">Apenas R$ 47/mês · Cancele quando quiser</p>
          </motion.div>

          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1, duration: 1 }} className="mt-16 flex items-center justify-center gap-6 flex-wrap">
            {[
              { icon: ShieldCheck, text: "Sem contrato" },
              { icon: Clock, text: "Pronto em 5 min" },
              { icon: Smartphone, text: "Funciona no celular" },
            ].map(b => (
              <span key={b.text} className="flex items-center gap-2 text-xs text-zinc-500">
                <b.icon className="h-4 w-4 text-orange-500/70" /> {b.text}
              </span>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ── Dores ── */}
      <section id="dores" className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Você se identifica?</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-center tracking-tighter">
              Os problemas que todo dono<br className="hidden sm:block" /> de espetinho tem
            </h2>
          </ScrollReveal>

          <div className="mt-16 grid md:grid-cols-2 gap-6">
            {dores.map((d, i) => (
              <ScrollReveal key={i}>
                <GlassCard className="p-8 h-full hover:border-orange-500/20 transition-all duration-500">
                  <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center mb-5">
                    <d.icon className="h-6 w-6 text-orange-400" />
                  </div>
                  <h3 className="text-xl font-black tracking-tight mb-3">{d.titulo}</h3>
                  <p className="text-zinc-400 leading-relaxed">{d.desc}</p>
                </GlassCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Transição ── */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <ScrollReveal>
            <h2 className="text-3xl sm:text-4xl font-black tracking-tighter">
              E se você pudesse resolver <span className="text-orange-400">tudo isso</span> com um sistema simples?
            </h2>
            <p className="mt-6 text-zinc-400 text-lg leading-relaxed">
              O Vaibly foi feito pra você que trabalha com espetinho e precisa de controle — sem complicação. Veja o que ele faz por você:
            </p>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Funcionalidades ── */}
      <section id="funcionalidades" className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Tudo que você precisa</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-center tracking-tighter">
              Funcionalidades feitas<br className="hidden sm:block" /> pro seu dia a dia
            </h2>
          </ScrollReveal>

          <div className="mt-16 space-y-8">
            {funcionalidades.map((f, i) => (
              <ScrollReveal key={i}>
                <GlassCard className="p-8 md:p-10 hover:border-orange-500/20 transition-all duration-500">
                  <div className="flex flex-col md:flex-row md:items-start gap-6">
                    <div className="w-14 h-14 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                      <f.icon className="h-7 w-7 text-orange-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 flex-wrap mb-1">
                        <h3 className="text-xl font-black tracking-tight">{f.titulo}</h3>
                        <span className="text-xs font-bold text-orange-400/80 bg-orange-500/10 px-3 py-1 rounded-full">{f.subtitulo}</span>
                      </div>
                      <p className="text-zinc-400 leading-relaxed mt-3">{f.desc}</p>
                      <div className="mt-4 flex items-center gap-2 text-sm font-bold text-orange-400">
                        <Check className="h-4 w-4" /> {f.beneficio}
                      </div>
                    </div>
                  </div>
                </GlassCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Cardápio Digital Showcase ── */}
      <section className="py-24 px-4 relative">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,rgba(249,115,22,0.06),transparent_60%)]" />
        <div className="relative max-w-5xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Novidade</p>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-center tracking-tighter">
              Seu cardápio no celular<br className="hidden sm:block" /> do cliente
            </h2>
            <p className="mt-6 text-zinc-400 text-lg text-center max-w-2xl mx-auto leading-relaxed">
              Crie um cardápio digital bonito e profissional em minutos. Seu cliente acessa pelo celular, vê as fotos, os preços, e já faz o pedido direto pelo WhatsApp.
            </p>
          </ScrollReveal>

          <div className="mt-16 grid md:grid-cols-2 gap-10 items-center">
            {/* Video */}
            <ScrollReveal>
              <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-black/40 aspect-[9/16] max-w-[320px] mx-auto shadow-[0_0_60px_rgba(249,115,22,0.1)]">
                <iframe
                  src="https://www.youtube.com/embed/4ToVwC9r_qE"
                  title="Cardápio Digital Vaibly - Demonstração"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="absolute inset-0 w-full h-full"
                  loading="lazy"
                />
              </div>
            </ScrollReveal>

            {/* Benefits list */}
            <ScrollReveal delay={0.2}>
              <div className="space-y-6">
                {[
                  {
                    icon: Smartphone,
                    title: "QR Code pronto pra imprimir",
                    desc: "Gere o QR Code do seu cardápio e cole na mesa, no balcão ou no banner. O cliente escaneia e já vê tudo."
                  },
                  {
                    icon: ClipboardList,
                    title: "Pedido direto no WhatsApp",
                    desc: "O cliente monta o pedido no cardápio e envia pra você pelo WhatsApp — organizado, sem confusão."
                  },
                  {
                    icon: TrendingUp,
                    title: "Venda mais sem fazer nada",
                    desc: "Com fotos bonitas e preços claros, o cliente já chega sabendo o que quer. Ticket médio sobe sem esforço."
                  },
                  {
                    icon: Clock,
                    title: "Atualização em tempo real",
                    desc: "Mudou o preço? Acabou o espetinho? Atualize na hora e o cliente já vê a mudança no celular."
                  },
                ].map((item, i) => (
                  <div key={i} className="flex gap-4 items-start">
                    <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center shrink-0">
                      <item.icon className="h-6 w-6 text-orange-400" />
                    </div>
                    <div>
                      <h3 className="font-black text-lg tracking-tight">{item.title}</h3>
                      <p className="text-zinc-400 text-sm leading-relaxed mt-1">{item.desc}</p>
                    </div>
                  </div>
                ))}

                <div className="pt-4">
                  <Btn variant="primary" className="!h-12 !px-8 !text-sm" onClick={() => { const el = document.getElementById("preco"); el?.scrollIntoView({ behavior: "smooth" }); }}>
                    Quero meu cardápio digital <ArrowRight className="h-4 w-4" />
                  </Btn>
                </div>
              </div>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── Social proof ── */}
      <section className="py-24 px-4">
        <div className="max-w-5xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Quem já usa</p>
            <h2 className="text-3xl sm:text-4xl font-black text-center tracking-tighter">
              Donos de espetinho que mudaram de vida
            </h2>
          </ScrollReveal>

          <div className="mt-16 grid md:grid-cols-3 gap-6">
            {depoimentos.map((d, i) => (
              <ScrollReveal key={i}>
                <GlassCard className="p-8 h-full">
                  <div className="flex gap-1 mb-4">
                    {[...Array(5)].map((_, j) => (
                      <Star key={j} className="h-4 w-4 text-orange-400 fill-orange-400" />
                    ))}
                  </div>
                  <p className="text-zinc-300 leading-relaxed mb-6 italic">"{d.texto}"</p>
                  <div>
                    <p className="font-bold text-white">{d.nome}</p>
                    <p className="text-xs text-zinc-500">{d.tipo}</p>
                  </div>
                </GlassCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Preço ── */}
      <section id="preco" className="py-24 px-4">
        <div className="max-w-2xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Preço justo</p>
            <h2 className="text-3xl sm:text-4xl font-black text-center tracking-tighter">
              Um único plano. Tudo incluso.
            </h2>
            <p className="text-center text-zinc-400 mt-4">Sem surpresa, sem taxa escondida. Tudo que você viu acima, por um preço que cabe no bolso.</p>
          </ScrollReveal>

          <ScrollReveal>
            <div className="mt-12 relative rounded-3xl border border-orange-500/30 bg-gradient-to-b from-orange-500/5 to-transparent overflow-hidden p-8 md:p-10">
              <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-orange-500/50 to-transparent" />

              <div className="text-center mb-8">
                <p className="text-sm font-bold text-orange-400 uppercase tracking-widest mb-2">Vaibly Essencial</p>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-6xl font-black tracking-tighter">R$ 47</span>
                  <span className="text-zinc-500 text-lg">/mês</span>
                </div>
                <p className="text-zinc-500 mt-2 text-sm">Cancele quando quiser. Sem contrato.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 mb-8">
                {[
                  "Comandas digitais ilimitadas",
                  "Controle de caixa completo",
                  "DRE automático (lucro real)",
                  "Dashboard em tempo real",
                  "Gestão de gastos e impostos",
                  "Cardápio digital com QR Code",
                  "Relatórios de venda",
                  "Acesso pra toda equipe",
                  "Funciona no celular e PC",
                  "Suporte por WhatsApp",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-orange-500/20 flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="h-3 w-3 text-orange-400" />
                    </div>
                    <span className="text-sm text-zinc-300">{item}</span>
                  </div>
                ))}
              </div>

              <Btn variant="primary" className="w-full" onClick={ctaClick}>
                Começar agora por R$ 47/mês <ArrowRight className="h-4 w-4" />
              </Btn>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="py-24 px-4">
        <div className="max-w-3xl mx-auto">
          <ScrollReveal>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-orange-500 text-center mb-3">Dúvidas</p>
            <h2 className="text-3xl sm:text-4xl font-black text-center tracking-tighter mb-12">
              Perguntas frequentes
            </h2>
          </ScrollReveal>

          <Accordion type="single" collapsible className="space-y-3">
            {faqItems.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border border-white/5 rounded-2xl px-6 overflow-hidden bg-white/[0.02]">
                <AccordionTrigger className="text-left font-bold text-white hover:no-underline py-5 text-base">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="text-zinc-400 leading-relaxed pb-5">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* ── CTA Final ── */}
      <section className="py-24 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <ScrollReveal>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tighter">
              Seu espetinho merece<br className="hidden sm:block" /> <span className="text-orange-400">organização</span>
            </h2>
            <p className="mt-6 text-zinc-400 text-lg max-w-xl mx-auto leading-relaxed">
              Chega de trabalhar no escuro. Comece hoje e veja exatamente quanto você vende, quanto gasta e quanto sobra.
            </p>
            <div className="mt-10">
              <Btn variant="primary" onClick={ctaClick}>
                Quero organizar meu espetinho <ArrowRight className="h-4 w-4" />
              </Btn>
              <p className="mt-4 text-xs text-zinc-600">R$ 47/mês · Sem contrato · Cancele quando quiser</p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-white/5 py-12 px-4">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <img src="/logo-vaibly.png" alt="Vaibly" className="w-6 h-6 object-contain" />
            <span className="text-xs text-zinc-600">© {new Date().getFullYear()} Vaibly</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="/landing" className="text-xs text-zinc-500 hover:text-white transition-colors">Página principal</a>
            <a href="/login" className="text-xs text-zinc-500 hover:text-white transition-colors">Entrar</a>
          </div>
        </div>
      </footer>

      {/* ── Email Capture Modal ── */}
      {showEmailModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowEmailModal(false)}>
          <div className="bg-[#141414] border border-white/10 rounded-3xl p-8 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-black text-white mb-2">Quase lá!</h3>
            <p className="text-sm text-zinc-400 mb-6">Informe seu e-mail para prosseguir com o pagamento do plano <span className="text-orange-400 font-bold">Vaibly Essencial</span>.</p>
            <input
              type="email"
              placeholder="seu@email.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-zinc-600 text-sm focus:outline-none focus:border-orange-500/50 mb-4"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleConfirmCheckout()}
            />
            <p className="text-[10px] text-zinc-600 mb-6">Após o pagamento, você receberá um e-mail para definir sua senha e acessar o sistema.</p>
            <div className="flex gap-3">
              <Btn variant="outline" className="flex-1 !h-12 !text-sm" onClick={() => setShowEmailModal(false)}>Cancelar</Btn>
              <Btn className="flex-1 !h-12 !text-sm" onClick={handleConfirmCheckout} disabled={!emailInput.includes("@")}>Ir para pagamento</Btn>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
