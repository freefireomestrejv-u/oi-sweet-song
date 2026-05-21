import React, { useState, useEffect, useRef, useCallback } from "react";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import dashboardReal from "@/assets/dashboard-real.png";
import logoVaibly from "@/assets/logo-vaibly.png";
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
  UtensilsCrossed, HelpCircle, Monitor, Tablet, Smartphone,
  ShieldCheck, Clock, PieChart, Calculator, Eye, Megaphone
} from "lucide-react";
import { toast } from "sonner";

// ── Design System ─────────────────────────────────────────────────────────────

const GlassCard = ({ children, className = "", hoverEffect = true }: { children: React.ReactNode; className?: string; hoverEffect?: boolean }) => (
  <div className={`
    relative rounded-[2.5rem] border border-zinc-200 bg-white shadow-sm overflow-hidden
    ${hoverEffect ? "transition-all duration-500 hover:border-orange-400/40 hover:shadow-md" : ""}
    ${className}
  `}>
    {children}
  </div>
);

const ButtonPremium = ({ children, variant = "primary", size = "default", className = "", ...props }: any) => {
  const base = "relative inline-flex items-center justify-center font-black transition-all duration-300 focus-visible:outline-none rounded-full overflow-hidden group tracking-tight";
  const sizes: Record<string, string> = { default: "h-12 px-8 text-sm", lg: "h-14 px-10 text-base", sm: "h-10 px-5 text-xs" };
  const variants: Record<string, string> = {
    primary: "bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-400 hover:to-amber-400 shadow-[0_0_40px_rgba(249,115,22,0.3)] hover:-translate-y-1",
    outline: "border border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 backdrop-blur-md hover:border-zinc-400",
    ghost: "text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_3s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent will-change-transform" />
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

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
    { label: "O que é", href: "#oque" },
    { label: "Funcionalidades", href: "#recursos" },
    { label: "Como funciona", href: "#como-funciona" },
    { label: "Preço", href: "#preco" },
    { label: "Dúvidas", href: "#faq" },
  ];

  return (
    <nav className="fixed top-6 inset-x-0 z-50 px-4 sm:px-6 flex justify-center">
      <div className={`flex w-full max-w-5xl items-center justify-between px-6 py-3 rounded-full border transition-all duration-500 ${scrolled ? "bg-white/80 backdrop-blur-2xl border-zinc-200 shadow-lg" : "bg-white/60 backdrop-blur-md border-zinc-200/50"}`}>
        <span className="flex items-center">
          <img src={logoVaibly} alt="Vaibly" className="w-8 h-8 object-contain" width={32} height={32} loading="eager" />
        </span>

        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="text-[10px] font-black text-zinc-500 hover:text-zinc-900 transition-colors uppercase tracking-[0.2em]">
              {l.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ButtonPremium variant="outline" size="sm" onClick={() => navigate("/login")} className="px-5">
            Entrar
          </ButtonPremium>
          <ButtonPremium size="sm" onClick={() => document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" })} className="px-5">
            Começar
          </ButtonPremium>
          <button className="md:hidden text-zinc-700 ml-2" onClick={() => setOpen(!open)} aria-label={open ? "Fechar menu" : "Abrir menu"}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden absolute top-20 left-0 right-0 p-6 bg-white/95 backdrop-blur-3xl border border-zinc-200 rounded-[2rem] space-y-6 mx-4 text-center shadow-2xl">
          {links.map((l) => (
            <a key={l.label} href={l.href} className="block text-xs font-bold text-zinc-600 uppercase tracking-widest" onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <ButtonPremium variant="outline" className="w-full mb-3" onClick={() => { setOpen(false); navigate("/login"); }}>Entrar</ButtonPremium>
          <ButtonPremium className="w-full" onClick={() => { setOpen(false); document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" }); }}>Começar</ButtonPremium>
        </div>
      )}
    </nav>
  );
}

// ── Hero ──────────────────────────────────────────────────────────────────────

function Hero() {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  return (
    <section className="relative pt-48 sm:pt-48 pb-20 md:pt-52 md:pb-40 overflow-hidden bg-white flex flex-col items-center min-h-screen px-6">

      <div className="absolute top-[18%] sm:top-[20%] left-1/2 -translate-x-1/2 w-full max-w-5xl z-10 pointer-events-none overflow-visible">
        <svg viewBox="0 0 1000 400" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full opacity-50 sm:opacity-70 filter blur-[0.5px]">
          <style>{`
            @keyframes drawArc { 0% { stroke-dashoffset: 1600; } 100% { stroke-dashoffset: 0; } }
            .arc-path { stroke-dasharray: 1600; stroke-dashoffset: 1600; animation: drawArc 2s ease-out 0.3s forwards; }
          `}</style>
          <path className="arc-path" d="M50 350C50 150 300 50 500 50C700 50 950 150 950 350" stroke="url(#glowGradient)" strokeWidth="4" strokeLinecap="round" />
          <defs>
            <linearGradient id="glowGradient" x1="500" y1="50" x2="500" y2="350" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f97316" />
              <stop offset="1" stopColor="#f97316" stopOpacity="0" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="relative mx-auto max-w-5xl text-center z-20 flex flex-col items-center w-full">
        <ScrollReveal>
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-4 py-2 text-[10px] font-black uppercase tracking-[0.2em] text-orange-500 mb-6 sm:mb-8 backdrop-blur-md">
            Sistema completo de gestão para alimentação
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <WordReveal
            as="h1"
            text="Pare de perder dinheiro por falta de controle no seu negócio"
            className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tighter text-zinc-900 max-w-5xl mb-6 sm:mb-8 leading-[1.1]"
          />
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
          <p className="max-w-2xl text-zinc-500 text-sm md:text-lg font-medium leading-relaxed mb-10 px-4">
            Comandas, estoque, gastos, caixa, relatórios e cardápio digital — tudo em um só lugar,
            por apenas <strong className="text-orange-500">R$ 47/mês</strong>. Feito para quem trabalha com alimentação
            e quer ter clareza total sobre o negócio.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.3}>
          <div className="flex flex-col sm:flex-row gap-4 mb-20 w-full sm:w-auto px-6 sm:px-0">
            <a href="https://wa.me/5515998175561?text=Ol%C3%A1%2C%20quero%20come%C3%A7ar%20a%20usar%20o%20Vaibly!" target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
              <ButtonPremium size="lg" className="w-full sm:w-auto sm:px-12 group">
                Falar com suporte
                <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
              </ButtonPremium>
            </a>
            <ButtonPremium variant="outline" size="lg" onClick={() => document.getElementById("recursos")?.scrollIntoView({ behavior: "smooth" })} className="w-full sm:w-auto sm:px-12 gap-2 border-white/10">
              <PlayCircle size={20} /> Ver tudo que está incluso
            </ButtonPremium>
          </div>
        </ScrollReveal>

        <div className="w-full max-w-5xl mx-auto relative cursor-pointer group" onClick={() => setLightboxOpen(true)}>
          <div className="absolute -inset-4 rounded-t-[3rem] sm:rounded-t-[4.5rem] pointer-events-none z-0">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80%] h-[120px] bg-orange-500/[0.05] blur-[80px] rounded-full" />
          </div>
          <div className="absolute inset-0 z-20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-black/20 rounded-t-[2rem] sm:rounded-t-[3.5rem]">
            <div className="bg-white/90 backdrop-blur-sm rounded-full px-6 py-3 flex items-center gap-2 border border-zinc-200 shadow-lg">
              <Zap size={16} className="text-orange-500" />
              <span className="text-xs font-black text-zinc-800 uppercase tracking-widest">Clique para expandir</span>
            </div>
          </div>
          <div className="relative z-[1] rounded-t-[2rem] sm:rounded-t-[3.5rem] overflow-hidden bg-zinc-100 shadow-xl border border-zinc-200">
            <div className="flex items-center gap-3 px-6 sm:px-10 py-4 sm:py-5 border-b border-zinc-200 bg-zinc-50">
              <div className="flex gap-2.5 shrink-0">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
              </div>
              <div className="flex-1 max-w-sm mx-auto h-7 rounded-lg bg-zinc-100 border border-zinc-200 flex items-center justify-center px-4 gap-2">
                <Lock size={12} className="text-zinc-400" />
                <span className="text-[10px] text-zinc-400 font-mono uppercase tracking-widest truncate">vaibly.com.br/dashboard</span>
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

      {lightboxOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 sm:p-8 cursor-pointer" onClick={() => setLightboxOpen(false)}>
          <button className="absolute top-6 right-6 text-white/60 hover:text-white transition-colors z-10" onClick={() => setLightboxOpen(false)} aria-label="Fechar imagem">
            <X size={32} />
          </button>
          <img src={dashboardReal} alt="Dashboard real do Vaibly - expandido" className="max-w-full max-h-full rounded-2xl shadow-2xl border border-zinc-200 object-contain cursor-default" onClick={(e) => e.stopPropagation()} width={1366} height={768} loading="lazy" />
        </div>
      )}
    </section>
  );
}

// ── Social Proof ──────────────────────────────────────────────────────────────

function SocialProof() {
  const stats = [
    { num: 500, suffix: "+", label: "Negócios ativos" },
    { num: 1.2, suffix: "M+", decimals: 1, label: "Pedidos processados" },
    { num: 4.9, suffix: "", decimals: 1, label: "Nota dos clientes", icon: <Star size={16} className="text-orange-400 fill-orange-400" /> },
    { num: 99.9, suffix: "%", decimals: 1, label: "Disponibilidade" },
  ];

  return (
    <section className="relative border-y border-zinc-100 bg-zinc-50/50 py-16 overflow-hidden">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <ScrollReveal key={s.label} delay={i * 0.1}>
              <div className="text-center">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <AnimatedCounter value={s.num} suffix={s.suffix} decimals={s.decimals || 0} className="text-3xl font-extrabold text-zinc-900 tracking-tight md:text-4xl" />
                  {s.icon}
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-400">{s.label}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── O que é o Vaibly ──────────────────────────────────────────────────────────

function WhatIsVaibly() {
  return (
    <section id="oque" className="py-24 md:py-32 bg-white">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Entenda em 1 minuto</p>
            <WordReveal as="h2" text="O que é o Vaibly e por que ele existe?" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900 mb-6" />
            <p className="text-sm sm:text-base text-zinc-500 font-medium max-w-3xl mx-auto leading-relaxed">
              O Vaibly é um <strong className="text-zinc-800">sistema de gestão feito exclusivamente para quem trabalha com alimentação</strong> — restaurantes, lanchonetes, bares, cafeterias, food trucks, docerias, quiosques e qualquer outro negócio do ramo. Ele reúne tudo que você precisa para <strong className="text-zinc-800">controlar pedidos, estoque, gastos, caixa e vendas</strong> em um único painel, acessível do celular, tablet ou computador.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: X, iconBg: "bg-red-500/10 border-red-500/20", iconColor: "text-red-400",
              title: "Sem o Vaibly",
              points: ["Pedidos anotados em papel, gerando confusão", "Sem saber se deu lucro ou prejuízo no mês", "Estoque descontrolado — insumo acaba na hora do rush", "Gastos misturados com conta pessoal"],
            },
            {
              icon: Check, iconBg: "bg-orange-500/10 border-orange-500/20", iconColor: "text-orange-400",
              title: "Com o Vaibly",
              points: ["Pedidos digitais direto para a cozinha", "Dashboard mostrando faturamento e lucro real", "Estoque com alerta automático de nível baixo", "Gastos organizados com histórico e notas"],
            },
            {
              icon: Zap, iconBg: "bg-orange-500/10 border-orange-500/20", iconColor: "text-orange-400",
              title: "O resultado",
              points: ["Menos desperdício e mais controle", "Decisões baseadas em dados, não em achismo", "Equipe mais produtiva e organizada", "Mais lucro com a mesma operação"],
            },
          ].map((card, i) => (
            <ScrollReveal key={i} delay={i * 0.1}>
              <GlassCard className="p-10 h-full">
              <div className={`mb-6 flex h-12 w-12 items-center justify-center rounded-2xl border ${card.iconBg}`}>
                  <card.icon size={20} className={card.iconColor} />
                </div>
                <h3 className="text-lg font-black text-zinc-900 mb-5 tracking-tight">{card.title}</h3>
                <ul className="space-y-3">
                  {card.points.map((p, j) => (
                    <li key={j} className="text-sm font-medium text-zinc-500 flex items-start gap-2.5">
                      <div className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${i === 0 ? "bg-red-400/50" : "bg-orange-500/50"}`} />
                      {p}
                    </li>
                  ))}
                </ul>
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
  const features = [
    {
      icon: Receipt, title: "Comandas Digitais",
      desc: "Crie o pedido do cliente na tela, escolha os itens do cardápio, adicione observações e envie direto para a cozinha — tudo digital, sem papel e sem confusão. Funciona para mesa, balcão ou delivery.",
    },
    {
      icon: DollarSign, title: "Controle de Caixa",
      desc: "Abra e feche o caixa do dia com controle de troco inicial, formas de pagamento (dinheiro, cartão, PIX) e relatório automático. Nada de conta na calculadora ou caderninho.",
    },
    {
      icon: UtensilsCrossed, title: "Cardápio Digital",
      desc: "Crie uma página online com a sua marca onde seus clientes veem o cardápio completo pelo celular, com fotos, preços e categorias. Gere um QR Code e coloque nas mesas. Incluso no plano!",
    },
    {
      icon: LayoutDashboard, title: "Dashboard de Vendas",
      desc: "Veja quanto você vendeu hoje, ontem, esta semana ou este mês. O painel mostra o faturamento, o lucro, os produtos mais vendidos e os horários de pico — tudo em gráficos simples.",
    },
    {
      icon: Activity, title: "Gestão de Gastos",
      desc: "Organize todos os gastos do seu negócio: aluguel, salários, compras, manutenção. Separe gastos mensais fixos de gastos do dia a dia. Controle notas fiscais e defina seu regime tributário.",
    },
    {
      icon: PieChart, title: "Relatórios de Faturamento",
      desc: "Saiba exatamente quanto entrou por forma de pagamento, quais atendentes venderam mais e quais produtos são os campeões. Exporte em PDF para o contador ou para seu controle.",
    },
    {
      icon: ClipboardList, title: "Vendas Rápidas (PDV)",
      desc: "Para vendas de balcão que não precisam de comanda: selecione os itens, escolha o pagamento e registre em segundos. Ideal para padarias, quiosques e food trucks.",
    },
    {
      icon: Megaphone, title: "Promoções",
      desc: "Crie promoções por período, com desconto percentual ou valor fixo, aplicadas automaticamente nas comandas e no cardápio digital. Configure dias da semana e horários específicos.",
    },
    {
      icon: Calculator, title: "Ficha Técnica e Custo",
      desc: "Cadastre os ingredientes de cada produto e o sistema calcula automaticamente quanto custa produzir cada item. Saiba exatamente a margem de lucro de cada venda.",
    },
    {
      icon: Boxes, title: "Controle de Estoque",
      desc: "Controle a quantidade de cada produto em tempo real. O sistema avisa quando algo está acabando para você nunca ficar sem estoque na hora do rush.",
    },
    {
      icon: Eye, title: "Histórico e Transparência",
      desc: "Todas as alterações ficam registradas: quem editou uma comanda, quem cancelou um item, quem fechou o caixa. Total rastreabilidade para você e sua equipe.",
    },
  ];

  return (
    <section id="recursos" className="py-24 sm:py-40 bg-zinc-50 relative px-6">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="text-center mb-20 max-w-3xl mx-auto">
            <p className="text-[11px] font-black uppercase tracking-[0.4em] text-orange-500 mb-6">Tudo incluso por R$ 47/mês</p>
            <WordReveal as="h2" text="Conheça cada funcionalidade que você terá acesso" className="text-3xl sm:text-5xl font-black text-zinc-900 tracking-tighter leading-tight mb-6" />
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
              Não precisa escolher módulos avulsos. Tudo abaixo já vem no seu plano, pronto para usar desde o primeiro dia.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <ScrollReveal key={i} delay={i * 0.05}>
              <GlassCard className="p-8 h-full group hover:border-orange-400/40">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200 bg-zinc-50 group-hover:bg-gradient-to-br group-hover:from-orange-500 group-hover:to-amber-500 group-hover:border-orange-500/50 transition-all duration-500">
                  <f.icon size={24} className="text-zinc-700 group-hover:text-white transition-colors duration-500" />
                </div>
                <h3 className="text-base font-black text-zinc-900 mb-3 tracking-tight group-hover:text-orange-500 transition-colors">{f.title}</h3>
                <p className="text-sm font-medium text-zinc-500 leading-relaxed group-hover:text-zinc-600 transition-colors">{f.desc}</p>
              </GlassCard>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Como Funciona ──────────────────────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    { icon: Zap, num: "01", title: "Fale com o suporte", desc: "Clique em 'Falar com suporte', envie uma mensagem pelo WhatsApp e nossa equipe te ajuda a começar. Rápido e sem complicação." },
    { icon: Settings, num: "02", title: "Configure seu negócio", desc: "Um assistente passo a passo te guia: cadastre seus produtos, defina os preços, configure o caixa e pronto. Não precisa entender de tecnologia." },
    { icon: Rocket, num: "03", title: "Comece a usar no mesmo dia", desc: "Crie sua primeira comanda, registre uma venda no caixa e veja os números aparecendo no dashboard. Resultados desde o primeiro dia." },
  ];

  return (
    <section id="como-funciona" className="py-24 md:py-32 bg-white relative">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Simples de começar</p>
            <WordReveal as="h2" text="Três passos para organizar seu negócio de vez" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900" />
          </div>
        </ScrollReveal>

        <div className="grid gap-12 md:grid-cols-3 relative">
          {steps.map((s, i) => (
            <ScrollReveal key={i} delay={i * 0.15}>
              <div className="relative text-center z-10">
                {i < 2 && (
                  <div className="hidden md:block absolute top-12 left-[60%] w-[80%] h-px bg-gradient-to-r from-orange-400/50 to-transparent" />
                )}
                <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-3xl border border-orange-200 bg-orange-50 shadow-[0_0_30px_rgba(249,115,22,0.06)] relative">
                  <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-gradient-to-br from-orange-500 to-amber-500 text-white font-extrabold flex items-center justify-center text-sm">
                    {s.num}
                  </div>
                  <s.icon size={36} className="text-orange-500" />
                </div>
                <h3 className="text-xl font-bold text-zinc-900 mb-3">{s.title}</h3>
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
    { icon: Monitor, title: "Computador", desc: "Visão completa do painel, relatórios e configurações — perfeito para o dono ou gerente." },
    { icon: Tablet, title: "Tablet", desc: "Ideal para garçons criarem comandas e a cozinha visualizar pedidos em tempo real." },
    { icon: Smartphone, title: "Celular", desc: "Acompanhe faturamento, estoque e pedidos de qualquer lugar, a qualquer hora." },
  ];

  return (
    <section className="py-24 md:py-32 bg-zinc-50 relative">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Use em qualquer aparelho</p>
            <WordReveal as="h2" text="Funciona no celular, tablet e computador" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900 mb-4" />
            <p className="text-sm text-zinc-500 font-medium max-w-xl mx-auto">
              Funciona em qualquer navegador, sem instalar nada. Toda a equipe pode acessar ao mesmo tempo, cada um no seu aparelho.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
          {devices.map((d, i) => (
            <ScrollReveal key={i} delay={i * 0.1}>
              <GlassCard className="p-10 text-center h-full group">
                <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center rounded-3xl border border-orange-200 bg-orange-50 group-hover:bg-gradient-to-br group-hover:from-orange-500 group-hover:to-amber-500 transition-colors duration-500">
                  <d.icon size={32} className="text-orange-500 group-hover:text-white transition-colors duration-500" />
                </div>
                <h3 className="text-lg font-black text-zinc-900 mb-3 tracking-tight">{d.title}</h3>
                <p className="text-sm font-medium text-zinc-500 leading-relaxed">{d.desc}</p>
              </GlassCard>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Cardápio Digital Showcase ─────────────────────────────────────────────────

function CardapioDigitalShowcase() {
  return (
    <section className="py-24 md:py-32 bg-zinc-50 px-6">
      <div className="mx-auto max-w-7xl">
        <ScrollReveal>
          <div className="text-center mb-16">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Bônus incluso no plano</p>
            <WordReveal as="h2" text="Cardápio Digital com QR Code" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900 mb-6" />
            <p className="text-sm sm:text-base text-zinc-500 font-medium max-w-2xl mx-auto leading-relaxed">
              Neste exemplo, criamos um cardápio para espetinho — mas você pode fazer o seu com as <strong className="text-zinc-800">suas cores, sua logo e seus produtos</strong>. Pronto em minutos, sem precisar de designer.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid md:grid-cols-2 gap-10 items-center max-w-5xl mx-auto">
          <ScrollReveal>
            <div className="relative rounded-3xl overflow-hidden border border-zinc-200 bg-white aspect-[9/16] max-w-[320px] mx-auto shadow-xl">
              <iframe
                src="https://www.youtube.com/embed/4ToVwC9r_qE"
                title="Cardápio Digital Vaibly - Demonstração"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full"
                loading="lazy"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal delay={0.15}>
            <div className="space-y-6">
              {[
                { icon: Megaphone, title: "Sua marca, seu cardápio", desc: "Personalize cores, logo e categorias. Seus clientes acessam pelo celular com um QR Code." },
                { icon: Zap, title: "Pronto em minutos", desc: "Cadastre seus produtos, gere o QR Code e coloque nas mesas. Sem complicação." },
                { icon: Eye, title: "Sempre atualizado", desc: "Alterou o preço ou adicionou um produto? O cardápio atualiza em tempo real." },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-2xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center shrink-0">
                    <item.icon size={20} className="text-orange-500" />
                  </div>
                  <div>
                    <h4 className="text-sm font-black text-zinc-900 mb-1">{item.title}</h4>
                    <p className="text-sm text-zinc-500 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
}

// ── Preço (Plano Único) ──────────────────────────────────────────────────────

function Pricing() {
  const whatsappUrl = "https://wa.me/5515998175561?text=Ol%C3%A1%2C%20quero%20come%C3%A7ar%20a%20usar%20o%20Vaibly!";

  const allFeatures = [
    "Comandas digitais ilimitadas",
    "Cardápio com produtos ilimitados",
    "Cardápio Digital com QR Code incluso",
    "Controle de caixa completo",
    "Dashboard de vendas em tempo real",
    "Gestão de gastos com notas fiscais",
    "Regime fiscal e cálculo de impostos",
    "Histórico mensal de gastos",
    "Relatório de faturamento",
    "Ficha técnica e custo dos produtos",
    "Controle de estoque",
    "Importação de dados do iFood",
    "Compras e DRE",
    "Funciona no celular, tablet e PC",
    "Suporte por e-mail",
    "7 dias de garantia total",
  ];

  return (
    <section id="preco" className="py-24 sm:py-40 bg-white relative px-6 overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-[radial-gradient(ellipse_at_center,rgba(249,115,22,0.03)_0%,transparent_60%)] pointer-events-none" />
      <div className="mx-auto max-w-3xl text-center relative z-10">
        <ScrollReveal>
          <div className="mb-16">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Preço único, sem surpresas</p>
            <WordReveal as="h2" text="Tudo isso por um preço que cabe no seu bolso" className="text-3xl sm:text-5xl font-black text-zinc-900 tracking-tighter mb-4" />
            <p className="text-sm text-zinc-500 font-medium">Sem taxa de adesão. Sem contrato. Cancele quando quiser.</p>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <div className="relative rounded-3xl p-[1px] bg-gradient-to-b from-orange-500/60 via-orange-300/20 to-transparent">
            <div className="relative rounded-3xl bg-white p-8 sm:p-12 text-left shadow-xl">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-5 py-1.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[9px] font-black uppercase tracking-[0.25em] rounded-full shadow-[0_0_30px_rgba(249,115,22,0.3)]">
                Plano Completo
              </div>

              <div className="text-center mt-4 mb-8">
                <h3 className="text-sm font-black uppercase tracking-[0.2em] text-orange-500 mb-4">Vaibly Essencial</h3>
                <div className="flex items-baseline justify-center gap-1 mb-2">
                  <span className="text-[10px] text-zinc-400 font-bold self-start mt-2">R$</span>
                  <AnimatedCounter value={47} className="text-6xl font-black text-zinc-900 tracking-tighter" />
                  <span className="text-zinc-400 text-[10px] font-black uppercase tracking-widest ml-1">/mês</span>
                </div>
                <p className="text-[11px] text-zinc-400 font-medium italic">Tudo que seu negócio precisa para crescer com clareza</p>
              </div>

              <div className="h-px bg-gradient-to-r from-transparent via-zinc-200 to-transparent mb-8" />

              <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 mb-8">
                {allFeatures.map((f) => (
                  <div key={f} className="text-[12px] font-semibold flex items-start gap-2.5 text-zinc-700">
                    <div className="w-4 h-4 rounded-md flex items-center justify-center shrink-0 mt-0.5 bg-orange-500/10">
                      <Check size={10} className="text-orange-500" />
                    </div>
                    {f}
                  </div>
                ))}
              </div>

              <p className="text-[10px] text-zinc-400 font-bold mb-6 flex items-center justify-center gap-1.5">
                <MapPin size={10} /> 1 unidade · Suporte por e-mail · Cancele quando quiser
              </p>

              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="block">
                <ButtonPremium className="w-full h-14 text-[11px] uppercase tracking-[0.2em]">
                  Falar com suporte
                </ButtonPremium>
              </a>
            </div>
          </div>
        </ScrollReveal>

        {/* Proteção de dados */}
        <ScrollReveal delay={0.2}>
          <div className="mt-12 rounded-2xl border border-zinc-200 bg-zinc-50 p-8">
            <Lock size={24} className="text-orange-500 mx-auto mb-4" />
            <h4 className="text-sm font-black text-zinc-900 uppercase tracking-widest mb-3">Seus dados estão protegidos</h4>
            <p className="text-xs text-zinc-500 leading-relaxed max-w-xl mx-auto">
              O Vaibly segue as diretrizes da LGPD. Todos os dados são criptografados em trânsito e em repouso, com infraestrutura hospedada em servidores seguros com certificação SSL/TLS.
            </p>
          </div>
        </ScrollReveal>
      </div>

    </section>
  );
}

// ── Depoimentos ──────────────────────────────────────────────────────────────

function Testimonials() {
  const testimonials = [
    {
      name: "Marcos Oliveira", role: "Proprietário", place: "Espetaria do Marcos",
      text: "Reduzi 40% do desperdício depois que comecei a usar o controle de estoque. Hoje sei exatamente o que preciso comprar.",
    },
    {
      name: "Camila Santos", role: "Gerente", place: "Café Aroma",
      text: "A comanda digital acabou com os erros de pedido. Minha equipe ficou mais ágil e os clientes mais satisfeitos.",
    },
    {
      name: "Rafael Lima", role: "Sócio", place: "Burger House",
      text: "Com o dashboard de vendas, passei a tomar decisões com base em números. No primeiro mês já vi a diferença no lucro.",
    },
  ];

  return (
    <section id="depoimentos" className="py-24 md:py-32 bg-zinc-50">
      <div className="mx-auto max-w-7xl px-6">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Quem já usa, aprova</p>
            <WordReveal as="h2" text="Veja o que dizem nossos clientes" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900" />
          </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto">
          {testimonials.map((t) => (
            <GlassCard key={t.name} className="p-8 flex flex-col justify-between hover:border-orange-400/40">
              <div>
                <div className="flex gap-1.5 mb-6">
                  {[...Array(5)].map((_, i) => (<Star key={i} size={16} className="text-orange-400 fill-orange-400" />))}
                </div>
                <p className="text-base font-medium text-zinc-600 leading-relaxed mb-8 italic">"{t.text}"</p>
              </div>
              <div className="flex items-center gap-4 border-t border-zinc-100 pt-6 mt-auto">
                <div className="h-12 w-12 rounded-2xl bg-orange-50 border border-orange-200 flex items-center justify-center text-orange-600 font-extrabold text-lg">
                  {t.name.split(" ").map((n) => n[0]).join("")}
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900">{t.name}</p>
                  <p className="text-[10px] text-orange-500 font-bold uppercase tracking-widest">{t.role} · {t.place}</p>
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
      answer: "Não. O Vaibly funciona 100% no navegador de internet (Chrome, Safari, etc.). Basta acessar o site, fazer login e pronto — funciona no computador, tablet ou celular, sem baixar nada.",
    },
    {
      question: "Posso testar antes de pagar?",
      answer: "Todos os planos têm 7 dias de garantia total. Se você não gostar ou achar que não é para o seu negócio, devolvemos 100% do valor pago — sem perguntas e sem burocracia.",
    },
    {
      question: "Funciona para food trucks, quiosques e delivery?",
      answer: "Com certeza. O Vaibly foi feito para qualquer tipo de operação do setor alimentício: restaurantes, bares, lanchonetes, cafeterias, food trucks, quiosques, docerias e muito mais.",
    },
    {
      question: "Preciso entender de tecnologia para usar?",
      answer: "Não. O Vaibly foi pensado para ser simples de usar. Na primeira vez que você acessa, um assistente te guia passo a passo pela configuração. E se tiver dúvida, nosso suporte está disponível para ajudar.",
    },
    {
      question: "Posso cancelar a qualquer momento?",
      answer: "Sim, sem multa e sem burocracia. Você pode cancelar diretamente pela plataforma quando quiser, com poucos cliques.",
    },
    {
      question: "O que é o Cardápio Digital?",
      answer: "É uma página online com a sua marca onde seus clientes podem ver o cardápio completo pelo celular, com fotos, preços e categorias. Você gera um QR Code e coloca nas mesas ou na fachada. Está incluso no plano.",
    },
    {
      question: "Como funciona o controle de estoque?",
      answer: "Você cadastra os insumos que usa (farinha, queijo, carne, etc.), define a quantidade mínima de cada um e o sistema dá baixa automaticamente a cada venda. Quando um insumo está acabando ou perto de vencer, o Vaibly te avisa.",
    },
    {
      question: "Vocês oferecem suporte?",
      answer: "Sim. Todos os planos incluem suporte por e-mail. Estamos sempre disponíveis para te ajudar com qualquer dúvida ou configuração.",
    },
    {
      question: "E se meu negócio crescer e eu precisar de mais funcionalidades?",
      answer: "O Vaibly tem planos avançados com mais recursos: multi-unidades, funcionários com permissões, consultor de IA, importação de notas e muito mais. Você pode fazer upgrade a qualquer momento, direto pelo sistema.",
    },
  ];

  return (
    <section id="faq" className="py-24 md:py-32 bg-white">
      <div className="mx-auto max-w-3xl px-6">
        <ScrollReveal>
          <div className="text-center mb-16">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-orange-500 mb-4">Perguntas Frequentes</p>
            <WordReveal as="h2" text="Tire suas dúvidas" className="text-3xl sm:text-5xl font-black tracking-tighter text-zinc-900" />
          </div>
        </ScrollReveal>

        <div className="space-y-3">
          {faqs.map((faq, i) => (
            <button
              key={i}
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="w-full text-left rounded-2xl border border-zinc-200 bg-white hover:border-zinc-300 transition-all duration-300 overflow-hidden shadow-sm"
            >
              <div className="flex items-center justify-between p-6 gap-4">
                <span className="text-sm font-bold text-zinc-900">{faq.question}</span>
                <ChevronDown size={18} className={`text-zinc-400 shrink-0 transition-transform duration-300 ${openIndex === i ? "rotate-180 text-orange-500" : ""}`} />
              </div>
              <div className={`overflow-hidden transition-all duration-300 ${openIndex === i ? "max-h-40 pb-6" : "max-h-0"}`}>
                <p className="text-sm text-zinc-500 leading-relaxed px-6">{faq.answer}</p>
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
  return (
    <section className="py-20 md:py-32 px-6 bg-zinc-50">
      <ScrollReveal>
        <div className="mx-auto max-w-5xl">
          <div className="relative rounded-[3rem] border border-orange-200 bg-white overflow-hidden p-12 md:p-20 text-center shadow-xl">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(249,115,22,0.05),transparent_70%)]" />
            <div className="relative z-10">
              <WordReveal as="h2" text="Pronto para ter clareza total do seu negócio?" className="text-3xl font-black tracking-tighter sm:text-5xl text-zinc-900 mb-6" />
              <p className="text-base sm:text-lg text-zinc-500 font-medium max-w-2xl mx-auto mb-10">
                Chega de planilhas, cadernos e achismo. Por apenas R$ 47/mês, você tem tudo que precisa. 7 dias de garantia total.
              </p>
              <a href="https://wa.me/5515998175561?text=Ol%C3%A1%2C%20quero%20come%C3%A7ar%20a%20usar%20o%20Vaibly!" target="_blank" rel="noopener noreferrer">
                <ButtonPremium size="lg" className="px-12 gap-2 whitespace-nowrap">
                  Falar com suporte <ArrowRight size={20} />
                </ButtonPremium>
              </a>
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-400 mt-6">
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
    <footer className="bg-white pt-20 pb-12 px-6 border-t border-zinc-100">
      <div className="mx-auto max-w-7xl flex flex-col items-center text-center">
        <h2 className="text-6xl sm:text-[10rem] font-black text-zinc-100 tracking-tighter leading-none select-none mb-16">VAIBLY</h2>

        <span className="text-2xl font-black tracking-tighter flex items-center gap-2 mb-4">
          <img src={logoVaibly} alt="Vaibly" className="w-6 h-6 object-contain" width={24} height={24} loading="lazy" />
          <span className="text-zinc-900">Vaibly</span>
        </span>

        <p className="text-sm font-medium text-zinc-500 leading-relaxed max-w-sm mb-8">
          Sistema completo de gestão para o setor alimentício — do pedido ao relatório financeiro.
        </p>

        <div className="mb-8">
          <a href="https://wa.me/5515998175561" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-black text-orange-500 hover:text-orange-400 transition-colors uppercase tracking-widest">
            Fale com o Suporte →
          </a>
        </div>

        <div className="w-full pt-8 border-t border-zinc-100 flex flex-col items-center gap-4">
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-400">
            &copy; {getDataBrasilia().getFullYear()} Vaibly · Todos os direitos reservados
          </p>
        </div>
      </div>
    </footer>
  );
}

// ── Página ──────────────────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="relative min-h-screen bg-white text-zinc-700 font-sans selection:bg-orange-500/20 selection:text-orange-500 overflow-x-hidden">
      <Navbar />
      <Hero />
      <SocialProof />
      <WhatIsVaibly />
      <FeaturesGrid />
      <HowItWorks />
      <MultiDevice />

      {/* ── Garantia 7 dias ── */}
      <section className="py-20 sm:py-28 px-6 bg-white relative overflow-hidden">
        <ScrollReveal>
          <div className="mx-auto max-w-4xl">
            <div className="rounded-[2.5rem] bg-gradient-to-br from-orange-500 to-amber-500 p-8 sm:p-12 lg:p-16 text-center">
              <div className="flex flex-col items-center gap-6">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white flex items-center justify-center shadow-xl">
                  <ShieldCheck size={32} className="text-orange-500" />
                </div>

                <h3 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tighter leading-tight">
                  7 dias de garantia total
                </h3>

                <p className="text-base sm:text-lg text-white/80 font-medium max-w-xl leading-relaxed">
                  Se não ficar satisfeito, <span className="font-black text-white">devolvemos 100% do seu dinheiro</span>. Sem perguntas e sem burocracia.
                </p>

                <div className="flex flex-wrap justify-center gap-4 mt-4">
                  {[
                    { icon: HelpCircle, text: "Suporte disponível" },
                    { icon: DollarSign, text: "Reembolso integral" },
                    { icon: Zap, text: "Sem burocracia" },
                  ].map((item) => (
                    <div key={item.text} className="flex items-center gap-2 bg-white rounded-full px-5 py-2.5">
                      <item.icon size={16} className="text-zinc-950/60" />
                      <span className="text-xs font-black uppercase tracking-wider text-zinc-950/80">{item.text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      <CardapioDigitalShowcase />
      <Pricing />
      <Testimonials />
      <FAQ />
      <FinalCTA />
      <Footer />
    </div>
  );
}
