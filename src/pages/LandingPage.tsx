import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChefHat, BarChart3, Package, CreditCard, Users, MapPin,
  Star, Check, ArrowRight, Zap, TrendingUp,
  Menu, X, ClipboardList, Settings, Rocket, DollarSign,
  Lock, ChevronRight, PlayCircle,
  Receipt, BellRing, FileText, Boxes, Layers, Trash2,
  LayoutDashboard, Building2, Activity, Target,
  UtensilsCrossed
} from "lucide-react";

// ── Design System ─────────────────────────────────────────────────────────────

const GlassCard = ({ children, className = "", hoverEffect = true }) => (
  <div className={`
    relative rounded-[2.5rem] border border-white/5 bg-[#0a0a0a]/50 backdrop-blur-md overflow-hidden
    ${hoverEffect ? "transition-all duration-500 hover:border-[#a3e635]/30 hover:bg-[#0a0a0a]/80" : ""}
    ${className}
  `}>
    {children}
  </div>
);

const CardOS = ({ children, className = "", variant = "dark", onClick }) => {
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

const ButtonPremium = ({ children, variant = "primary", size = "default", className = "", ...props }) => {
  const base = "relative inline-flex items-center justify-center font-black transition-all duration-300 focus-visible:outline-none rounded-full overflow-hidden group tracking-tight";
  const sizes = { default: "h-12 px-8 text-sm", lg: "h-16 px-10 text-base", sm: "h-10 px-5 text-xs" };
  const variants = {
    primary: "bg-[#a3e635] text-black hover:bg-[#b4f34d] shadow-[0_0_40px_rgba(163,230,53,0.3)] hover:-translate-y-1",
    outline: "border border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-md hover:border-white/20",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

const SwitchOS = ({ checked, onCheckedChange }) => (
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

  const links = ["Recursos", "Vantagens", "Planos", "Depoimentos"];

  return (
    <nav className="fixed top-6 inset-x-0 z-50 px-4 sm:px-6 flex justify-center">
      <div className={`flex w-full max-w-5xl items-center justify-between px-6 py-3 rounded-full border transition-all duration-500 ${scrolled ? "bg-black/60 backdrop-blur-2xl border-white/10 shadow-2xl" : "bg-white/[0.03] backdrop-blur-md border-white/5"}`}>
        <span className="text-xl font-black tracking-tighter flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#a3e635] flex items-center justify-center shadow-[0_0_15px_rgba(163,230,53,0.4)]">
            <Zap size={14} className="text-black fill-black" />
          </div>
          <span className="text-white">Vaibly</span>
        </span>

        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase()}`} className="text-[10px] font-black text-zinc-400 hover:text-white transition-colors uppercase tracking-[0.2em]">
              {l}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ButtonPremium variant="ghost" size="sm" onClick={() => navigate("/login")} className="hidden sm:flex border-none text-zinc-300 px-4">
            Entrar
          </ButtonPremium>
          <ButtonPremium size="sm" className="bg-[#a3e635] text-black px-6">
            Criar Conta
          </ButtonPremium>
          <button className="md:hidden text-white ml-2" onClick={() => setOpen(!open)}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden absolute top-20 left-0 right-0 p-6 bg-black/95 backdrop-blur-3xl border border-white/10 rounded-[2rem] space-y-6 mx-4 text-center shadow-2xl">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase()}`} className="block text-xs font-bold text-zinc-400 uppercase tracking-widest" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          <ButtonPremium className="w-full" onClick={() => navigate("/cadastro")}>Começar Agora</ButtonPremium>
        </div>
      )}
    </nav>
  );
}

// ── Hero ──────────────────────────────────────────────────────────────────────

