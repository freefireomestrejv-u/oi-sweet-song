import React, { useState, useEffect } from "react";
import {
  ChefHat, BarChart3, Package, CreditCard, Users, MapPin,
  Star, Check, ArrowRight, Zap, TrendingUp, ShieldCheck,
  Menu, X, ClipboardList, Settings, Rocket, DollarSign, Lock,
  ChevronRight, PlayCircle
} from "lucide-react";

// --- MOCKS PARA AMBIENTE DE PRÉ-VISUALIZAÇÃO ---
const useNavigate = () => (path) => console.log("Redirecionar para:", path);
const Link = ({ children, to, className, ...props }) => <a href={to || "#"} className={className} {...props}>{children}</a>;
// ----------------------------------------------------------------------------

// ── Componentes UI (Design System Premium) ────────────

const GlassCard = ({ children, className = "", hoverEffect = true }) => {
  return (
    <div className={`
      relative rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.03] to-transparent backdrop-blur-md overflow-hidden
      ${hoverEffect ? "transition-all duration-500 hover:border-white/20 hover:from-white/[0.08]" : ""}
      ${className}
    `}>
      {children}
    </div>
  );
};

const ButtonPremium = ({ children, variant = "primary", size = "default", className = "", ...props }) => {
  const base = "relative inline-flex items-center justify-center font-bold transition-all duration-300 focus-visible:outline-none rounded-full overflow-hidden group";
  const sizes = { default: "h-12 px-6 text-sm", lg: "h-14 px-8 text-base", sm: "h-10 px-5 text-xs" };
  
  const variants = {
    primary: "bg-[#a3e635] text-black hover:bg-[#8ecb2f] shadow-[0_0_30px_rgba(163,230,53,0.3)] hover:shadow-[0_0_40px_rgba(163,230,53,0.5)] hover:-translate-y-0.5",
    outline: "border border-white/20 bg-black/50 text-white hover:bg-white/10 backdrop-blur-md",
    ghost: "text-zinc-400 hover:text-white hover:bg-white/5",
  };

  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      {variant === "primary" && (
        <span className="absolute inset-0 w-full h-full bg-gradient-to-t from-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

/* ─── Efeitos de Brilho de Fundo ─── */
const BackgroundGlow = ({ className = "" }) => (
  <div className={`absolute pointer-events-none ${className}`}>
    <div className="w-full h-full bg-[#a3e635] rounded-full blur-[150px] opacity-[0.15] mix-blend-screen" />
  </div>
);

/* ─── Navbar ─── */
function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const links = ["Soluções", "Vantagens", "Planos", "Testemunhos"];

  return (
    <nav className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 border-b ${scrolled ? "bg-black/60 backdrop-blur-xl border-white/10 py-3" : "bg-transparent border-transparent py-5"}`}>
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6">
        <span className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#a3e635] to-[#7aa827] flex items-center justify-center shadow-[0_0_15px_rgba(163,230,53,0.5)]">
            <Zap size={16} className="text-black fill-black" />
          </div>
          <span className="text-white">Restaurant<span className="text-[#a3e635]">OS</span></span>
        </span>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-10 bg-white/5 px-8 py-2.5 rounded-full border border-white/10 backdrop-blur-md">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase().replace(/ /g, "-")}`} className="text-xs font-bold text-zinc-300 hover:text-white transition-colors uppercase tracking-widest">
              {l}
            </a>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          <ButtonPremium variant="ghost" onClick={() => navigate("/login")}>Entrar</ButtonPremium>
          <ButtonPremium onClick={() => navigate("/cadastro")}>Começar Grátis</ButtonPremium>
        </div>

        {/* Mobile toggle */}
        <button className="md:hidden text-white p-2" onClick={() => setOpen(!open)}>
          {open ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      {open && (
        <div className="md:hidden absolute top-full left-0 w-full bg-[#0a0a0a] border-b border-white/10 px-6 pb-8 pt-4 space-y-6 shadow-2xl">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase().replace(/ /g, "-")}`} className="block text-sm font-bold text-zinc-400 uppercase tracking-widest" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          <div className="flex flex-col gap-3 pt-4 border-t border-white/10">
            <ButtonPremium variant="outline" className="w-full" onClick={() => navigate("/login")}>Entrar</ButtonPremium>
            <ButtonPremium className="w-full" onClick={() => navigate("/cadastro")}>Começar Grátis</ButtonPremium>
          </div>
        </div>
      )}
    </nav>
  );
}

/* ─── Hero Section ─── */
function Hero() {
  const navigate = useNavigate();
  return (
    <section className="relative pt-40 pb-20 md:pt-52 md:pb-32 overflow-hidden bg-black flex flex-col items-center">
      {/* Luz ambiente de fundo (Glow Topo) */}
      <BackgroundGlow className="top-[-10%] left-1/2 -translate-x-1/2 w-[800px] h-[500px]" />
      
      {/* Grid Pattern subtil de fundo */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] pointer-events-none" />

      <div className="relative mx-auto max-w-5xl px-6 text-center z-10 flex flex-col items-center">
        
        <div className="inline-flex items-center gap-2 rounded-full border border-[#a3e635]/30 bg-[#a3e635]/10 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-8 animate-in fade-in slide-in-from-bottom-4 duration-700 backdrop-blur-md">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#a3e635] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#a3e635]"></span>
          </span>
          A Revolução no Food Service
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-8xl font-extrabold tracking-tighter leading-[1.05] text-white animate-in fade-in slide-in-from-bottom-6 duration-700 delay-150 max-w-4xl mx-auto">
          Faça a gestão mais rápida. <br />
          <span className="bg-gradient-to-r from-white via-[#a3e635] to-[#7aa827] bg-clip-text text-transparent">
            Lucre muito mais.
          </span>
        </h1>

        <p className="mt-8 max-w-2xl text-lg text-zinc-400 md:text-xl font-medium animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300 mx-auto">
          Uma plataforma inteligente e sombria desenhada para donos que exigem precisão. Comandas, inventário e financeiro num só lugar.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-10 duration-700 delay-500 w-full sm:w-auto">
          <ButtonPremium size="lg" onClick={() => navigate("/cadastro")} className="w-full sm:w-auto text-base">
            Começar Agora
            <ArrowRight size={18} />
          </ButtonPremium>
          <ButtonPremium size="lg" variant="outline" className="w-full sm:w-auto text-base">
            <PlayCircle size={18} /> Ver Demo
          </ButtonPremium>
        </div>

        {/* Mockup do Sistema com Efeito de Fade na Base */}
        <div className="mt-20 w-full relative max-w-5xl animate-in fade-in zoom-in-95 duration-1000 delay-700">
          <BackgroundGlow className="top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[300px]" />
          
          <div className="relative rounded-t-[2rem] border-x border-t border-white/10 bg-[#0a0a0a] p-2 shadow-2xl shadow-[#a3e635]/20 [mask-image:linear-gradient(to_bottom,black_40%,transparent_100%)] h-[400px] overflow-hidden">
            {/* Fake Dashboard */}
            <div className="rounded-t-[1.5rem] bg-[#141414] border border-white/5 h-full flex flex-col">
              <div className="flex items-center gap-3 px-6 py-4 border-b border-white/5 bg-[#0a0a0a]">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-white/20" />
                  <div className="w-3 h-3 rounded-full bg-white/20" />
                  <div className="w-3 h-3 rounded-full bg-white/20" />
                </div>
                <div className="flex-1 flex justify-center">
                  <div className="w-64 h-6 rounded-md bg-white/5 border border-white/5 flex items-center justify-center px-3 gap-2">
                    <Lock size={10} className="text-zinc-500" />
                    <span className="text-[10px] text-zinc-500 font-mono">app.restaurantos.com</span>
                  </div>
                </div>
              </div>
              <div className="p-8 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="md:col-span-2 bg-[#a3e635] rounded-2xl p-6 flex flex-col justify-between h-40 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-white/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
                  <div className="flex justify-between items-start relative z-10">
                    <div className="w-10 h-10 bg-black/10 rounded-full flex items-center justify-center"><DollarSign className="text-zinc-900" size={20} /></div>
                    <span className="text-[10px] font-bold uppercase tracking-widest bg-zinc-950 text-[#a3e635] px-3 py-1 rounded-full">HOJE</span>
                  </div>
                  <div className="relative z-10">
                    <p className="text-xs font-bold text-zinc-800 uppercase tracking-widest mb-1">Faturamento Bruto</p>
                    <p className="text-4xl font-extrabold text-zinc-950 tracking-tighter">R$ 42.850</p>
                  </div>
                </div>
                <div className="md:col-span-1 bg-[#1a1a1a] border border-white/5 rounded-2xl p-6 flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Comandas</p>
                  <p className="text-3xl font-extrabold text-white">328</p>
                </div>
                <div className="md:col-span-1 bg-[#1a1a1a] border border-white/5 rounded-2xl p-6 flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mb-2">Ticket Médio</p>
                  <p className="text-3xl font-extrabold text-white">R$ 130</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Marcas / Social Proof ─── */
function Brands() {
  return (
    <div className="border-y border-white/5 bg-black py-10 relative overflow-hidden flex justify-center">
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-black to-transparent z-10" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-black to-transparent z-10" />
      
      <div className="flex flex-col items-center max-w-7xl px-6 w-full">
        <p className="text-[10px] font-bold uppercase tracking-widest text-zinc-600 mb-6 text-center">
          Confiado por mais de 500+ restaurantes e franquias visionárias
        </p>
        <div className="flex items-center justify-center gap-12 sm:gap-24 opacity-40 grayscale flex-wrap">
          {/* Fakes logos usando texto para efeito visual */}
          <span className="text-xl font-bold tracking-tighter">BurgerHouse</span>
          <span className="text-xl font-black italic tracking-widest">SUSHI.CO</span>
          <span className="text-xl font-light uppercase tracking-widest">Grill & Co</span>
          <span className="text-xl font-semibold">Espetaria</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Problema / Solução (Por que nos escolhem) ─── */
function WhyStickWithUs() {
  const points = [
    {
      title: "Implementação Imediata",
      desc: "Sem hardware especial necessário. Funciona em qualquer tablet ou computador que já possua na loja.",
      icon: Settings,
      glow: "from-blue-500/20"
    },
    {
      title: "Cozinha Sincronizada",
      desc: "Os pedidos fluem do salão para os monitores KDS instantaneamente. Acabaram-se os papéis perdidos.",
      icon: Zap,
      glow: "from-[#a3e635]/20"
    },
    {
      title: "Retorno Máximo de Investimento",
      desc: "Evite o desperdício controlando cada grama do inventário com fichas técnicas dinâmicas.",
      icon: TrendingUp,
      glow: "from-emerald-500/20"
    },
    {
      title: "Visibilidade e Confiança",
      desc: "Caixa cego e reconciliações automatizadas para ter a certeza absoluta que o dinheiro entra na conta.",
      icon: ShieldCheck,
      glow: "from-amber-500/20"
    }
  ];

  return (
    <section id="solucoes" className="py-32 bg-black relative">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-20 max-w-3xl mx-auto">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">Porquê os clientes ficam</p>
          <h2 className="text-4xl font-extrabold tracking-tight md:text-6xl text-white">
            Não se contente com <br className="hidden md:block" />sistemas antigos e lentos.
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {points.map((p, i) => (
            <GlassCard key={i} className={`p-8 group`}>
              <div className={`absolute top-0 inset-x-0 h-32 bg-gradient-to-b ${p.glow} to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />
              
              <div className="relative z-10 flex flex-col h-full">
                <div className="mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1a1a1a] border border-white/10 group-hover:border-[#a3e635]/50 transition-colors shadow-xl">
                  <p.icon size={24} className="text-white group-hover:text-[#a3e635] transition-colors" />
                </div>
                <h3 className="text-lg font-bold text-white mb-3 tracking-tight">{p.title}</h3>
                <p className="text-sm font-medium text-zinc-400 leading-relaxed flex-1">{p.desc}</p>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Funcionalidades (O Processo) ─── */
function TheProcess() {
  const steps = [
    { icon: ClipboardList, title: "Salão", desc: "Comandas abertas com rapidez e enviadas em tempo real." },
    { icon: ChefHat, title: "Produção", desc: "KDS organiza a fila para os cozinheiros não se perderem." },
    { icon: CheckCircle2, title: "Entrega", desc: "O balcão recebe notificação e finaliza a faturação." },
  ];

  return (
    <section id="vantagens" className="py-32 bg-[#0a0a0a] relative border-t border-white/5">
      <BackgroundGlow className="top-1/2 right-0 w-[600px] h-[600px] translate-x-1/2 -translate-y-1/2 opacity-10" />
      
      <div className="mx-auto max-w-7xl px-6 relative z-10">
        <div className="text-center mb-20 max-w-3xl mx-auto">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[#a3e635] mb-4">O Processo Rápido, Claro, Feito</p>
          <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl text-white">
            Pensamos profundamente antes <br/>de desenhar a experiência.
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3 relative">
          {steps.map((s, i) => (
            <GlassCard key={i} className="p-10 text-center flex flex-col items-center justify-center">
              <div className="relative mb-8">
                <div className="absolute inset-0 bg-[#a3e635] blur-[30px] opacity-20" />
                <div className="relative h-20 w-20 flex items-center justify-center rounded-[2rem] bg-gradient-to-br from-[#1a1a1a] to-black border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
                  <s.icon size={32} className="text-[#a3e635]" />
                </div>
              </div>
              <h3 className="text-xl font-bold text-white mb-3">{s.title}</h3>
              <p className="text-sm font-medium text-zinc-500 leading-relaxed">{s.desc}</p>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Pricing ─── */
function Pricing() {
  const [annual, setAnnual] = useState(true);
  const plans = [
    {
      name: "Starter Plan",
      price: annual ? 97 : 127,
      desc: "A fundação para pequenos negócios e cafés.",
      features: ["1 Loja", "300 Comandas/mês", "Ecrã Balcão (PDV)", "Apoio via Email"],
      cta: "Escolher Starter",
      highlight: false,
    },
    {
      name: "Pro Plan",
      price: annual ? 197 : 247,
      desc: "Para operações intensas que exigem o máximo.",
      features: ["Lojas Ilimitadas", "Comandas Ilimitadas", "Monitores KDS e Cozinha", "Fichas Técnicas", "Dashboard Financeiro", "Apoio Prioritário"],
      cta: "Escolher Pro",
      highlight: true,
    },
    {
      name: "Scale Plan",
      price: annual ? 397 : 497,
      desc: "Poder total para redes e franchisings.",
      features: ["Integrações API", "Painel Consolidado de Redes", "Gestor de Conta Dedicado", "Onboarding Guiado", "Desenvolvimento Prioritário"],
      cta: "Escolher Scale",
      highlight: false,
    },
  ];

  return (
    <section id="planos" className="py-32 bg-black relative border-t border-white/5">
      <BackgroundGlow className="top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] opacity-[0.05]" />
      
      <div className="mx-auto max-w-7xl px-6 relative z-10">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-extrabold tracking-tight md:text-5xl text-white mb-6">
            Preços simples que se adaptam.
          </h2>
          <div className="inline-flex items-center gap-4 rounded-full border border-white/10 bg-[#141414] p-2 pl-6 pr-2 mx-auto">
            <span className={`text-xs font-bold uppercase tracking-widest ${!annual ? "text-white" : "text-zinc-600"}`}>Mensal</span>
            <SwitchOS checked={annual} onCheckedChange={setAnnual} />
            <span className={`text-xs font-bold uppercase tracking-widest flex items-center gap-2 ${annual ? "text-white" : "text-zinc-600"}`}>
              Anual <span className="bg-white/10 text-white px-2 py-1 rounded-full text-[10px]">-20%</span>
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <GlassCard
              key={plan.name}
              className={`p-10 ${plan.highlight ? "border-[#a3e635]/50 shadow-[0_0_50px_rgba(163,230,53,0.1)] lg:-translate-y-4" : ""}`}
            >
              {plan.highlight && (
                <div className="absolute inset-0 bg-gradient-to-b from-[#a3e635]/10 to-transparent pointer-events-none" />
              )}
              
              <div className="relative z-10 flex flex-col h-full">
                <div className="mb-6 flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${plan.highlight ? "bg-[#a3e635] text-black" : "bg-white/10 text-white"}`}>
                    <Package size={16} />
                  </div>
                  <h3 className="text-xl font-extrabold text-white">{plan.name}</h3>
                </div>
                
                <div className="mb-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-white tracking-tighter">R${plan.price}</span>
                    <span className="text-zinc-500 font-bold text-sm">/mês</span>
                  </div>
                </div>
                
                <p className="text-sm font-medium text-zinc-400 mb-8 border-b border-white/10 pb-8">{plan.desc}</p>
                
                <ul className="flex-1 space-y-4 mb-10">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-3 text-sm font-medium text-zinc-300">
                      <div className="w-4 h-4 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                        <Check size={10} className="text-[#a3e635]" />
                      </div>
                      {f}
                    </li>
                  ))}
                </ul>
                
                <ButtonPremium
                  className="w-full h-14"
                  variant={plan.highlight ? "primary" : "outline"}
                >
                  {plan.cta}
                </ButtonPremium>
              </div>
            </GlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── CTA Final / FAQ Style ─── */
function FinalCTA() {
  const navigate = useNavigate();
  return (
    <section className="py-32 bg-[#0a0a0a] border-t border-white/5 relative overflow-hidden flex justify-center">
      <BackgroundGlow className="bottom-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] translate-y-1/2 opacity-30" />
      
      <div className="mx-auto max-w-4xl px-6 relative z-10 text-center flex flex-col items-center">
        <div className="mb-8 relative">
          <div className="absolute inset-0 bg-[#a3e635] blur-[40px] opacity-20 rounded-full" />
          <div className="relative w-24 h-24 rounded-full bg-gradient-to-b from-[#2a2a2a] to-[#141414] border border-white/10 flex items-center justify-center mx-auto shadow-2xl">
            <Rocket size={40} className="text-[#a3e635]" />
          </div>
        </div>
        
        <h2 className="text-4xl font-extrabold tracking-tight md:text-6xl text-white mb-6 leading-tight">
          Pronto para lançar algo<br/>que realmente funciona?
        </h2>
        <p className="text-lg text-zinc-400 font-medium max-w-2xl mx-auto mb-10">
          Deixe que o RestaurantOS cuide das complexidades operacionais, para que você possa focar em escalar o seu império.
        </p>
        
        <ButtonPremium size="lg" onClick={() => navigate("/cadastro")} className="px-12 text-lg h-16 w-full sm:w-auto">
          Começar a Usar Agora
        </ButtonPremium>
      </div>
    </section>
  );
}

/* ─── Footer ─── */
function Footer() {
  const cols = [
    { title: "Produto", links: ["App Cozinha", "App Balcão", "Inventário", "Financeiro"] },
    { title: "Recursos", links: ["Base de Conhecimento", "Blog", "Changelog", "API"] },
    { title: "Empresa", links: ["Sobre nós", "Carreiras", "Parceiros", "Contacto"] },
  ];

  return (
    <footer className="bg-black pt-20 pb-10 border-t border-white/5 relative z-10">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid gap-12 sm:grid-cols-2 lg:grid-cols-5 lg:gap-8 mb-16">
          <div className="lg:col-span-2">
            <span className="text-xl font-extrabold tracking-tight flex items-center gap-2 mb-4">
              <div className="w-6 h-6 rounded-lg bg-[#a3e635] flex items-center justify-center">
                <Zap size={12} className="text-zinc-950 fill-zinc-950" />
              </div>
              <span className="text-white">Restaurant<span className="text-[#a3e635]">OS</span></span>
            </span>
            <p className="text-sm font-medium text-zinc-500 leading-relaxed max-w-xs">
              A espinha dorsal das operações de restauração que crescem de forma inteligente.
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
          <p className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">
            &copy; {new Date().getFullYear()} RestaurantOS. Todos os direitos reservados.
          </p>
          <div className="flex gap-6">
            {["X (Twitter)", "Instagram", "LinkedIn"].map((s) => (
              <a key={s} href="#" className="text-[10px] font-bold text-zinc-500 hover:text-white uppercase tracking-widest transition-colors">{s}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ─── Page ─── */
export default function App() {
  return (
    <div className="min-h-screen bg-black text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635]">
      <Navbar />
      <Hero />
      <Brands />
      <WhyStickWithUs />
      <TheProcess />
      <Pricing />
      <FinalCTA />
      <Footer />
    </div>
  );
}


