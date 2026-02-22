import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChefHat, BarChart3, Package, CreditCard, Users, MapPin,
  Star, Check, ArrowRight, Zap, TrendingUp,
  Menu, X, ClipboardList, Settings, Rocket, DollarSign, Lock
} from "lucide-react";

// ── Design System ────────────────────────────────────────────

const CardOS = ({ children, className = "", variant = "dark", onClick = undefined as any }) => {
  const variants = {
    dark: "bg-[#141414] border border-white/5 text-white",
    green: "bg-[#a3e635] text-zinc-950",
    dashed: "bg-transparent border border-dashed border-white/20 text-white",
    neonOutline: "bg-[#141414] border border-[#a3e635]/50 text-white shadow-[0_0_30px_rgba(163,230,53,0.1)]",
  };
  return (
    <div
      onClick={onClick}
      className={`rounded-[2rem] p-6 lg:p-8 flex flex-col relative overflow-hidden transition-all ${variants[variant]} ${className}`}
    >
      {children}
    </div>
  );
};

const ButtonOS = ({ children, variant = "default", size = "default", className = "", ...props }) => {
  const base = "inline-flex items-center justify-center font-bold transition-all focus-visible:outline-none disabled:opacity-50 disabled:pointer-events-none rounded-full";
  const sizes = {
    default: "h-12 px-6 py-2 text-sm",
    sm: "h-10 px-5 text-xs",
    lg: "h-14 px-8 text-base",
    icon: "h-10 w-10",
  };
  const variants = {
    default: "bg-[#a3e635] text-zinc-950 hover:bg-[#92cf2f] shadow-[0_0_20px_rgba(163,230,53,0.3)]",
    outline: "border border-white/10 bg-transparent text-white hover:bg-white/5",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
    secondary: "bg-white/10 text-white hover:bg-white/20",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {children}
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

// ── Navbar ───────────────────────────────────────────────────

function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const links = ["Funcionalidades", "Como funciona", "Planos", "Depoimentos"];

  return (
    <nav className="fixed top-0 inset-x-0 z-50 border-b border-white/5 bg-[#0a0a0a]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <span className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-[#a3e635] flex items-center justify-center">
            <Zap size={18} className="text-zinc-950 fill-zinc-950" />
          </div>
          <span className="text-white">Vaibly</span>
        </span>

        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase().replace(/ /g, "-")}`}
              className="text-[10px] font-bold text-zinc-400 hover:text-white transition-colors uppercase tracking-widest"
            >
              {l}
            </a>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <ButtonOS variant="ghost" onClick={() => navigate("/login")}>Entrar</ButtonOS>
          <ButtonOS onClick={() => navigate("/cadastro")}>Começar Grátis</ButtonOS>
        </div>

        <button className="md:hidden text-white" onClick={() => setOpen(!open)}>
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-white/5 bg-[#141414] px-6 pb-6 pt-4 space-y-4">
          {links.map((l) => (
            <a
              key={l}
              href={`#${l.toLowerCase().replace(/ /g, "-")}`}
              className="block text-sm font-bold text-zinc-400 uppercase tracking-widest"
              onClick={() => setOpen(false)}
            >
              {l}
            </a>
          ))}
          <div className="flex flex-col gap-3 pt-4 border-t border-white/5">
            <ButtonOS variant="outline" className="w-full" onClick={() => navigate("/login")}>Entrar</ButtonOS>
            <ButtonOS className="w-full" onClick={() => navigate("/cadastro")}>Começar Grátis</ButtonOS>
          </div>
        </div>
      )}
    </nav>
  );
}

// ── Hero ─────────────────────────────────────────────────────