function Hero() {
  const navigate = useNavigate();
  return (
    <section className="relative pt-36 sm:pt-48 pb-20 md:pt-60 md:pb-40 overflow-hidden bg-black flex flex-col items-center min-h-screen px-6">
      {/* Background */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40 overflow-hidden">
        <div
          className="w-full h-full bg-cover bg-center grayscale mix-blend-overlay scale-110"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1550966841-3ee390457e72?q=80&w=2070&auto=format&fit=crop")' }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/80 to-[#0a0a0a]" />
      </div>

      {/* Arco SVG */}
      <div className="absolute top-[12%] sm:top-[15%] left-1/2 -translate-x-1/2 w-full max-w-5xl z-10 pointer-events-none overflow-visible">
        <svg viewBox="0 0 1000 400" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full opacity-50 sm:opacity-70 filter blur-[0.5px]">
          <path d="M50 350C50 150 300 50 500 50C700 50 950 150 950 350" stroke="url(#glowGradient)" strokeWidth="4" strokeLinecap="round" />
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
        <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-[#a3e635] mb-8 sm:mb-12 backdrop-blur-md">
          Plataforma completa para food service
        </div>

        <h1 className="text-[2.6rem] leading-[0.95] sm:text-7xl md:text-8xl lg:text-9xl font-black tracking-tighter text-white max-w-5xl mb-8 sm:mb-10">
          Gerencie seu negócio.<br />
          <span className="text-transparent bg-clip-text bg-gradient-to-b from-[#a3e635] to-emerald-700">Aumente o Lucro Real.</span>
        </h1>

        <p className="max-w-2xl text-zinc-400 text-sm md:text-lg font-medium leading-relaxed mb-12 px-4">
          Comandas, estoque, financeiro e relatórios em uma só plataforma. Simplifique a operação e maximize seus resultados.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 mb-24 w-full sm:w-auto px-6 sm:px-0">
          <ButtonPremium size="lg" onClick={() => navigate("/cadastro")} className="w-full sm:w-auto sm:px-12 group">
            Começar Gratuitamente
            <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
          </ButtonPremium>
          <ButtonPremium variant="outline" size="lg" className="w-full sm:w-auto sm:px-12 gap-2 border-white/10">
            <PlayCircle size={20} /> Ver Demonstração
          </ButtonPremium>
        </div>

        {/* Dashboard Mockup */}
        <div className="w-full max-w-5xl mx-auto rounded-t-[2rem] sm:rounded-t-[3.5rem] border-x border-t border-white/10 bg-[#0a0a0a] p-2 sm:p-3 shadow-[0_0_100px_rgba(163,230,53,0.05)]">
          <div className="rounded-t-[1.6rem] sm:rounded-t-[2.8rem] bg-[#111] border border-white/5 min-h-[350px] sm:h-[500px] flex flex-col overflow-hidden">
            <div className="flex items-center gap-3 px-6 sm:px-10 py-4 sm:py-6 border-b border-white/5 bg-black/40">
              <div className="flex gap-2.5 shrink-0">
                <div className="w-3 h-3 rounded-full bg-white/10" />
                <div className="w-3 h-3 rounded-full bg-white/10" />
                <div className="w-3 h-3 rounded-full bg-white/10" />
              </div>
              <div className="flex-1 max-w-sm mx-auto h-7 rounded-lg bg-white/5 border border-white/5 flex items-center justify-center px-4 gap-2">
                <Lock size={12} className="text-zinc-600" />
                <span className="text-[10px] text-zinc-500 font-mono uppercase tracking-widest truncate">app.vaibly.com/dashboard</span>
              </div>
            </div>

            <div className="flex-1 p-6 sm:p-10 bg-[#0a0a0a] overflow-y-auto">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 h-full">
                <div className="md:col-span-1 bg-[#a3e635] rounded-[2rem] p-6 flex flex-col justify-between">
                  <div>
                    <div className="w-12 h-12 bg-black/10 rounded-full flex items-center justify-center mb-4">
                      <DollarSign className="text-zinc-900" size={24} />
                    </div>
                    <p className="text-xs font-black text-zinc-900 uppercase tracking-widest mb-1">Faturamento</p>
                    <p className="text-4xl font-black text-zinc-950 tracking-tighter leading-none">R$ 318,6K</p>
                  </div>
                  <div className="bg-black/10 rounded-2xl p-4 mt-8">
                    <p className="text-[10px] font-black text-zinc-900 uppercase tracking-widest mb-1">Lucro Líquido</p>
                    <p className="text-xl font-black text-zinc-900">R$ 196,5K</p>
                  </div>
                </div>

                <div className="md:col-span-2 bg-[#141414] border border-white/5 rounded-[2rem] p-6 flex flex-col">
                  <div className="flex justify-between items-center mb-8">
                    <h4 className="text-white font-black text-lg tracking-tight">Fluxo Mensal</h4>
                    <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Fevereiro</span>
                  </div>
                  <div className="flex-1 flex items-end gap-1 sm:gap-2">
                    {[40, 70, 45, 90, 65, 80, 50, 100, 30, 45, 60, 55, 75, 40].map((h, i) => (
                      <div key={i} className="flex-1 bg-white/[0.03] rounded-t-lg relative overflow-hidden h-32 sm:h-48">
                        <div className="absolute bottom-0 w-full bg-gradient-to-t from-[#a3e635] to-[#a3e635]/40" style={{ height: `${h}%` }} />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-1 flex flex-col gap-4">
                  <div className="flex-1 bg-white rounded-[2rem] p-6 text-zinc-950 flex flex-col justify-between">
                    <div className="w-8 h-8 bg-zinc-100 rounded-full flex items-center justify-center">
                      <UtensilsCrossed size={16} />
                    </div>
                    <div>
                      <p className="text-3xl font-black tracking-tighter">132</p>
                      <p className="text-[9px] font-black uppercase tracking-widest opacity-60">Vendas Totais</p>
                    </div>
                  </div>
                  <div className="flex-1 bg-[#141414] border border-white/5 rounded-[2rem] p-6 flex flex-col justify-between">
                    <div className="w-8 h-8 bg-white/5 rounded-full flex items-center justify-center text-zinc-500">
                      <Users size={16} />
                    </div>
                    <div>
                      <p className="text-2xl font-black tracking-tighter text-white">R$ 86,50</p>
                      <p className="text-[9px] font-black uppercase tracking-widest text-zinc-500">Ticket Médio</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Brands Marquee ────────────────────────────────────────────────────────────

function BrandsMarquee() {
  const brands = ["BURGER KINGDOM", "MAMA'S PIZZA", "THE STEAKHOUSE", "VEGAN GARDEN", "SUSHI ZEN", "GRILL MASTER"];
  return (
    <div className="border-y border-white/5 bg-black py-20 relative overflow-hidden">
      <style>{`
        @keyframes marquee { 0% { transform: translateX(0%); } 100% { transform: translateX(-100%); } }
        .animate-marquee { display: flex; min-width: 100%; animation: marquee 35s linear infinite; }
      `}</style>
      <div className="absolute inset-y-0 left-0 w-20 sm:w-64 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
      <div className="absolute inset-y-0 right-0 w-20 sm:w-64 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />
      <div className="max-w-7xl mx-auto px-6">
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700 mb-14 text-center">Dominando o Mercado com 500+ Unidades</p>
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
    { value: "500+", label: "Estabelecimentos" },
    { value: "1.2M+", label: "Comandas processadas" },
    { value: "4.9", label: "Avaliação média", icon: <Star size={16} className="text-[#a3e635] fill-[#a3e635]" /> },
    { value: "99.9%", label: "Uptime garantido" },
  ];

  return (
    <section className="border-y border-white/5 bg-[#141414]/50 py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="text-3xl font-extrabold text-white tracking-tight md:text-4xl">{s.value}</span>
                {s.icon}
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Problem → Solution ────────────────────────────────────────────────────────

function ProblemSolution() {
  const items = [
    {
      problem: "Controle manual de pedidos gera erros e atrasos na cozinha.",
      solution: "Comandas digitais em tempo real com envio direto para produção, eliminando falhas de comunicação.",
    },
    {
      problem: "Estoque descontrolado causa desperdício e falta de insumos.",
      solution: "Gestão automática de insumos com alertas de validade, projeção de consumo e rastreabilidade por lotes.",
    },
    {
      problem: "Falta de visibilidade financeira impede o crescimento do negócio.",
      solution: "Dashboard gerencial com lucro líquido, ticket médio, metas e relatórios detalhados por período.",
    },
  ];

  return (
    <section id="vantagens" className="py-24 md:py-32 bg-black">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Problema e Solução</p>
          <h2 className="text-4xl sm:text-6xl font-black tracking-tighter text-white">
            Chega de improvisar<br />a gestão do negócio
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {items.map((item, i) => (
            <GlassCard key={i} className="p-10 group hover:border-[#a3e635]/30">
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
      cat: "Módulo de Operação",
      features: [
        { title: "Smart Orders", desc: "Comandas digitais com divisão de pagamentos, envio instantâneo e adicionais configuráveis.", icon: Receipt },
        { title: "Kitchen Display (KDS)", desc: "Tela de produção real-time. Elimine papéis e reduza o tempo de saída dos pratos.", icon: ChefHat },
        { title: "Central de Balcão", desc: "Visualização e gestão unificada de pedidos pendentes para entrega ou retirada.", icon: BellRing },
        { title: "Caixa Blindado", desc: "Abertura e fechamento cego com controle rigoroso de valores e métricas de quebra.", icon: DollarSign },
      ],
    },
    {
      cat: "Engenharia de Cardápio",
      features: [
        { title: "Fichas Técnicas", desc: "Custo automático por prato baseado em insumos. Lucro real por item.", icon: FileText },
        { title: "Predictive Inventory", desc: "Controle de estoque, lotes e validade. Saiba exatamente o que comprar e quando.", icon: Boxes },
        { title: "Cálculo de Preparos", desc: "Receitas compostas que dão baixa automática no estoque de insumos base.", icon: Layers },
        { title: "Registro de Perdas", desc: "Identifique furos na operação e reduza o desperdício de forma granular.", icon: Trash2 },
      ],
    },
    {
      cat: "Financial Intelligence",
      features: [
        { title: "Dashboard CEO", desc: "Visão 360º: lucro líquido, ticket médio, horários de pico e produtos campeões.", icon: LayoutDashboard },
        { title: "Painel Consolidado", desc: "Gestão multi-unidade. Controle 1 ou 100 lojas de forma centralizada.", icon: Building2 },
        { title: "Controle de Gastos", desc: "Gestão de despesas fixas e variáveis com histórico de ciclos mensais.", icon: Activity },
        { title: "Metas e Projeções", desc: "Defina objetivos financeiros e acompanhe o progresso em tempo real.", icon: Target },
      ],
    },
  ];

  return (
    <section id="recursos" className="py-24 sm:py-40 bg-black relative px-6">
      <div className="mx-auto max-w-7xl">
        <div className="text-center mb-32 max-w-3xl mx-auto">
          <p className="text-[11px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-6">Plataforma All-in-One</p>
          <h2 className="text-4xl sm:text-7xl font-black text-white tracking-tighter leading-none">
            Operação de elite.<br className="hidden sm:block" /> Gestão de dados.
          </h2>
        </div>

        <div className="space-y-40">
          {sections.map((section, idx) => (
            <div key={idx}>
              <div className="flex items-center gap-6 mb-16">
                <h3 className="text-xs font-black text-white uppercase tracking-[0.5em] px-8 py-3 border border-white/10 rounded-full bg-white/[0.02]">
                  {section.cat}
                </h3>
                <div className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
              </div>
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                {section.features.map((f, i) => (
                  <GlassCard key={i} className="p-10 group h-full hover:border-[#a3e635]/30">
                    <div className="mb-10 flex h-16 w-16 items-center justify-center rounded-[1.5rem] bg-white/[0.03] border border-white/10 group-hover:bg-[#a3e635] group-hover:text-black transition-all duration-500">
                      <f.icon size={28} />
                    </div>
                    <h3 className="text-xl font-black text-white mb-4 tracking-tight group-hover:text-[#a3e635] transition-colors">{f.title}</h3>
                    <p className="text-sm font-medium text-zinc-500 leading-relaxed group-hover:text-zinc-400 transition-colors">{f.desc}</p>
                  </GlassCard>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── How It Works ──────────────────────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    { icon: Users, num: "01", title: "Crie sua conta", desc: "Cadastro rápido e gratuito. Em menos de 2 minutos você já está dentro." },
    { icon: Settings, num: "02", title: "Configure sua operação", desc: "Monte seu cardápio, cadastre insumos e personalize seu caixa." },
    { icon: Rocket, num: "03", title: "Cresça com dados", desc: "Acompanhe métricas, otimize processos e escale suas unidades." },
  ];

  return (
    <section className="py-24 md:py-32 bg-black relative">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Onboarding Rápido</p>
          <h2 className="text-4xl sm:text-6xl font-black tracking-tighter text-white">
            Três passos para transformar sua operação
          </h2>
        </div>

        <div className="grid gap-12 md:grid-cols-3 relative">
          {steps.map((s, i) => (
            <div key={i} className="relative text-center z-10">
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
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Pricing ───────────────────────────────────────────────────────────────────

function Pricing() {
  const [annual, setAnnual] = useState(true);
  const plans = [
    {
      name: "Starter",
      desc: "Para quem está começando.",
      price: annual ? 97 : 127,
      features: ["1 unidade", "Até 300 comandas/mês", "Gestão de cardápio", "Caixa básico", "Relatório de vendas", "Suporte por e-mail"],
      cta: "Começar Agora",
      highlight: false,
    },
    {
      name: "Pro",
      desc: "Para negócios em crescimento.",
      price: annual ? 197 : 247,
      features: ["Até 3 unidades", "Comandas ilimitadas", "Estoque e insumos", "Dashboard gerencial", "Cozinha e balcão digital", "Suporte prioritário"],
      cta: "Escolher Pro",
      highlight: true,
    },
    {
      name: "Enterprise",
      desc: "Para redes e franquias.",
      price: null,
      features: ["Unidades ilimitadas", "Dashboard consolidado", "API e integrações", "Metas financeiras", "Onboarding dedicado", "SLA garantido"],
      cta: "Falar com Vendas",
      highlight: false,
    },
  ];

  return (
    <section id="planos" className="py-24 sm:py-40 bg-black relative px-6 overflow-hidden border-y border-white/5">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full bg-[radial-gradient(circle_at_center,#a3e63505_0%,transparent_70%)] pointer-events-none" />

      <div className="mx-auto max-w-7xl text-center relative z-10">
        <div className="mb-24">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Investimento Transparente</p>
          <h2 className="text-4xl sm:text-7xl font-black text-white tracking-tighter mb-12">Planos que Escalam.</h2>
          <div className="inline-flex items-center gap-4 rounded-full border border-white/10 bg-black/50 p-2 pl-6 pr-2">
            <span className={`text-[10px] font-black uppercase tracking-widest ${!annual ? "text-white" : "text-zinc-600"}`}>Mensal</span>
            <SwitchOS checked={annual} onCheckedChange={setAnnual} />
            <span className={`text-[10px] font-black uppercase tracking-widest flex items-center gap-2 ${annual ? "text-white" : "text-zinc-600"}`}>
              Anual <span className="bg-[#a3e635] text-black px-3 py-1 rounded-full font-black text-[9px]">-20%</span>
            </span>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-3 max-w-6xl mx-auto items-stretch">
          {plans.map((plan) => (
            <GlassCard
              key={plan.name}
              className={`p-10 sm:p-14 text-left flex flex-col ${plan.highlight ? "border-[#a3e635]/40 bg-black shadow-[0_0_80px_rgba(163,230,53,0.15)] lg:scale-105 z-10" : "opacity-80"}`}
            >
              {plan.highlight && (
                <div className="absolute top-0 left-0 w-full py-2 bg-[#a3e635] text-black text-[10px] font-black uppercase tracking-[0.3em] text-center">
                  Mais Escolhido
                </div>
              )}
              <div className={plan.highlight ? "mt-6" : ""}>
                <h3 className="text-xs font-black text-[#a3e635] uppercase tracking-[0.3em] mb-6">{plan.name}</h3>
                <div className="flex items-baseline gap-1 mb-4">
                  {plan.price ? (
                    <>
                      <span className="text-5xl sm:text-6xl font-black text-white tracking-tighter">R${plan.price}</span>
                      <span className="text-zinc-500 text-[10px] font-black uppercase tracking-widest ml-1">/mês</span>
                    </>
                  ) : (
                    <span className="text-4xl font-black text-white tracking-tighter">Sob consulta</span>
                  )}
                </div>
                <p className="text-xs font-medium text-zinc-400 mb-10 pb-10 border-b border-white/5 leading-relaxed">{plan.desc}</p>
              </div>

              <ul className="space-y-5 mb-12 flex-grow">
                {plan.features.map((f) => (
                  <li key={f} className="text-sm font-bold text-zinc-300 flex items-center gap-4">
                    <div className="w-5 h-5 rounded-full bg-[#a3e635]/10 flex items-center justify-center shrink-0">
                      <Check size={12} className="text-[#a3e635]" />
                    </div>
                    {f}
                  </li>
                ))}
              </ul>

              <ButtonPremium
                variant={plan.highlight ? "primary" : "outline"}
                className="w-full h-14 text-xs uppercase tracking-[0.2em]"
              >
                {plan.cta}
              </ButtonPremium>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Testimonials ──────────────────────────────────────────────────────────────

function Testimonials() {
  const testimonials = [
    {
      name: "Marcos Oliveira",
      role: "Dono",
      place: "Espetaria do Marcos",
      text: "Reduzi 40% do desperdício com o controle de estoque. Hoje sei exatamente o que comprar e quando.",
    },
    {
      name: "Camila Santos",
      role: "Gerente",
      place: "Café Aroma",
      text: "A tela da cozinha acabou com os erros de pedido. Minha equipe é mais ágil e os clientes mais satisfeitos.",
    },
    {
      name: "Rafael Lima",
      role: "Sócio",
      place: "Burger House (3 unidades)",
      text: "O dashboard consolidado me dá visão total das três lojas. Tomei decisões melhores desde o primeiro mês.",
    },
  ];

  return (
    <section id="depoimentos" className="py-24 md:py-32 bg-black">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">A Voz da Experiência</p>
          <h2 className="text-4xl sm:text-6xl font-black tracking-tighter text-white">
            Quem usa, recomenda
          </h2>
        </div>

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

// ── Final CTA ─────────────────────────────────────────────────────────────────

function FinalCTA() {
  const navigate = useNavigate();
  return (
    <section className="py-20 md:py-32 px-6 bg-black">
      <div className="mx-auto max-w-5xl">
        <div className="relative rounded-[3rem] border border-[#a3e635]/20 bg-[#0a0a0a] overflow-hidden p-12 md:p-20 text-center shadow-[0_0_80px_rgba(163,230,53,0.05)]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#a3e63515,transparent_70%)]" />
          <div className="relative z-10">
            <h2 className="text-4xl font-black tracking-tighter md:text-6xl text-white mb-6">
              Pronto para transformar seu negócio?
            </h2>
            <p className="text-lg text-zinc-400 font-medium max-w-2xl mx-auto mb-10">
              Comece agora mesmo gratuitamente. Sem cartão de crédito, sem compromisso, suporte total da nossa equipe.
            </p>
            <ButtonPremium size="lg" onClick={() => navigate("/cadastro")} className="px-12 gap-2">
              Criar Conta Gratuita <ArrowRight size={20} />
            </ButtonPremium>
            <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600 mt-6">
              Cancelamento livre a qualquer momento.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Footer ────────────────────────────────────────────────────────────────────

function Footer() {
  const cols = [
    { title: "Produto", links: ["Funcionalidades", "Planos e Preços", "App Cozinha (KDS)", "Integrações"] },
    { title: "Empresa", links: ["Sobre nós", "Blog", "Carreiras", "Contato"] },
    { title: "Suporte", links: ["Central de Ajuda", "Documentação", "Status do Sistema", "Comunidade"] },
    { title: "Legal", links: ["Termos de Uso", "Privacidade", "Cookies", "LGPD"] },
  ];

  return (
    <footer className="bg-black pt-40 pb-12 px-6 border-t border-white/5">
      <div className="mx-auto max-w-7xl">
        <h2 className="text-6xl sm:text-[10rem] font-black text-white/[0.03] tracking-tighter leading-none select-none mb-20 text-center">VAIBLY</h2>

        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-6 lg:gap-8 mb-16">
          <div className="lg:col-span-2">
            <span className="text-2xl font-black tracking-tighter flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-lg bg-[#a3e635] flex items-center justify-center">
                <Zap size={14} className="text-black fill-black" />
              </div>
              <span className="text-white">Vaibly</span>
            </span>
            <p className="text-sm font-medium text-zinc-500 leading-relaxed max-w-xs">
              Gestão inteligente para restaurantes, cafés e negócios food service modernos.
            </p>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-black text-white uppercase tracking-widest mb-6">{col.title}</p>
              <ul className="space-y-4">
                {col.links.map((l) => (
                  <li key={l}>
                    <a href="#" className="text-sm font-medium text-zinc-400 hover:text-[#a3e635] transition-colors">{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-6">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700">
            &copy; {new Date().getFullYear()} Vaibly Inc. · Software Operativo de Elite
          </p>
          <div className="flex gap-8">
            {["LinkedIn", "Instagram", "YouTube"].map((s) => (
              <a key={s} href="#" className="text-[10px] font-black uppercase tracking-widest text-zinc-500 hover:text-white transition-colors">{s}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-black text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] overflow-x-hidden">
      <Navbar />
      <Hero />
      <BrandsMarquee />
      <SocialProof />
      <ProblemSolution />
      <FeaturesGrid />
      <HowItWorks />
      <Pricing />
      <Testimonials />
      <FinalCTA />
      <Footer />
    </div>
  );
}
