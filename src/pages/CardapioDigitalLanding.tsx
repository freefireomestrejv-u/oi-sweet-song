import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ScrollReveal } from "@/components/ScrollReveal";
import { WordReveal } from "@/components/WordReveal";
import { AnimatedCounter } from "@/components/AnimatedCounter";
import { motion } from "framer-motion";
import { getDataBrasilia } from "@/utils/dataBrasilia";
import {
  Menu, X, ChevronRight, ChevronDown, Check, ArrowRight, Zap,
  Star, Smartphone, Clock, Palette, QrCode, ShoppingBag,
  UtensilsCrossed, Eye, MessageCircle, Gift, BarChart3,
  DollarSign, Package, ClipboardList, TrendingUp, HelpCircle,
  Lock, Layers, Image, Tag, Search, Filter, Bell
} from "lucide-react";

// ── Shared Design Components ──

const ButtonPremium = ({ children, variant = "primary", size = "default", className = "", ...props }: any) => {
  const base = "relative inline-flex items-center justify-center font-black transition-all duration-300 focus-visible:outline-none rounded-full overflow-hidden group tracking-tight";
  const sizes: Record<string, string> = { default: "h-12 px-8 text-sm", lg: "h-14 px-10 text-base", sm: "h-10 px-5 text-xs" };
  const variants: Record<string, string> = {
    primary: "bg-[#a3e635] text-black hover:bg-[#b4f34d] shadow-[0_0_40px_rgba(163,230,53,0.3)] hover:-translate-y-1",
    outline: "border border-white/10 bg-white/5 text-white hover:bg-white/10 backdrop-blur-md hover:border-white/20",
  };
  return (
    <button className={`${base} ${sizes[size]} ${variants[variant]} ${className}`} {...props}>
      <span className="absolute inset-0 -translate-x-full animate-[shimmer_3s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-white/20 to-transparent will-change-transform" />
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};

const GlassCard = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`relative rounded-[2rem] border border-white/5 bg-[#0a0a0a]/50 backdrop-blur-md overflow-hidden transition-all duration-500 hover:border-[#a3e635]/30 hover:bg-[#0a0a0a]/80 ${className}`}>
    {children}
  </div>
);