function Hero() {
  const navigate = useNavigate();
  return (
    <section className="relative pt-36 pb-20 md:pt-48 md:pb-32 overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full bg-[#a3e635]/10 blur-[150px] pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#a3e635]/20 bg-[#a3e635]/10 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-8">
          <Zap size={14} className="text-[#a3e635] fill-[#a3e635]" />
          Plataforma completa para food service
        </div>

        <h1 className="mx-auto max-w-4xl text-5xl font-extrabold tracking-tight md:text-7xl leading-[1.1] text-white">
          Gerencie seu negócio com{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#a3e635] to-emerald-500">
            inteligência total
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-zinc-400 md:text-xl font-medium">
          Comandas, estoque, financeiro e relatórios em uma só plataforma.
          Simplifique a operação e maximize seus resultados.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <ButtonOS size="lg" onClick={() => navigate("/cadastro")} className="w-full sm:w-auto text-lg px-10 gap-2">
            Começar Gratuitamente
            <ArrowRight size={20} />
          </ButtonOS>
          <ButtonOS size="lg" variant="outline" className="w-full sm:w-auto text-lg px-10 border-white/20">
            Ver Demonstração
          </ButtonOS>
        </div>

        {/* Mockup Bento */}
        <div className="mt-20 mx-auto max-w-5xl relative">
          <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0a] via-transparent to-transparent z-10 h-full w-full bottom-0" />
          <div className="rounded-[2rem] border border-white/10 bg-[#141414] p-3 shadow-2xl shadow-[#a3e635]/10">
            <div className="rounded-2xl bg-[#0a0a0a] border border-white/5 overflow-hidden flex flex-col">
              {/* Fake Toolbar */}
              <div className="flex items-center gap-3 px-6 py-4 border-b border-white/5 bg-[#141414]">
                <div className="flex gap-2">
                  <div className="w-3 h-3 rounded-full bg-red-500/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-[#a3e635]/80" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="w-64 h-6 rounded-md bg-white/5 border border-white/5 flex items-center px-3 gap-2">
                    <Lock size={10} className="text-zinc-500" />
                    <span className="text-[10px] text-zinc-500 font-mono">app.vaibly.com</span>
                  </div>
                </div>
              </div>
              {/* Dashboard */}
              <div className="p-8 grid grid-cols-1 md:grid-cols-4 gap-4 bg-[#0a0a0a]">
                <div className="md:col-span-2 bg-[#a3e635] rounded-[1.5rem] p-6 flex flex-col justify-between h-48">
                  <div className="flex justify-between items-start">
                    <div className="w-10 h-10 bg-black/10 rounded-full flex items-center justify-center">
                      <DollarSign className="text-zinc-900" size={20} />
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-zinc-950 text-[#a3e635] px-3 py-1 rounded-full">Hoje</span>
                  </div>
                  <div>
                    <p className="text-xs font-bold text-zinc-800 uppercase tracking-widest mb-1">Faturamento Bruto</p>
                    <p className="text-4xl font-extrabold text-zinc-950 tracking-tighter">R$ 42.850</p>
                  </div>
                </div>
                <div className="md:col-span-1 bg-[#141414] border border-white/5 rounded-[1.5rem] p-6 flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Comandas</p>
                  <p className="text-3xl font-extrabold text-white">328</p>
                </div>
                <div className="md:col-span-1 bg-[#141414] border border-white/5 rounded-[1.5rem] p-6 flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Ticket Médio</p>
                  <p className="text-3xl font-extrabold text-white">R$ 130,64</p>
                </div>
                <div className="md:col-span-4 h-32 bg-[#141414] border border-white/5 rounded-[1.5rem] flex items-center justify-center p-6 relative overflow-hidden">
                  <div className="absolute inset-0 opacity-20 bg-[linear-gradient(to_right,#80808012_1px,transparent_1px),linear-gradient(to_bottom,#80808012_1px,transparent_1px)] bg-[size:24px_24px]" />
                  <TrendingUp size={48} className="text-[#a3e635] relative z-10" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Social Proof ─────────────────────────────────────────────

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

// ── Problem → Solution ───────────────────────────────────────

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
    <section id="funcionalidades" className="py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">Problema e Solução</p>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl text-white">
            Chega de improvisar a<br />gestão do seu negócio
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {items.map((item, i) => (
            <CardOS key={i} className="group hover:-translate-y-1 transition-all duration-300">
              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/20">
                <X size={20} className="text-red-400" />
              </div>
              <p className="text-sm font-medium text-zinc-400 leading-relaxed mb-8">{item.problem}</p>

              <div className="h-px w-full bg-gradient-to-r from-transparent via-white/10 to-transparent mb-8" />

              <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 group-hover:bg-[#a3e635] transition-colors">
                <Check size={20} className="text-[#a3e635] group-hover:text-zinc-950 transition-colors" />
              </div>
              <p className="text-sm font-bold text-white leading-relaxed">{item.solution}</p>
            </CardOS>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Features ─────────────────────────────────────────────────

function Features() {
  const features = [
    { icon: ClipboardList, title: "Gestão de Comandas", desc: "Crie, edite e acompanhe pedidos em tempo real com envio direto para produção." },
    { icon: Package, title: "Controle de Estoque", desc: "Insumos, lotes, validade e projeção de consumo com baixa automática pelas fichas técnicas." },
    { icon: CreditCard, title: "Caixa e Pagamentos", desc: "Abertura e fechamento de caixa, múltiplas formas de pagamento e conferência automática." },
    { icon: BarChart3, title: "Relatórios e Metas", desc: "Dashboard gerencial com faturamento, ticket médio, margens e projeções financeiras." },
    { icon: ChefHat, title: "Cozinha e Balcão (KDS)", desc: "Telas de produção interativas em tempo real com controle de status por pedido." },
    { icon: MapPin, title: "Multi-unidade", desc: "Gerencie filiais com dashboard consolidado e dados independentes por loja." },
  ];

  return (
    <section className="py-24 md:py-32 bg-[#141414]/30 border-y border-white/5 relative overflow-hidden">
      <div className="absolute right-0 top-0 w-1/2 h-full bg-[radial-gradient(ellipse_at_right,#a3e635_0%,transparent_50%)] opacity-[0.03] pointer-events-none" />

      <div className="mx-auto max-w-7xl px-6 relative z-10">
        <div className="text-left mb-16 md:flex md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">Plataforma All-in-One</p>
            <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl text-white">
              Tudo que você precisa, num só lugar.
            </h2>
          </div>
          <p className="mt-6 md:mt-0 text-zinc-400 font-medium max-w-sm md:text-right">
            Ferramentas projetadas para a realidade do food service brasileiro.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <CardOS key={f.title} className="group hover:bg-[#1a1a1a] border-white/5 hover:border-white/10 transition-colors">
              <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-zinc-400 group-hover:bg-[#a3e635] group-hover:text-zinc-950 transition-colors">
                <f.icon size={24} />
              </div>
              <h3 className="text-lg font-bold text-white mb-3 tracking-tight">{f.title}</h3>
              <p className="text-sm font-medium text-zinc-500 leading-relaxed">{f.desc}</p>
            </CardOS>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── How It Works ─────────────────────────────────────────────

function HowItWorks() {
  const steps = [
    { icon: Users, num: "01", title: "Crie sua conta", desc: "Cadastro rápido e gratuito. Em menos de 2 minutos você já está dentro." },
    { icon: Settings, num: "02", title: "Configure sua operação", desc: "Monte seu cardápio, cadastre insumos e personalize seu caixa." },
    { icon: Rocket, num: "03", title: "Cresça com dados", desc: "Acompanhe métricas, otimize processos e escale suas unidades." },
  ];

  return (
    <section id="como-funciona" className="py-24 md:py-32 relative">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">Onboarding Rápido</p>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl text-white">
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

// ── Pricing ──────────────────────────────────────────────────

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
    <section id="planos" className="py-24 md:py-32 bg-[#141414] border-y border-white/5">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-16">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">Investimento Transparente</p>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl text-white mb-8">
            Escolha o plano ideal para sua operação
          </h2>
          <div className="inline-flex items-center gap-4 rounded-full border border-white/10 bg-black/50 p-2 pl-6 pr-2">
            <span className={`text-xs font-bold uppercase tracking-widest ${!annual ? "text-white" : "text-zinc-600"}`}>Mensal</span>
            <SwitchOS checked={annual} onCheckedChange={setAnnual} />
            <span className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${annual ? "text-white" : "text-zinc-600"}`}>
              Anual <span className="bg-[#a3e635] text-zinc-950 px-2 py-1 rounded-full text-[10px]">-20%</span>
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3 max-w-6xl mx-auto">
          {plans.map((plan) => (
            <CardOS
              key={plan.name}
              variant={plan.highlight ? "neonOutline" : "dark"}
              className={`p-8 md:p-10 ${plan.highlight ? "lg:-translate-y-4" : ""}`}
            >
              {plan.highlight && (
                <div className="absolute top-0 left-0 w-full text-center py-1.5 bg-[#a3e635] text-zinc-950 text-[10px] font-extrabold uppercase tracking-widest">
                  Mais Popular
                </div>
              )}
              <div className={`mb-8 ${plan.highlight ? "mt-4" : ""}`}>
                <h3 className="text-2xl font-extrabold text-white">{plan.name}</h3>
                <p className="text-sm font-medium text-zinc-500 mt-2 h-10">{plan.desc}</p>
              </div>

              <div className="mb-8">
                {plan.price ? (
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-extrabold text-white tracking-tighter">R${plan.price}</span>
                    <span className="text-zinc-500 font-bold text-sm">/mês</span>
                  </div>
                ) : (
                  <span className="text-4xl font-extrabold text-white tracking-tighter">Sob consulta</span>
                )}
              </div>

              <div className="h-px w-full bg-white/5 mb-8" />

              <ul className="flex-1 space-y-4 mb-10">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-3 text-sm font-medium text-zinc-300">
                    <Check size={18} className="mt-0.5 shrink-0 text-[#a3e635]" />
                    {f}
                  </li>
                ))}
              </ul>

              <ButtonOS
                className="w-full h-14 text-base"
                variant={plan.highlight ? "default" : "outline"}
              >
                {plan.cta}
              </ButtonOS>
            </CardOS>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Testimonials ─────────────────────────────────────────────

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
    <section id="depoimentos" className="py-24 md:py-32">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">A Voz da Experiência</p>
          <h2 className="text-3xl font-extrabold tracking-tight md:text-5xl text-white">
            Quem usa, recomenda
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3 max-w-6xl mx-auto">
          {testimonials.map((t) => (
            <CardOS key={t.name} className="p-8 flex flex-col justify-between">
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
                  <p className="text-[10px] text-[#a3e635] font-bold uppercase tracking-widest">
                    {t.role} · {t.place}
                  </p>
                </div>
              </div>
            </CardOS>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Final CTA ────────────────────────────────────────────────

function FinalCTA() {
  const navigate = useNavigate();
  return (
    <section className="py-20 md:py-32 px-6">
      <div className="mx-auto max-w-5xl">
        <div className="relative rounded-[3rem] border border-[#a3e635]/20 bg-[#141414] overflow-hidden p-12 md:p-20 text-center shadow-[0_0_80px_rgba(163,230,53,0.05)]">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#a3e63515,transparent_70%)]" />
          <div className="relative z-10">
            <h2 className="text-4xl font-extrabold tracking-tight md:text-6xl text-white mb-6">
              Pronto para transformar seu negócio?
            </h2>
            <p className="text-lg text-zinc-400 font-medium max-w-2xl mx-auto mb-10">
              Comece agora mesmo gratuitamente. Sem cartão de crédito, sem compromisso, suporte total da nossa equipe.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <ButtonOS size="lg" onClick={() => navigate("/cadastro")} className="w-full sm:w-auto px-12 gap-2 text-lg">
                Criar Conta Gratuita <ArrowRight size={20} />
              </ButtonOS>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mt-6">
              Cancelamento livre a qualquer momento.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Footer ───────────────────────────────────────────────────

function Footer() {
  const cols = [
    { title: "Produto", links: ["Funcionalidades", "Planos e Preços", "App Cozinha (KDS)", "Integrações"] },
    { title: "Empresa", links: ["Sobre nós", "Blog", "Carreiras", "Contato"] },
    { title: "Suporte", links: ["Central de Ajuda", "Documentação", "Status do Sistema", "Comunidade"] },
    { title: "Legal", links: ["Termos de Uso", "Privacidade", "Cookies", "LGPD"] },
  ];

  return (
    <footer className="border-t border-white/5 bg-[#0a0a0a] pt-20 pb-10">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-6 lg:gap-8 mb-16">
          <div className="lg:col-span-2">
            <span className="text-2xl font-extrabold tracking-tight flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-lg bg-[#a3e635] flex items-center justify-center">
                <Zap size={14} className="text-zinc-950 fill-zinc-950" />
              </div>
              <span className="text-white">Vaibly</span>
            </span>
            <p className="text-sm font-medium text-zinc-500 leading-relaxed max-w-xs">
              Gestão inteligente para restaurantes, cafés e negócios food service modernos.
            </p>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-extrabold text-white uppercase tracking-widest mb-6">{col.title}</p>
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
          <p className="text-xs font-bold text-zinc-600 uppercase tracking-widest">
            &copy; {new Date().getFullYear()} Vaibly. Todos os direitos reservados.
          </p>
          <div className="flex gap-6">
            {["LinkedIn", "Instagram", "YouTube"].map((s) => (
              <a key={s} href="#" className="text-xs font-bold text-zinc-500 hover:text-white uppercase tracking-widest transition-colors">{s}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

// ── Page ─────────────────────────────────────────────────────

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635]">
      <Navbar />
      <Hero />
      <SocialProof />
      <ProblemSolution />
      <Features />
      <HowItWorks />
      <Pricing />
      <Testimonials />
      <FinalCTA />
      <Footer />
    </div>
  );
}
