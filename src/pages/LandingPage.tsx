import React, { useState, useEffect, useRef, useCallback } from "react";
import dashboardReal from "@/assets/dashboard-real.png";
import { ScrollReveal, ScrollRevealGroup } from "@/components/ScrollReveal";
import { WordReveal } from "@/components/WordReveal";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { motion, useInView } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ChefHat, BarChart3, Package, CreditCard, Users, MapPin,
  Star, Check, ArrowRight, Zap, TrendingUp,
  Menu, X, ClipboardList, Settings, Rocket, DollarSign,
  Lock, ChevronRight, ChevronDown, PlayCircle,
  Receipt, BellRing, FileText, Boxes, Layers, Trash2,
  LayoutDashboard, Building2, Activity, Target,
  UtensilsCrossed, HelpCircle
} from "lucide-react";
import { toast } from "sonner";

// ── Design System ─────────────────────────────────────────────────────────────

const GlassCard = ({ children, className = "", hoverEffect = true }: { children: React.ReactNode; className?: string; hoverEffect?: boolean }) => (
  <div className={`
    relative rounded-[2.5rem] border border-white/5 bg-[#0a0a0a]/50 backdrop-blur-md overflow-hidden
    ${hoverEffect ? "transition-all duration-500 hover:border-[#a3e635]/30 hover:bg-[#0a0a0a]/80" : ""}
    ${className}
  `}>
    {children}
  </div>
);

const CardOS = ({ children, className = "", variant = "dark", onClick }: { children: React.ReactNode; className?: string; variant?: "dark" | "green" | "neonOutline"; onClick?: () => void }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    neonOutline: "bg-[#141414] border border-[#a3e635]/50 text-white shadow-[0_0_30px_rgba(163,230,53,0.1)]",
  };
  return (
    <div onClick={onClick} className={`rounded-[2rem] p-6 lg:p-8 flex flex-col relative overflow-hidden transition-all ${variants[variant]} ${className}`}>
      {children}
    </div>
  );
};