// ── Navbar ──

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
    { label: "Funcionalidades", href: "#funcionalidades" },
    { label: "Bônus", href: "#bonus" },
    { label: "Preço", href: "#preco" },
    { label: "Dúvidas", href: "#faq" },
  ];

  return (
    <nav className="fixed top-6 inset-x-0 z-50 px-4 sm:px-6 flex justify-center">
      <div className={`flex w-full max-w-5xl items-center justify-between px-6 py-3 rounded-full border transition-all duration-500 ${scrolled ? "bg-black/60 backdrop-blur-2xl border-white/10 shadow-2xl" : "bg-white/[0.03] backdrop-blur-md border-white/5"}`}>
        <a href="/" className="flex items-center">
          <img src="/logo-vaibly.png" alt="Vaibly" className="w-8 h-8 object-contain" width={32} height={32} loading="eager" />
        </a>

        <div className="hidden md:flex items-center gap-8">
          {links.map(l => (
            <a key={l.label} href={l.href} className="text-[10px] font-black text-zinc-400 hover:text-white transition-colors uppercase tracking-[0.2em]">{l.label}</a>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <ButtonPremium variant="outline" size="sm" onClick={() => navigate("/login")} className="px-5">Entrar</ButtonPremium>
          <ButtonPremium size="sm" onClick={() => document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" })} className="px-5 whitespace-nowrap hidden sm:inline-flex">Quero Meu Cardápio</ButtonPremium>
          <button className="md:hidden text-white ml-2" onClick={() => setOpen(!open)} aria-label={open ? "Fechar" : "Menu"}>
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden absolute top-20 left-0 right-0 p-6 bg-black/95 backdrop-blur-3xl border border-white/10 rounded-[2rem] space-y-6 mx-4 text-center shadow-2xl">
          {links.map(l => (
            <a key={l.label} href={l.href} className="block text-xs font-bold text-zinc-400 uppercase tracking-widest" onClick={() => setOpen(false)}>{l.label}</a>
          ))}
          <ButtonPremium className="w-full" onClick={() => { setOpen(false); document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" }); }}>Quero Meu Cardápio</ButtonPremium>
        </div>
      )}
    </nav>
  );
}

// ── Hero ──

function Hero() {
  return (
    <section className="relative pt-44 sm:pt-48 pb-20 md:pt-52 md:pb-32 overflow-hidden bg-black flex flex-col items-center px-6">
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute inset-0 bg-gradient-to-b from-black via-black/80 to-[#0a0a0a]" />
      </div>
      <div className="absolute top-0 left-0 w-[900px] h-[900px] pointer-events-none z-[1] -translate-x-[20%] -translate-y-[15%]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_30%,rgba(163,230,53,0.12)_0%,rgba(163,230,53,0.04)_40%,transparent_70%)] rotate-[-10deg]" />
      </div>

      <div className="relative mx-auto max-w-4xl text-center z-20 flex flex-col items-center w-full">
        <ScrollReveal>
          <div className="inline-flex items-center gap-2 rounded-full border border-[#a3e635]/20 bg-[#a3e635]/5 px-5 py-2.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#a3e635] mb-8 backdrop-blur-md">
            <Smartphone size={14} /> Pronto em 10 minutos pelo celular
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <WordReveal
            as="h1"
            text="Seu cardápio digital profissional no ar em minutos"
            className="text-3xl sm:text-5xl md:text-6xl font-black tracking-tighter text-white max-w-4xl mb-6 leading-[1.1]"
          />
        </ScrollReveal>

        <ScrollReveal delay={0.2}>
          <p className="max-w-2xl text-zinc-400 text-sm md:text-lg font-medium leading-relaxed mb-10 px-4">
            Crie um cardápio bonito, rápido e funcional para o seu restaurante, lanchonete ou food truck. 
            Sem complicação, sem app para baixar — tudo pelo celular. Pedido direto no WhatsApp.
          </p>
        </ScrollReveal>

        <ScrollReveal delay={0.3}>
          <div className="flex flex-col sm:flex-row gap-4 mb-16 w-full sm:w-auto px-6 sm:px-0">
            <ButtonPremium size="lg" onClick={() => document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" })} className="w-full sm:w-auto sm:px-12 group">
              Criar Meu Cardápio Agora
              <ChevronRight size={20} className="transition-transform group-hover:translate-x-1" />
            </ButtonPremium>
          </div>
        </ScrollReveal>

        {/* Phone mockup */}
        <ScrollReveal delay={0.4}>
          <div className="relative mx-auto w-[280px] sm:w-[320px]">
            <div className="absolute -inset-8 bg-[#a3e635]/10 blur-[80px] rounded-full pointer-events-none" />
            <div className="relative rounded-[2.5rem] border-[3px] border-white/10 bg-[#111] overflow-hidden shadow-2xl">
              <div className="h-8 bg-[#111] flex items-center justify-center">
                <div className="w-20 h-5 bg-black rounded-full" />
              </div>
              <div className="px-4 pb-6 space-y-3">
                {/* Simulated menu */}
                <div className="rounded-xl bg-white/5 p-3 border border-white/5">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 rounded-full bg-[#a3e635]/20 flex items-center justify-center">
                      <UtensilsCrossed size={14} className="text-[#a3e635]" />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-white">Meu Restaurante</p>
                      <p className="text-[8px] text-zinc-500">Aberto agora</p>
                    </div>
                  </div>
                  <div className="flex gap-2 mb-3">
                    {["Lanches", "Bebidas", "Sobremesas"].map(c => (
                      <span key={c} className={`text-[7px] font-bold px-2 py-1 rounded-full ${c === "Lanches" ? "bg-[#a3e635] text-black" : "bg-white/5 text-zinc-400"}`}>{c}</span>
                    ))}
                  </div>
                  {[
                    { name: "X-Burguer", price: "R$ 22,90", badge: "Mais pedido" },
                    { name: "X-Salada", price: "R$ 25,90", badge: "" },
                    { name: "Açaí 500ml", price: "R$ 18,00", badge: "Promoção" },
                  ].map(item => (
                    <div key={item.name} className="flex items-center justify-between py-2 border-t border-white/5">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-lg bg-white/5" />
                        <div>
                          <p className="text-[9px] font-bold text-white">{item.name}</p>
                          {item.badge && <span className="text-[6px] font-black text-[#a3e635] uppercase">{item.badge}</span>}
                        </div>
                      </div>
                      <span className="text-[9px] font-black text-[#a3e635]">{item.price}</span>
                    </div>
                  ))}
                </div>
                <div className="rounded-xl bg-[#a3e635] p-3 flex items-center justify-center gap-2">
                  <MessageCircle size={12} className="text-black" />
                  <span className="text-[9px] font-black text-black uppercase tracking-wider">Enviar Pedido via WhatsApp</span>
                </div>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

// ── Stats ──

function Stats() {
  const stats = [
    { num: 500, suffix: "+", label: "Cardápios criados" },
    { num: 10, suffix: " min", label: "Tempo médio de criação" },
    { num: 4.9, suffix: "", decimals: 1, label: "Avaliação dos clientes", icon: <Star size={14} className="text-[#a3e635] fill-[#a3e635]" /> },
    { num: 0, suffix: "", label: "Apps para baixar", customDisplay: "ZERO" },
  ];

  return (
    <section className="border-y border-white/5 bg-[#141414]/50 py-14">
      <div className="mx-auto max-w-6xl px-6 grid grid-cols-2 md:grid-cols-4 gap-8">
        {stats.map((s, i) => (
          <ScrollReveal key={s.label} delay={i * 0.1}>
            <div className="text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                {s.customDisplay ? (
                  <span className="text-3xl font-extrabold text-white tracking-tight">{s.customDisplay}</span>
                ) : (
                  <AnimatedCounter value={s.num} suffix={s.suffix} decimals={s.decimals || 0} className="text-3xl font-extrabold text-white tracking-tight" />
                )}
                {s.icon}
              </div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-zinc-500">{s.label}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}

// ── Features ──

function Features() {
  const features = [
    { icon: Palette, title: "Personalização completa", desc: "Logo, banner, cores, tema claro ou escuro. Seu cardápio com a cara do seu negócio." },
    { icon: Layers, title: "Categorias organizadas", desc: "Crie quantas categorias quiser e organize seus produtos de forma clara e intuitiva." },
    { icon: Image, title: "Fotos dos produtos", desc: "Adicione fotos reais dos seus pratos. O cliente come com os olhos primeiro." },
    { icon: Tag, title: "Badges inteligentes", desc: "Marque itens como 'Mais pedido', 'Promoção', 'Recomendado' ou 'Novidade' e destaque o que importa." },
    { icon: Search, title: "Busca e filtros", desc: "Seus clientes encontram o que querem em segundos com busca por nome e filtros por categoria." },
    { icon: MessageCircle, title: "Pedido via WhatsApp", desc: "O cliente monta o pedido, escolhe adicionais, adiciona observações e envia tudo formatado no WhatsApp." },
    { icon: ShoppingBag, title: "Carrinho completo", desc: "Carrinho com resumo, quantidades, observações por item e cálculo automático do total." },
    { icon: Clock, title: "Horários de funcionamento", desc: "Configure seus horários e o cardápio mostra automaticamente se está aberto ou fechado." },
    { icon: QrCode, title: "Link e QR Code", desc: "Compartilhe por link direto ou QR Code impresso. Sem app, sem download — abre no navegador." },
    { icon: Eye, title: "Itens esgotados", desc: "Marque produtos como esgotados sem tirá-los do cardápio. O cliente vê, mas não pode pedir." },
    { icon: Bell, title: "Variações de produto", desc: "Tamanhos, sabores, opções — configure variações com preços diferentes para cada item." },
    { icon: Filter, title: "Adicionais por produto", desc: "Configure grupos de adicionais (ex: molho extra, queijo) com preços e limites de seleção." },
  ];

  return (
    <section id="funcionalidades" className="py-24 md:py-32 bg-black px-6">
      <div className="mx-auto max-w-6xl">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Tudo que você precisa</p>
            <WordReveal as="h2" text="Um cardápio completo de verdade" className="text-3xl sm:text-5xl font-black tracking-tighter text-white mb-4" />
            <p className="text-zinc-400 text-sm md:text-base font-medium max-w-2xl mx-auto">
              Não é só uma lista de produtos. É uma experiência profissional para o seu cliente.
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <ScrollReveal key={f.title} delay={i * 0.05}>
              <GlassCard className="p-6 lg:p-8 h-full">
                <div className="w-12 h-12 rounded-2xl bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center mb-5">
                  <f.icon size={22} className="text-[#a3e635]" />
                </div>
                <h3 className="text-base font-black text-white mb-2 tracking-tight">{f.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{f.desc}</p>
              </GlassCard>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── How it works ──

function HowItWorks() {
  const steps = [
    { num: "01", title: "Crie sua conta", desc: "Escolha seu plano, pague e receba o acesso por e-mail em segundos." },
    { num: "02", title: "Configure pelo celular", desc: "Adicione logo, banner, cores e crie suas categorias e produtos direto do celular." },
    { num: "03", title: "Compartilhe o link", desc: "Seu cardápio ganha um link personalizado. Compartilhe nas redes ou imprima o QR Code." },
    { num: "04", title: "Receba pedidos", desc: "Clientes montam o pedido e enviam direto no seu WhatsApp, formatado e pronto." },
  ];

  return (
    <section className="py-24 md:py-32 bg-[#0a0a0a] px-6">
      <div className="mx-auto max-w-5xl">
        <ScrollReveal>
          <div className="text-center mb-20">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Simples assim</p>
            <WordReveal as="h2" text="Em 4 passos seu cardápio está no ar" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
          </div>
        </ScrollReveal>

        <div className="grid gap-6 sm:grid-cols-2">
          {steps.map((s, i) => (
            <ScrollReveal key={s.num} delay={i * 0.1}>
              <div className="rounded-[2rem] bg-[#141414] border border-white/5 p-8 hover:border-[#a3e635]/20 transition-all">
                <span className="text-5xl font-black text-[#a3e635]/20 block mb-4">{s.num}</span>
                <h3 className="text-lg font-black text-white mb-2 tracking-tight">{s.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{s.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Bonus Section ──

function BonusSection() {
  const bonuses = [
    { icon: BarChart3, title: "Dashboard completo", desc: "Veja faturamento, lucro, ticket médio e mais em tempo real." },
    { icon: ClipboardList, title: "Comandas inteligentes", desc: "Controle pedidos com comandas digitais, status de produção e histórico." },
    { icon: DollarSign, title: "Controle financeiro", desc: "Gastos fixos e variáveis organizados com ciclo financeiro automático." },
    { icon: Package, title: "Gestão de estoque", desc: "Cadastre produtos, controle quantidades e receba alertas de reposição." },
    { icon: TrendingUp, title: "Caixa e relatórios", desc: "Abertura e fechamento de caixa com conferência e relatórios detalhados." },
    { icon: UtensilsCrossed, title: "Cardápio interno", desc: "Monte seu cardápio de vendas com categorias, preços e promoções." },
  ];

  return (
    <section id="bonus" className="py-24 md:py-32 bg-black px-6 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[60%] h-[200px] bg-[#a3e635]/5 blur-[120px] rounded-full pointer-events-none" />
      <div className="mx-auto max-w-6xl relative z-10">
        <ScrollReveal>
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#a3e635]/30 bg-[#a3e635]/10 px-5 py-2.5 text-xs font-black uppercase tracking-[0.15em] text-[#a3e635] mb-6">
              <Gift size={16} /> Bônus exclusivo incluído
            </div>
            <WordReveal as="h2" text="Você não leva só o cardápio" className="text-3xl sm:text-5xl font-black tracking-tighter text-white mb-4" />
            <p className="text-zinc-400 text-sm md:text-base font-medium max-w-2xl mx-auto">
              Ao contratar o cardápio digital, você ganha acesso completo ao sistema de gestão do Vaibly com todas essas ferramentas incluídas:
            </p>
          </div>
        </ScrollReveal>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mt-12">
          {bonuses.map((b, i) => (
            <ScrollReveal key={b.title} delay={i * 0.08}>
              <div className="rounded-[2rem] border border-[#a3e635]/10 bg-[#0a0a0a]/80 p-6 lg:p-8 hover:border-[#a3e635]/30 transition-all group">
                <div className="w-10 h-10 rounded-xl bg-[#a3e635]/10 flex items-center justify-center mb-4 group-hover:bg-[#a3e635]/20 transition-colors">
                  <b.icon size={20} className="text-[#a3e635]" />
                </div>
                <h3 className="text-base font-black text-white mb-1.5 tracking-tight">{b.title}</h3>
                <p className="text-sm text-zinc-400 leading-relaxed">{b.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>

        <ScrollReveal delay={0.3}>
          <p className="text-center text-xs text-zinc-500 font-bold mt-10 uppercase tracking-widest">
            Tudo isso incluso no mesmo plano — sem custo extra
          </p>
        </ScrollReveal>
      </div>
    </section>
  );
}

// ── Pricing ──

function Pricing() {
  const navigate = useNavigate();

  const included = [
    "Cardápio digital com link personalizado",
    "Temas claro e escuro",
    "Pedidos via WhatsApp",
    "Categorias e produtos ilimitados (até 30)",
    "Fotos, badges e variações",
    "Adicionais e observações por item",
    "Dashboard de gestão completo",
    "Comandas digitais (até 100/mês)",
    "Controle financeiro básico",
    "Gestão de estoque",
    "Caixa com conferência",
    "7 dias de garantia total",
  ];

  return (
    <section id="preco" className="py-24 md:py-32 bg-[#0a0a0a] px-6">
      <div className="mx-auto max-w-xl">
        <ScrollReveal>
          <div className="text-center mb-12">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Investimento</p>
            <WordReveal as="h2" text="Tudo isso por apenas" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
          </div>
        </ScrollReveal>

        <ScrollReveal delay={0.15}>
          <div className="rounded-[2.5rem] border border-[#a3e635]/30 bg-[#0a0a0a] p-8 sm:p-10 relative overflow-hidden shadow-[0_0_80px_rgba(163,230,53,0.08)]">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#a3e63510,transparent_60%)]" />
            <div className="relative z-10">
              <div className="text-center mb-8">
                <div className="flex items-baseline justify-center gap-1 mb-2">
                  <span className="text-sm text-zinc-500 font-bold">R$</span>
                  <span className="text-6xl sm:text-7xl font-black text-white tracking-tighter">47</span>
                  <span className="text-sm text-zinc-500 font-bold">/mês</span>
                </div>
                <p className="text-xs text-zinc-500 font-bold">Plano Início — Cancele quando quiser</p>
              </div>

              <div className="space-y-3 mb-8">
                {included.map(item => (
                  <div key={item} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-[#a3e635]/10 flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} className="text-[#a3e635]" />
                    </div>
                    <span className="text-sm text-zinc-300 font-medium">{item}</span>
                  </div>
                ))}
              </div>

              <ButtonPremium size="lg" className="w-full" onClick={() => navigate("/cadastro")}>
                Começar Agora <ArrowRight size={20} />
              </ButtonPremium>

              <p className="text-center text-[10px] text-zinc-600 font-bold uppercase tracking-widest mt-4">
                Garantia de 7 dias · Sem multa de cancelamento
              </p>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}

// ── Testimonials ──

function Testimonials() {
  const testimonials = [
    { name: "Carla Souza", role: "Lanchonete da Carla", text: "Montei meu cardápio em menos de 10 minutos. Agora meus clientes pedem pelo link e chega tudo certinho no WhatsApp." },
    { name: "Marcos Lima", role: "Espetaria do Marcos", text: "Antes eu imprimia cardápio toda semana. Agora altero tudo pelo celular em segundos. Muito prático!" },
    { name: "Ana Costa", role: "Café & Cia", text: "O melhor foi descobrir que veio com dashboard, controle de caixa e tudo mais. Paguei pelo cardápio e ganhei o sistema inteiro." },
  ];

  return (
    <section className="py-24 md:py-32 bg-black px-6">
      <div className="mx-auto max-w-6xl">
        <ScrollReveal>
          <div className="text-center mb-16">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Quem já usa, aprova</p>
            <WordReveal as="h2" text="O que nossos clientes dizem" className="text-3xl sm:text-5xl font-black tracking-tighter text-white" />
          </div>
        </ScrollReveal>

        <div className="grid gap-6 md:grid-cols-3">
          {testimonials.map(t => (
            <ScrollReveal key={t.name}>
              <GlassCard className="p-8 flex flex-col justify-between h-full">
                <div>
                  <div className="flex gap-1.5 mb-6">
                    {[...Array(5)].map((_, i) => <Star key={i} size={14} className="text-[#a3e635] fill-[#a3e635]" />)}
                  </div>
                  <p className="text-sm text-zinc-300 leading-relaxed mb-6 italic">"{t.text}"</p>
                </div>
                <div className="flex items-center gap-3 border-t border-white/5 pt-5 mt-auto">
                  <div className="h-10 w-10 rounded-xl bg-[#141414] border border-white/10 flex items-center justify-center text-white font-bold text-sm">
                    {t.name.split(" ").map(n => n[0]).join("")}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{t.name}</p>
                    <p className="text-[10px] text-[#a3e635] font-bold uppercase tracking-widest">{t.role}</p>
                  </div>
                </div>
              </GlassCard>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── FAQ ──

function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const faqs = [
    { q: "Preciso saber programar?", a: "Não! Tudo é feito pelo celular, com formulários simples. Você cadastra nome, foto, preço e pronto." },
    { q: "Meu cliente precisa baixar algum app?", a: "Não. O cardápio abre direto no navegador pelo link. Funciona em qualquer celular." },
    { q: "Posso alterar meu cardápio a qualquer momento?", a: "Sim! Qualquer alteração é feita em tempo real pelo painel admin, direto do celular." },
    { q: "E se eu precisar de mais recursos depois?", a: "Basta fazer upgrade para um plano superior. Seus dados são mantidos e você desbloqueia mais funcionalidades." },
    { q: "Tem contrato ou multa?", a: "Não. Você pode cancelar a qualquer momento sem custo nenhum." },
    { q: "Como recebo os pedidos?", a: "Os pedidos chegam direto no WhatsApp do seu restaurante, formatados com todos os detalhes." },
  ];

  return (
    <section id="faq" className="py-24 md:py-32 bg-[#0a0a0a] px-6">
      <div className="mx-auto max-w-3xl">
        <ScrollReveal>
          <div className="text-center mb-16">
            <p className="text-[10px] font-black uppercase tracking-[0.4em] text-[#a3e635] mb-4">Dúvidas frequentes</p>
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
                <span className="text-sm font-bold text-white">{faq.q}</span>
                <ChevronDown size={18} className={`text-zinc-500 shrink-0 transition-transform duration-300 ${openIndex === i ? "rotate-180 text-[#a3e635]" : ""}`} />
              </div>
              <div className={`overflow-hidden transition-all duration-300 ${openIndex === i ? "max-h-40 pb-6" : "max-h-0"}`}>
                <p className="text-sm text-zinc-400 leading-relaxed px-6">{faq.a}</p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Final CTA ──

function FinalCTA() {
  return (
    <section className="py-20 md:py-32 px-6 bg-black">
      <ScrollReveal>
        <div className="mx-auto max-w-4xl">
          <div className="relative rounded-[3rem] border border-[#a3e635]/20 bg-[#0a0a0a] overflow-hidden p-10 md:p-16 text-center shadow-[0_0_80px_rgba(163,230,53,0.05)]">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#a3e63515,transparent_70%)]" />
            <div className="relative z-10">
              <WordReveal as="h2" text="Seu cardápio digital profissional te espera" className="text-3xl sm:text-5xl font-black tracking-tighter text-white mb-6" />
              <p className="text-base sm:text-lg text-zinc-400 font-medium max-w-xl mx-auto mb-10">
                Pare de perder pedidos por não ter um cardápio digital. Crie o seu em minutos e comece a vender mais hoje.
              </p>
              <ButtonPremium size="lg" onClick={() => document.getElementById("preco")?.scrollIntoView({ behavior: "smooth" })} className="px-12 gap-2">
                Quero Meu Cardápio <ArrowRight size={20} />
              </ButtonPremium>
              <p className="text-[10px] font-black uppercase tracking-widest text-zinc-600 mt-6">
                R$ 47/mês · 7 dias de garantia · Cancele quando quiser
              </p>
            </div>
          </div>
        </div>
      </ScrollReveal>
    </section>
  );
}

// ── Footer ──

function Footer() {
  return (
    <footer className="bg-black pt-16 pb-10 px-6 border-t border-white/5">
      <div className="mx-auto max-w-7xl flex flex-col items-center text-center">
        <span className="text-xl font-black tracking-tighter flex items-center gap-2 mb-4">
          <img src="/logo-vaibly.png" alt="Vaibly" className="w-6 h-6 object-contain" width={24} height={24} loading="lazy" />
          <span className="text-white">Vaibly</span>
        </span>
        <p className="text-xs text-zinc-500 font-medium mb-6">Cardápio digital profissional para restaurantes.</p>
        <a href="https://wa.me/5515998175561" target="_blank" rel="noopener noreferrer" className="text-xs font-black text-[#a3e635] hover:text-[#b4f34d] transition-colors uppercase tracking-widest mb-8">
          Fale com o Suporte →
        </a>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-zinc-700">
          &copy; {getDataBrasilia().getFullYear()} Vaibly · Todos os direitos reservados
        </p>
      </div>
    </footer>
  );
}

// ── Page ──

export default function CardapioDigitalLanding() {
  return (
    <div className="relative min-h-screen bg-black text-zinc-200 font-sans selection:bg-[#a3e635]/30 selection:text-[#a3e635] overflow-x-hidden">
      <Navbar />
      <Hero />
      <Stats />
      <Features />
      <HowItWorks />
      <BonusSection />

      {/* Garantia */}
      <section className="py-20 px-6 bg-black">
        <ScrollReveal>
          <div className="mx-auto max-w-3xl rounded-[2.5rem] bg-[#a3e635] p-8 sm:p-12 text-center">
            <div className="w-16 h-16 rounded-full bg-zinc-950 flex items-center justify-center mx-auto mb-6 shadow-xl">
              <Check size={28} className="text-[#a3e635]" />
            </div>
            <h3 className="text-2xl sm:text-4xl font-black text-zinc-950 tracking-tighter mb-4">7 dias de garantia total</h3>
            <p className="text-base text-zinc-950/70 font-medium max-w-md mx-auto">
              Teste sem risco. Se não gostar, devolvemos <span className="font-black text-zinc-950">100% do valor</span>. Sem perguntas.
            </p>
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