const ButtonPremium = ({ children, variant = "primary", size = "default", className = "", ...props }: any) => {
  const base = "relative inline-flex items-center justify-center font-black transition-all duration-300 focus-visible:outline-none rounded-full overflow-hidden group tracking-tight";
  const sizes: Record<string, string> = { default: "h-12 px-8 text-sm", lg: "h-14 px-10 text-base", sm: "h-10 px-5 text-xs" };
  const variants: Record<string, string> = {
    primary: "bg-[#a3e635] text-black hover:bg-[#b4f34d] shadow-[0_0_40px_rgba(163,230,53,0.3)] hover:-translate-y-1",
    outline: "border border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-md hover:border-white/20",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {/* Shimmer effect */}
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_3s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent will-change-transform" />
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

const SwitchOS = ({ checked, onCheckedChange }: { checked: boolean; onCheckedChange: (v: boolean) => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={`w-12 h-6 rounded-full transition-colors relative flex items-center px-1 shrink-0 ${checked ? "bg-[#a3e635]" : "bg-white/10"}`}
  >
    <span className={`w-4 h-4 bg-zinc-950 rounded-full transition-transform shadow-sm ${checked ? "translate-x-6" : "translate-x-0"}`} />
  </button>
);

// ── Navbar ────────────────────────────────────────────────────────────────────

function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const links = [
    { label: "Recursos", href: "#recursos" },
    { label: "Vantagens", href: "#vantagens" },
    { label: "Planos", href: "#planos" },
    { label: "Depoimentos", href: "#depoimentos" },
    { label: "Dúvidas", href: "#faq" },
  ];

  return (
    <nav className="fixed top-6 inset-x-0 z-50 px-4 sm:px-6 flex justify-center">
      <div className={`flex w-full max-w-5xl items-center justify-between px-6 py-3 rounded-full border transition-all duration-500 ${scrolled ? "bg-black/60 backdrop-blur-2xl border-white/10 shadow-2xl" : "bg-white/[0.03] backdrop-blur-md border-white/5"}`}>
        <span className="flex items-center">
          <img src="/logo-vaibly.png" alt="Vaibly" className="w-8 h-8 object-contain" width={32} height={32} loading="eager" />
        </span>

        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="text-[10px] font-black text-zinc-400 hover:text-white transition-colors uppercase tracking-[0.2em]">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ButtonPremium variant="outline" size="sm" onClick={() => navigate("/login")} className="px-5">
            Entrar
          </ButtonPremium>
          <ButtonPremium size="sm" onClick={() => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" })} className="bg-[#a3e635] text-black px-5">
            Começar
          </ButtonPremium>
          <button className="md:hidden text-white ml-2" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden absolute top-20 left-0 right-0 p-6 bg-black/95 backdrop-blur-3xl border border-white/10 rounded-[2rem] space-y-6 mx-4 text-center shadow-2xl">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="block text-xs font-bold text-zinc-400 uppercase tracking-widest" onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <ButtonPremium variant="outline" className="w-full mb-3" onClick={() => { setOpen(false); navigate("/login"); }}>Entrar</ButtonPremium>
          <ButtonPremium className="w-full" onClick={() => { setOpen(false); document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" }); }}>Começar</ButtonPremium>
        </div>
      )}
    </nav>
  );
}

// ── Hero ──────────────────────────────────────────────────────────────────────

function Hero() {
  const navigate = useNavigate();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  return (
    <section className="relative pt-48 sm:pt-48 pb-20 md:pt-52 md:pb-40 overflow-hidden bg-black flex flex-col items-center min-h-screen px-6">
      {/* Background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/80 to-[#0a0a0a]" />
      </div>

      {/* Ambient diagonal light from top-left */}
      <div className="absolute top-0 left-0 w-[900px] h-[900px] pointer-events-none z-[1] -translate-x-[20%] -translate-y-[15%]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_30%,rgba(163,230,53,0.12)_0%,rgba(163,230,53,0.04)_40%,transparent_70%)] rotate-[-10deg]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_20%,rgba(163,230,53,0.06)_0%,transparent_50%)] blur-[60px]" />
      </div>

      {/* Arco SVG animado */}
      <div className="absolute top-[18%] sm:top-[20%] left-1/2 -translate-x-1/2 w-full max-w-5xl z-10 pointer-events-none overflow-visible">
        <svg viewBox="0 0 1000 400" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full opacity-50 sm:opacity-70 filter blur-[0.5px]">
          <style>{`
            @keyframes drawArc {
              0% { stroke-dashoffset: 1600; }
              100% { stroke-dashoffset: 0; }
            }
            .arc-path {
              stroke-dasharray: 1600;
              stroke-dashoffset: 1600;
              animation: drawArc 2s ease-out 0.3s forwards;
            }
          `}</style>
          <path className="arc-path" d="M50 350C50 150 300 50 500 50C700 50 950 150 950 350" stroke="url(#glowGradient)" strokeWidth="4" strokeLinecap="round" />
          <defs>
            <linearGradient id="glowGradient" x1="500" y1="50" x2="500" y2="350" gradientUnits="userSpaceOnUse">
              <stop stopColor="#a3e635" />
              <stop offset="1" stopColor="#a3e635" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-64 bg-[#a3e635]/10 blur-[120px] rounded-full" />
      </div>

      <div className="relative mx-auto max-w-5xl text-center z-20 flex flex-col items-center w-full">
        <ScrollReveal>
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#a3e635] mb-6 sm:mb-8 backdrop-blur-md">
          O melhor sistema de gestão{" "}<br className="sm:hidden" />para o Setor Alimentício
        </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
        <WordReveal
          as="h1"
          text="Controle total do seu restaurante em um só lugar"
          className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tighter text-white max-w-5xl mb-6 sm:mb-8 leading-[1.1]"
        />
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
        <p className="max-w-2xl text-zinc-400 text-sm md:text-lg font-medium leading-relaxed mb-10 px-4">
          Comandas, estoque, financeiro e relatórios numa plataforma feita sob medida para quem trabalha com alimentação. Pare de improvisar, comece a lucrar de verdade.
        </p>
        </ScrollReveal>

        <ScrollReveal delay={0.3}>
        <div className="flex flex-col sm:flex-row gap-4 mb-20 w-full sm:w-auto px-6 sm:px-0">
          <ButtonPremium size="lg" onClick={() => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" })} className="w-full sm:w-auto sm:px-12 group">
            Começar Agora
            <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
          </ButtonPremium>
          <ButtonPremium variant="outline" size="lg" onClick={() => document.getElementById("recursos")?.scrollIntoView({ behavior: "smooth" })} className="w-full sm:w-auto sm:px-12 gap-2 border-white/10">
            <PlayCircle size={20} /> Ver Como Funciona
          </ButtonPremium>
        </div>
        </ScrollReveal>

        <div className="w-full max-w-5xl mx-auto relative cursor-pointer group" onClick={() => setLightboxOpen(true)}>
          {/* White glow behind dashboard - top focused */}
          <div className="absolute -inset-4 rounded-t-[3rem] sm:rounded-t-[4.5rem] pointer-events-none z-0">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[120px] bg-white/[0.07] blur-[80px] rounded-full" />
          </div>

          {/* Hover hint */}
          <div className="absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/30 rounded-t-[2rem] sm:rounded-t-[3.5rem]">
            <div className="bg-black/70 backdrop-blur-sm rounded-full px-6 py-3 flex items-center gap-2 border border-white/10">
              <Zap size={16} className="text-[#a3e635]" />
              <span className="text-xs font-black text-white uppercase tracking-widest">Clique para expandir</span>
            </div>
          </div>

          <div className="relative z-[1] rounded-t-[2rem] sm:rounded-t-[3.5rem] overflow-hidden bg-[#0e0e0e] shadow-[0_0_100px_rgba(255,255,255,0.03)]">
            <div className="flex items-center gap-3 px-6 sm:px-10 py-4 sm:py-5 border-b border-white/5 bg-[#0e0e0e]">
              <div className="flex gap-2.5 shrink-0">
                <div className="w-3 h-3 rounded-full bg-white/10" />
                <div className="w-3 h-3 rounded-full bg-white/10" />
                <div className="w-3 h-3 rounded-full bg-white/10" />
              </div>
              <div className="flex-1 max-w-sm mx-auto h-7 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center px-4 gap-2">
                <Lock size={12} className="text-zinc-600" />
                <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest truncate">vaibly.com.br/dashboard</span>
              </div>
            </div>
            <img
              src={dashboardReal}
              alt="Dashboard real do Vaibly mostrando faturamento, lucro líquido e métricas"
              className="w-full h-auto block"
              loading="eager"
              fetchPriority="high"
              width={1366}
              height={768}
              decoding="async"
            />
          </div>
        </div>
      </div>

      {/* Lightbox */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 cursor-pointer"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            className="absolute top-6 right-6 text-white/60 hover:text-white transition-colors z-10"
            onClick={() => setLightboxOpen(false)}
          >
            <X size={32} />
          </button>
          <img
            src={dashboardReal}
            alt="Dashboard real do Vaibly - expandido"
            className="max-w-full max-h-full rounded-2xl shadow-2xl border border-white/10 object-contain cursor-default"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </section>
  );
}

// ── Brands Marquee ────────────────────────────────────────────────────────────

function BrandsMarquee() {
  const brands = ["ESPETARIA DO MARCOS", "CAFÉ AROMA", "BURGER HOUSE", "PIZZARIA NAPOLI", "SUSHI GARDEN", "DOCERIA BELLA"];
  return (
    <div className="border-y border-white/5 bg-black py-20 relative overflow-hidden">
      <style>{`
        @keyframes marquee { 0% { transform: translateX(0%); } 100% { transform: translateX(-100%); } }
        .animate-marquee { display: flex; min-width: 100%; animation: marquee 35s linear infinite; }
        @keyframes shimmer { 0% { transform: translateX(-100%); } 100% { transform: translateX(100%); } }
      `}</style>
      <div className="absolute inset-y-0 left-0 w-20 sm:w-64 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-20 sm:w-64 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />
      <div className="max-w-7xl mx-auto px-6">
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700 mb-14 text-center">Mais de 500 estabelecimentos já usam o Vaibly</p>
        <div className="flex w-full overflow-hidden opacity-30 hover:opacity-60 transition-opacity duration-700">
          <div className="animate-marquee shrink-0 flex justify-around gap-24 pr-24">
            {brands.map(b => <span key={b} className="text-2xl sm:text-3xl font-black tracking-tighter text-white whitespace-nowrap">{b}</span>)}
          </div>
          <div className="animate-marquee shrink-0 flex justify-around gap-24 pr-24" aria-hidden="true">
            {brands.map(b => <span key={b + "-2"} className="text-2xl sm:text-3xl font-black tracking-tighter text-white whitespace-nowrap">{b}</span>)}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Social Proof ──────────────────────────────────────────────────────────────

function SocialProof() {
  const stats = [
    { num: 500, suffix: "+", label: "Estabelecimentos ativos" },
    { num: 1.2, suffix: "M+", decimals: 1, label: "Comandas já processadas" },
    { num: 4.9, suffix: "", decimals: 1, label: "Nota dos clientes", icon: <Star size={16} className="text-[#a3e635] fill-[#a3e635]" /> },
    { num: 99.9, suffix: "%", decimals: 1, label: "Sistema sempre no ar" },
  ];

  return (
    <section className="relative border-y border-white/5 bg-[#141414]/50 py-16 overflow-hidden">
      {/* White glow top & bottom */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-[60px] bg-white/[0.04] blur-[60px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[60%] h-[60px] bg-white/[0.04] blur-[60px] rounded-full pointer-events-none" />
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <ScrollReveal key={s.label} delay={i * 0.1}>
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <AnimatedCounter value={s.num} suffix={s.suffix} decimals={s.decimals || 0} className="text-3xl font-extrabold text-white tracking-tight md:text-4xl" />
                {s.icon}
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{s.label}</p>
            </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Problema → Solução ────────────────────────────────────────────────────────

function ProblemSolution() {
  const items = [
    {
      problem: "Pedidos anotados na mão geram confusão, atraso e reclamação de cliente.",
      solution: "Comandas digitais que vão direto pra cozinha. Sem papel, sem erro, sem retrabalho.",
    },
    {
      problem: "Você não sabe quanto tem de estoque e só descobre que faltou insumo na hora do rush.",
      solution: "Controle automático de estoque com alerta de validade e aviso quando o insumo está acabando.",
    },
    {
      problem: "No fim do mês, você não sabe se deu lucro ou prejuízo.",
      solution: "Painel financeiro completo com lucro real, ticket médio, gastos e metas — tudo num só lugar.",
    },
  ];

  return (
    <section id="vantagens" className="py-24 md:py-32 bg-black">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Por que o Vaibly?</p>
          <WordReveal as="h2" text="Chega de improvisar a gestão do seu negócio" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
        </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {items.map((item, i) => (
            <ScrollReveal key={i} delay={i * 0.1}>
            <GlassCard className="p-10 group hover:border-[#a3e635]/30 h-full">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20">
                <X size={20} className="text-red-400" />
              </div>
              <p className="text-sm font-medium text-zinc-400 leading-relaxed mb-8">{item.problem}</p>
              <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent mb-8" />
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 group-hover:bg-[#a3e635] transition-colors">
                <Check size={20} className="text-[#a3e635] group-hover:text-zinc-950 transition-colors" />
              </div>
              <p className="text-sm font-bold text-white leading-relaxed">{item.solution}</p>
            </GlassCard>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Features Grid ─────────────────────────────────────────────────────────────

function FeaturesGrid() {
  const sections = [
    {
      cat: "Operação do Dia a Dia",
      features: [
        { title: "Comandas Digitais", desc: "Crie comandas com divisão de pagamento, envio pra cozinha e adicionais personalizados.", icon: Receipt },
        { title: "Tela da Cozinha", desc: "Seus cozinheiros veem os pedidos em tempo real na tela, sem papel e sem confusão.", icon: ChefHat },
        { title: "Central de Balcão", desc: "Gerencie os pedidos prontos para entrega ou retirada em um painel único.", icon: BellRing },
        { title: "Controle de Caixa", desc: "Abra e feche o caixa com controle rigoroso de valores, troco e formas de pagamento.", icon: DollarSign },
      ],
    },
    {
      cat: "Cardápio e Estoque",
      features: [
        { title: "Ficha Técnica", desc: "Saiba o custo real de cada prato com base nos insumos. Veja o lucro por item.", icon: FileText },
        { title: "Controle de Estoque", desc: "Acompanhe estoque, lotes e validade. Saiba o que comprar e quando repor.", icon: Boxes },
        { title: "Preparos e Receitas", desc: "Cadastre receitas compostas e dê baixa automática nos insumos a cada produção.", icon: Layers },
        { title: "Registro de Perdas", desc: "Registre desperdícios e identifique onde o dinheiro está sendo jogado fora.", icon: Trash2 },
      ],
    },
    {
      cat: "Financeiro e Relatórios",
      features: [
        { title: "Painel Gerencial", desc: "Veja lucro, ticket médio, horários de pico e os produtos que mais vendem.", icon: LayoutDashboard },
        { title: "Gestão Multi-Unidade", desc: "Controle todas as suas lojas de forma centralizada num painel consolidado.", icon: Building2 },
        { title: "Controle de Gastos", desc: "Organize despesas fixas e variáveis com histórico mensal completo.", icon: Activity },
        { title: "Metas Financeiras", desc: "Defina metas de faturamento e acompanhe o progresso ao longo do mês.", icon: Target },
      ],
    },
  ];

  return (
    <section id="recursos" className="py-24 sm:py-40 bg-black relative px-6">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
        <div className="text-center mb-32 max-w-3xl mx-auto">
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-6">Tudo que você precisa</p>
          <WordReveal as="h2" text="Da comanda ao relatório, tudo dentro do Vaibly" className="text-3xl sm:text-5xl font-black text-white tracking-tighter leading-tight" />
        </div>
        </ScrollReveal>

        <div className="space-y-32">
          {sections.map((section, idx) => (
            <FeatureSection key={idx} section={section} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureSection({ section }: { section: { cat: string; features: { title: string; desc: string; icon: any }[] } }) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });
  const [litIndex, setLitIndex] = useState(-1);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  // Mobile: cascade on scroll into view — use RAF for smoother timing
  useEffect(() => {
    if (!isMobile || !isInView) {
      if (!isInView) setLitIndex(-1);
      return;
    }
    setLitIndex(-1);
    const timers: NodeJS.Timeout[] = [];
    section.features.forEach((_, i) => {
      timers.push(setTimeout(() => {
        requestAnimationFrame(() => setLitIndex(i));
      }, (i + 1) * 300));
    });
    return () => timers.forEach(clearTimeout);
  }, [isInView, isMobile, section.features]);

  // Desktop: cascade on hover over section
  const hoverTimers = useRef<NodeJS.Timeout[]>([]);

  const handleSectionEnter = useCallback(() => {
    if (isMobile) return;
    hoverTimers.current.forEach(clearTimeout);
    hoverTimers.current = [];
    setHoveredIndex(-1);
    section.features.forEach((_, i) => {
      hoverTimers.current.push(
        setTimeout(() => setHoveredIndex(i), (i + 1) * 200)
      );
    });
  }, [isMobile, section.features]);

  const handleSectionLeave = useCallback(() => {
    if (isMobile) return;
    hoverTimers.current.forEach(clearTimeout);
    hoverTimers.current = [];
    setHoveredIndex(-1);
  }, [isMobile]);

  const isLit = (i: number) => {
    if (isMobile) return i <= litIndex;
    return hoveredIndex !== null && i <= hoveredIndex;
  };

  return (
    <ScrollRevealGroup>
    <div
      ref={sectionRef}
      onMouseEnter={handleSectionEnter}
      onMouseLeave={handleSectionLeave}
    >
      <div className="flex items-center justify-center gap-6 mb-16">
        <div className="h-px flex-1 bg-gradient-to-r from-transparent to-white/10" />
        <h3 className="text-xs font-black text-white uppercase tracking-[0.3em] px-8 py-3 border border-white/10 rounded-full bg-white/[0.02] whitespace-nowrap">
          {section.cat}
        </h3>
        <div className="h-px flex-1 bg-gradient-to-l from-transparent to-white/10" />
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {section.features.map((f, i) => {
          const lit = isLit(i);
          return (
            <ScrollReveal key={i} delay={i * 0.08}>
            <div
              className={`
                relative rounded-[2.5rem] border overflow-hidden p-10 h-full
                transition-all duration-500 ease-out
                ${lit
                  ? "border-[#a3e635]/40 bg-[#0a0a0a]/90 shadow-[0_0_40px_rgba(163,230,53,0.12)]"
                  : "border-white/5 bg-[#0a0a0a]/50 backdrop-blur-md"
                }
              `}
            >
              <div className={`
                mb-10 flex h-16 w-16 items-center justify-center rounded-[1.5rem] border
                transition-all duration-500 ease-out
                ${lit
                  ? "bg-[#a3e635] text-black border-[#a3e635]/50"
                  : "bg-white/[0.03] border-white/10 text-white"
                }
              `}>
                <f.icon size={28} />
              </div>
              <h3 className={`text-lg font-black mb-4 tracking-tight transition-colors duration-500 ${lit ? "text-[#a3e635]" : "text-white"}`}>
                {f.title}
              </h3>
              <p className={`text-sm font-medium leading-relaxed transition-colors duration-500 ${lit ? "text-zinc-400" : "text-zinc-500"}`}>
                {f.desc}
              </p>
            </div>
            </ScrollReveal>
          );
        })}
      </div>
    </div>
    </ScrollRevealGroup>
  );
}

// ── Como Funciona ──────────────────────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    { icon: Zap, num: "01", title: "Desbloqueie seu acesso", desc: "Após desbloquear o acesso, todas as funções são liberadas instantaneamente." },
    { icon: Settings, num: "02", title: "Monte sua operação", desc: "Cadastre seu cardápio, insumos, equipe e configure o caixa do seu jeito." },
    { icon: Rocket, num: "03", title: "Comece a vender", desc: "Acompanhe tudo em tempo real, tome decisões com dados e veja o lucro crescer." },
  ];

  return (
    <section className="py-24 md:py-32 bg-black relative">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Comece em minutos</p>
          <WordReveal as="h2" text="Três passos para organizar seu negócio" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
        </div>
        </ScrollReveal>

        <div className="grid gap-12 md:grid-cols-3 relative">
          {steps.map((s, i) => (
            <ScrollReveal key={i} delay={i * 0.15}>
            <div className="relative text-center z-10">
              {i < 2 && (
                <div className="hidden md:block absolute top-12 left-[60%] w-[80%] h-px bg-gradient-to-r from-[#a3e635]/50 to-transparent" />
              )}
              <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-3xl border border-[#a3e635]/20 bg-[#141414] shadow-[0_0_30px_rgba(163,230,53,0.1)] relative">
                <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-[#a3e635] text-zinc-950 font-extrabold flex items-center justify-center text-sm">
                  {s.num}
                </div>
                <s.icon size={36} className="text-[#a3e635]" />
              </div>
              <h3 className="text-xl font-bold text-white mb-3">{s.title}</h3>
              <p className="text-sm font-medium text-zinc-500 max-w-xs mx-auto leading-relaxed">{s.desc}</p>
            </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Multi-Dispositivo ─────────────────────────────────────────────────────────

function MultiDevice() {
  const devices = [
    { icon: LayoutDashboard, title: "Computador", desc: "Gestão completa com visão ampla de todas as métricas e operações." },
    { icon: UtensilsCrossed, title: "Tablet", desc: "Ideal para garçons, cozinha e balcão. Praticidade na operação." },
    { icon: Users, title: "Celular", desc: "Acompanhe seu negócio de qualquer lugar, a qualquer momento." },
  ];

  return (
    <section className="py-24 md:py-32 bg-black relative">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Acesso ilimitado</p>
            <WordReveal as="h2" text="Vários usuários, qualquer dispositivo" className="text-3xl sm:text-5xl font-black tracking-tighter text-white mb-4" />
            <p className="text-sm text-zinc-500 font-medium max-w-xl mx-auto">
              Toda a sua equipe pode acessar ao mesmo tempo — do computador, tablet ou celular. Sem limite de conexões simultâneas.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
          {devices.map((d, i) => (
            <ScrollReveal key={i} delay={i * 0.1}>
              <GlassCard className="p-10 text-center h-full group">
                <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl border border-[#a3e635]/20 bg-[#a3e635]/10 group-hover:bg-[#a3e635] transition-colors duration-500">
                  <d.icon size={32} className="text-[#a3e635] group-hover:text-zinc-950 transition-colors duration-500" />
                </div>
                <h3 className="text-lg font-black text-white mb-3 tracking-tight">{d.title}</h3>
                <p className="text-sm font-medium text-zinc-500 leading-relaxed">{d.desc}</p>
              </GlassCard>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={0.3}>
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6">
            {["Sem limite de usuários simultâneos", "Funciona em qualquer navegador", "Dados sincronizados em tempo real"].map((t, i) => (
              <div key={i} className="flex items-center gap-2 text-xs font-bold text-zinc-400">
                <div className="w-5 h-5 rounded-lg bg-[#a3e635]/10 flex items-center justify-center">
                  <Check size={11} className="text-[#a3e635]" />
                </div>
                {t}
              </div>
            ))}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

// ── Planos ───────────────────────────────────────────────────────────────────

function Pricing() {
  const [annual, setAnnual] = useState(true);
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const navigate = useNavigate();

  const ALL_FEATURES = [
    { label: "Registre vendas em segundos no PDV", essencial: true, profissional: true, rede: true },
    { label: "Abertura e fechamento de caixa", essencial: true, profissional: true, rede: true },
    { label: "Monte seu cardápio digital", essencial: true, profissional: true, rede: true },
    { label: "Controle de gastos fixos e variáveis", essencial: true, profissional: true, rede: true },
    { label: "Painel com resumo diário de vendas", essencial: true, profissional: true, rede: true },
    { label: "Relatório de faturamento por período", essencial: true, profissional: true, rede: true },
    { label: "Suporte por e-mail", essencial: true, profissional: true, rede: true },
    { label: "Comandas ilimitadas com acompanhamento", essencial: false, profissional: true, rede: true },
    { label: "Tela exclusiva pra cozinha e balcão", essencial: false, profissional: true, rede: true },
    { label: "Controle completo de estoque e insumos", essencial: false, profissional: true, rede: true },
    { label: "Fichas técnicas com custo automático", essencial: false, profissional: true, rede: true },
    { label: "Resultado financeiro detalhado (DRE)", essencial: false, profissional: true, rede: true },
    { label: "Permissões por cargo e funcionário", essencial: false, profissional: true, rede: true },
    { label: "Suporte prioritário", essencial: false, profissional: true, rede: true },
    { label: "Visão consolidada de todas as unidades", essencial: false, profissional: false, rede: true },
    { label: "Defina e acompanhe metas de faturamento", essencial: false, profissional: false, rede: true },
    { label: "Saiba exatamente o que produzir por dia", essencial: false, profissional: false, rede: true },
    { label: "Previsão de necessidade de compras", essencial: false, profissional: false, rede: true },
    { label: "Histórico financeiro mês a mês", essencial: false, profissional: false, rede: true },
    { label: "Implantação dedicada", essencial: false, profissional: false, rede: true },
    { label: "Suporte com SLA e gerente de conta", essencial: false, profissional: false, rede: true },
  ];

  const plans = [
    { name: "Essencial", desc: "Ideal para quem está começando ou tem uma operação enxuta.", price: annual ? 97 : 127, plano_id: "a127e523-402a-4617-a416-10d7b7c1db68", unidades: "1 unidade", featureKey: "essencial" as const, cta: "Começar Agora", highlight: false },
    { name: "Profissional", desc: "Para negócios que precisam de controle total e estão crescendo.", price: annual ? 197 : 247, plano_id: "3f823146-6152-43f4-bb52-f2c6d7dfa585", unidades: "Até 3 unidades", featureKey: "profissional" as const, cta: "Escolher Profissional", highlight: true },
    { name: "Rede", desc: "Para redes, franquias e operações com múltiplas unidades.", price: null, plano_id: null, unidades: "Unidades ilimitadas", featureKey: "rede" as const, cta: "Falar com a Equipe", highlight: false },
  ];

  const [emailInput, setEmailInput] = useState("");
  const [showEmailModal, setShowEmailModal] = useState<typeof plans[0] | null>(null);

  const handleCheckout = async (plan: typeof plans[0]) => {
    if (!plan.plano_id || !plan.price) {
      window.open("https://wa.me/5515998175561?text=Olá! Tenho interesse no plano Rede do Vaibly.", "_blank");
      return;
    }
    setShowEmailModal(plan);
  };

  const handleConfirmCheckout = async () => {
    const plan = showEmailModal;
    if (!plan?.plano_id || !emailInput.trim()) return;
    setLoadingPlan(plan.plano_id);
    setShowEmailModal(null);
    try {
      const response = await fetch(`https://thvyqjljhhpzkuytgznl.supabase.co/functions/v1/mercadopago-checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plano_id: plan.plano_id, periodo: annual ? "anual" : "mensal", email: emailInput.trim() }),
      });
      const data = await response.json();
      if (!response.ok) { toast.error(data.error || "Erro ao criar checkout"); return; }
      if (data.checkout_url) { window.location.href = data.checkout_url; } else { toast.error("Erro ao gerar link de pagamento"); }
    } catch (err) { console.error("Checkout error:", err); toast.error("Erro de conexão. Tente novamente."); } finally { setLoadingPlan(null); }
  };

  return (
    <section id="planos" className="py-24 sm:py-40 bg-black relative px-6 overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-[radial-gradient(ellipse_at_center,#a3e63508_0%,transparent_60%)] pointer-events-none" />
      <div className="mx-auto max-w-7xl text-center relative z-10">
        <ScrollReveal>
        <div className="mb-16 sm:mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Preços simples e transparentes</p>
          <WordReveal as="h2" text="Escolha seu plano" className="text-3xl sm:text-5xl font-black text-white tracking-tighter mb-4" />
          <p className="text-sm text-zinc-500 font-medium mb-8">Pague mensal ou economize com o plano anual</p>
          <div className="inline-flex items-center rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm p-1.5">
            <button onClick={() => setAnnual(false)} className={`px-7 py-3 rounded-xl text-[11px] font-black uppercase tracking-[0.15em] transition-all duration-300 ${!annual ? "bg-[#a3e635] text-black shadow-[0_0_24px_rgba(163,230,53,0.25)]" : "text-zinc-500 hover:text-white"}`}>Mensal</button>
            <button onClick={() => setAnnual(true)} className={`px-7 py-3 rounded-xl text-[11px] font-black uppercase tracking-[0.15em] transition-all duration-300 flex items-center gap-2 ${annual ? "bg-[#a3e635] text-black shadow-[0_0_24px_rgba(163,230,53,0.25)]" : "text-zinc-500 hover:text-white"}`}>
              Anual <span className={`px-2.5 py-0.5 rounded-lg text-[9px] font-black ${annual ? "bg-black/20 text-zinc-950" : "bg-[#a3e635]/15 text-[#a3e635]"}`}>-20%</span>
            </button>
          </div>
        </div>
        </ScrollReveal>

        <div className="grid gap-6 lg:grid-cols-3 max-w-6xl mx-auto items-start">
          {plans.map((plan) => (
            <div key={plan.name} className={`group relative rounded-3xl p-[1px] transition-all duration-500 ${plan.highlight ? "bg-gradient-to-b from-[#a3e635]/60 via-[#a3e635]/20 to-transparent lg:scale-[1.03] z-10" : "bg-gradient-to-b from-white/10 via-white/5 to-transparent hover:from-white/20"}`}>
              <div className={`relative rounded-3xl p-8 sm:p-10 text-left flex flex-col h-full ${plan.highlight ? "bg-[#0a0a0a]" : "bg-[#0e0e0e]"}`}>
                {plan.highlight && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-5 py-1.5 bg-[#a3e635] text-black text-[9px] font-black uppercase tracking-[0.25em] rounded-full shadow-[0_0_30px_rgba(163,230,53,0.3)]">Mais Escolhido</div>
                )}
                <div className={plan.highlight ? "mt-4" : ""}>
                  <div className="flex items-center gap-3 mb-6">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${plan.highlight ? "bg-[#a3e635]/15" : "bg-white/5"}`}>
                      <Zap size={18} className={plan.highlight ? "text-[#a3e635]" : "text-zinc-500"} />
                    </div>
                    <h3 className={`text-sm font-black uppercase tracking-[0.2em] ${plan.highlight ? "text-[#a3e635]" : "text-zinc-400"}`}>{plan.name}</h3>
                  </div>
                  <div className="flex items-baseline gap-1 mb-3">
                    {plan.price ? (
                      <>
                        <span className="text-[10px] text-zinc-500 font-bold self-start mt-2">R$</span>
                        <AnimatedCounter value={plan.price} className="text-5xl font-black text-white tracking-tighter" />
                        <span className="text-zinc-600 text-[10px] font-black uppercase tracking-widest ml-1">/mês</span>
                      </>
                    ) : (
                      <span className="text-3xl font-black text-white tracking-tighter">Sob consulta</span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 font-medium mb-8 leading-relaxed">{plan.desc}</p>
                  <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent mb-8" />
                </div>

                <ul className="space-y-3 mb-10 flex-grow">
                  <li className="text-[13px] font-semibold text-zinc-300 flex items-start gap-3">
                    <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${plan.highlight ? "bg-[#a3e635]/15" : "bg-[#a3e635]/10"}`}>
                      <Check size={11} className="text-[#a3e635]" />
                    </div>
                    {plan.unidades}
                  </li>
                  {ALL_FEATURES.map((f) => {
                    const included = f[plan.featureKey];
                    return (
                      <li key={f.label} className={`text-[13px] font-semibold flex items-start gap-3 ${included ? "text-zinc-300" : "text-zinc-600"}`}>
                        <div className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${included ? plan.highlight ? "bg-[#a3e635]/15" : "bg-[#a3e635]/10" : "bg-red-500/10"}`}>
                          {included ? <Check size={11} className="text-[#a3e635]" /> : <X size={11} className="text-red-400" />}
                        </div>
                        {f.label}
                      </li>
                    );
                  })}
                </ul>

                <ButtonPremium
                  variant={plan.highlight ? "primary" : "outline"}
                  className="w-full h-14 text-xs uppercase tracking-[0.2em]"
                  onClick={() => handleCheckout(plan)}
                  disabled={loadingPlan === plan.plano_id}
                >
                  {plan.plano_id && loadingPlan === plan.plano_id ? "Redirecionando..." : plan.cta}
                </ButtonPremium>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Proteção de dados */}
      <div className="mt-16 text-center max-w-3xl mx-auto">
        <ScrollReveal>
          <div className="rounded-2xl border border-white/5 bg-white/[0.02] backdrop-blur-sm p-8">
            <Lock size={24} className="text-[#a3e635] mx-auto mb-4" />
            <h4 className="text-sm font-black text-white uppercase tracking-widest mb-3">Seus dados estão protegidos</h4>
            <p className="text-xs text-zinc-500 leading-relaxed max-w-xl mx-auto">
              O Vaibly segue as diretrizes da LGPD (Lei Geral de Proteção de Dados). Todos os dados são criptografados em trânsito e em repouso, com infraestrutura hospedada em servidores seguros com certificação SSL/TLS. Suas informações nunca são compartilhadas com terceiros.
            </p>
          </div>
        </ScrollReveal>
      </div>

      {/* Email Modal for Checkout */}
      {showEmailModal && (
        <div className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowEmailModal(null)}>
          <div className="bg-[#141414] border border-white/10 rounded-3xl p-8 max-w-md w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-xl font-black text-white mb-2">Quase lá!</h3>
            <p className="text-sm text-zinc-400 mb-6">Informe seu e-mail para prosseguir com o pagamento do plano <span className="text-[#a3e635] font-bold">{showEmailModal.name}</span>.</p>
            <input
              type="email"
              placeholder="seu@email.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full h-12 px-4 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-zinc-600 text-sm focus:outline-none focus:border-[#a3e635]/50 mb-4"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && handleConfirmCheckout()}
            />
            <p className="text-[10px] text-zinc-600 mb-6">Após o pagamento, você receberá um e-mail para definir sua senha e acessar o sistema.</p>
            <div className="flex gap-3">
              <ButtonPremium variant="outline" className="flex-1" onClick={() => setShowEmailModal(null)}>Cancelar</ButtonPremium>
              <ButtonPremium className="flex-1" onClick={handleConfirmCheckout} disabled={!emailInput.includes("@")}>Ir para pagamento</ButtonPremium>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ── Depoimentos ──────────────────────────────────────────────────────────────

function Testimonials() {
  const testimonials = [
    {
      name: "Marcos Oliveira",
      role: "Proprietário",
      place: "Espetaria do Marcos",
      text: "Reduzi 40% do desperdício depois que comecei a usar o controle de estoque. Hoje sei exatamente o que preciso comprar.",
    },
    {
      name: "Camila Santos",
      role: "Gerente",
      place: "Café Aroma",
      text: "A tela da cozinha acabou com os erros de pedido. Minha equipe ficou mais ágil e os clientes mais satisfeitos.",
    },
    {
      name: "Rafael Lima",
      role: "Sócio",
      place: "Burger House · 3 unidades",
      text: "Com o painel consolidado, consigo ver as três lojas de uma vez. Tomei decisões melhores desde o primeiro mês.",
    },
  ];

  return (
    <section id="depoimentos" className="py-24 md:py-32 bg-black">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Quem já usa, aprova</p>
          <WordReveal as="h2" text="Veja o que dizem nossos clientes" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
        </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto">
          {testimonials.map((t) => (
            <GlassCard key={t.name} className="p-8 flex flex-col justify-between hover:border-[#a3e635]/30">
              <div>
                <div className="flex gap-1.5 mb-6">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={16} className="text-[#a3e635] fill-[#a3e635]" />
                  ))}
                </div>
                <p className="text-base font-medium text-zinc-300 leading-relaxed mb-8 italic">"{t.text}"</p>
              </div>
              <div className="flex items-center gap-4 border-t border-white/5 pt-6 mt-auto">
                <div className="h-12 w-12 rounded-2xl bg-[#141414] border border-white/10 flex items-center justify-center text-white font-extrabold text-lg">
                  {t.name.split(" ").map((n) => n[0]).join("")}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{t.name}</p>
                  <p className="text-[10px] text-[#a3e635] font-bold uppercase tracking-widest">{t.role} · {t.place}</p>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── FAQ ───────────────────────────────────────────────────────────────────────

function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const faqs = [
    {
      question: "Preciso instalar algum programa?",
      answer: "Não. O Vaibly funciona 100% no navegador — basta acessar pelo computador, tablet ou celular. Não precisa baixar nada.",
    },
    {
      question: "Posso testar antes de pagar?",
      answer: "Sim! Oferecemos 7 dias de garantia total. Se não ficar satisfeito, devolvemos 100% do valor pago, sem burocracia.",
    },
    {
      question: "Funciona para food trucks e quiosques?",
      answer: "Com certeza. O Vaibly foi feito para qualquer operação de alimentação: restaurantes, bares, lanchonetes, cafeterias, food trucks, quiosques e mais.",
    },
    {
      question: "Consigo controlar mais de uma loja?",
      answer: "Sim. Nos planos Profissional e Rede, você gerencia múltiplas unidades com um painel consolidado que mostra os resultados de todas as lojas.",
    },
    {
      question: "Como funciona o controle de estoque?",
      answer: "Você cadastra seus insumos, define quantidades mínimas e o sistema dá baixa automática a cada venda. Também avisa sobre validade e quando repor.",
    },
    {
      question: "Posso cancelar a qualquer momento?",
      answer: "Sim, sem multa e sem burocracia. Você pode cancelar diretamente pela plataforma quando quiser.",
    },
    {
      question: "Vocês oferecem suporte?",
      answer: "Sim. Todos os planos incluem suporte. No plano Profissional, o atendimento é prioritário. No plano Rede, você tem um gerente de conta dedicado.",
    },
  ];

  return (
    <section id="faq" className="py-24 md:py-32 bg-black">
      <div className="mx-auto max-w-3xl px-6">
        <ScrollReveal>
        <div className="text-center mb-16">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Perguntas Frequentes</p>
          <WordReveal as="h2" text="Tire suas dúvidas" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
        </div>
        </ScrollReveal>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <button
              key={i}
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="w-full text-left rounded-2xl border border-white/5 bg-[#0a0a0a]/50 hover:border-white/10 transition-all duration-300 overflow-hidden"
            >
              <div className="flex items-center justify-between p-6 gap-4">
                <span className="text-sm font-bold text-white">{faq.question}</span>
                <ChevronDown
                  size={18}
                  className={`text-zinc-500 shrink-0 transition-transform duration-300 ${openIndex === i ? "rotate-180 text-[#a3e635]" : ""}`}
                />
              </div>
              <div className={`overflow-hidden transition-all duration-300 ${openIndex === i ? "max-h-40 pb-6" : "max-h-0"}`}>
                <p className="text-sm text-zinc-400 leading-relaxed px-6">{faq.answer}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── CTA Final ─────────────────────────────────────────────────────────────────

function FinalCTA() {
  const navigate = useNavigate();
  return (
    <section className="py-20 md:py-32 px-6 bg-black">
      <ScrollReveal>
      <div className="mx-auto max-w-5xl">
        <div className="relative rounded-[3rem] border border-[#a3e635]/20 bg-[#0a0a0a] overflow-hidden p-12 md:p-20 text-center shadow-[0_0_80px_rgba(163,230,53,0.05)]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#a3e63515,transparent_70%)]" />
          <div className="relative z-10">
             <WordReveal as="h2" text="Pronto para organizar seu negócio?" className="text-3xl font-black tracking-tighter sm:text-5xl text-white mb-6" />
             <p className="text-base sm:text-lg text-zinc-400 font-medium max-w-2xl mx-auto mb-10">
               Comece agora e tenha o controle total da sua operação. 7 dias de garantia, cancele quando quiser.
             </p>
             <ButtonPremium size="lg" onClick={() => document.getElementById("planos")?.scrollIntoView({ behavior: "smooth" })} className="px-12 gap-2 whitespace-nowrap">
               Criar Minha Conta <ArrowRight size={20} />
             </ButtonPremium>
             <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600 mt-6">
               Cancele quando quiser, sem multa.
             </p>
          </div>
        </div>
      </div>
      </ScrollReveal>
    </section>
  );
}

// ── Rodapé ────────────────────────────────────────────────────────────────────

function Footer() {
  return (
    <footer className="bg-black pt-20 pb-12 px-6 border-t border-white/5">
      <div className="mx-auto max-w-7xl flex flex-col items-center text-center">
        <h2 className="text-6xl sm:text-[10rem] font-black text-white/[0.03] tracking-tighter leading-none select-none mb-16">VAIBLY</h2>

        <span className="text-2xl font-black tracking-tighter flex items-center gap-2 mb-4">
          <img src="/logo-vaibly.png" alt="Vaibly" className="w-6 h-6 object-contain" width={24} height={24} loading="lazy" />
          <span className="text-white">Vaibly</span>
        </span>

        <p className="text-sm font-medium text-zinc-500 leading-relaxed max-w-sm mb-8">
          Sistema de gestão para restaurantes, bares, lanchonetes e negócios de alimentação.
        </p>

        <div className="mb-8">
          <a href="https://wa.me/5515998175561" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-black text-[#a3e635] hover:text-[#b4f34d] transition-colors uppercase tracking-widest">
            Fale com o Suporte →
          </a>
        </div>

        <div className="w-full pt-8 border-t border-white/5 flex flex-col items-center gap-4">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700">
            &copy; {new Date().getFullYear()} Vaibly · Todos os direitos reservados
          </p>
        </div>
      </div>
    </footer>
  );
}

// ── Página ──────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="relative min-h-screen bg-black text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] overflow-x-hidden">
      
      <Navbar />
      <Hero />
      <BrandsMarquee />
      <SocialProof />
      <ProblemSolution />
      <FeaturesGrid />
      <HowItWorks />
      <MultiDevice />

      {/* ── Garantia 7 dias ── */}
      <section className="py-20 sm:py-28 px-6 bg-black relative overflow-hidden">
        <ScrollReveal>
        <div className="mx-auto max-w-4xl">
          <CardOS variant="green" className="p-8 sm:p-12 lg:p-16 text-center">
            <div className="flex flex-col items-center gap-6">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-zinc-950 flex items-center justify-center shadow-xl">
                <Check size={32} className="text-[#a3e635]" />
              </div>

              <h3 className="text-2xl sm:text-4xl lg:text-5xl font-black text-zinc-950 tracking-tighter leading-tight">
                7 dias de garantia total
              </h3>

              <p className="text-base sm:text-lg text-zinc-950/70 font-medium max-w-xl leading-relaxed">
                Independente do plano escolhido. Suporte 24h para qualquer dúvida ou problema. Se não ficar satisfeito,{" "}
                <span className="font-black text-zinc-950">100% do dinheiro devolvido</span>. Sem burocracia.
              </p>

              <div className="flex flex-wrap justify-center gap-4 mt-4">
                {[
                  { icon: HelpCircle, text: "Suporte 24 horas" },
                  { icon: DollarSign, text: "Reembolso integral" },
                  { icon: Zap, text: "Sem burocracia" },
                ].map((item) => (
                  <div key={item.text} className="flex items-center gap-2 bg-zinc-950/10 rounded-full px-5 py-2.5">
                    <item.icon size={16} className="text-zinc-950/60" />
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-950/80">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardOS>
        </div>
        </ScrollReveal>
      </section>

      <Pricing />
      <Testimonials />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}
