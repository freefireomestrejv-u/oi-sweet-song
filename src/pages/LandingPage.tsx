import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChefHat, BarChart3, Package, CreditCard, Users, MapPin,
  Star, Check, ArrowRight, Zap, TrendingUp, ShieldCheck,
  Menu, X, ClipboardList, Settings, Rocket
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

/* ─── Navbar ─── */
function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const links = ["Funcionalidades", "Como funciona", "Planos", "Depoimentos"];

  return (
    <nav className="fixed top-0 inset-x-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <span className="text-xl font-bold tracking-tight">
          <span className="text-primary">Vaibly</span>
        </span>

        {/* Desktop */}
        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase().replace(/ /g, "-")}`} className="text-sm text-muted-foreground hover:text-foreground transition-colors">
              {l}
            </a>
          ))}
        </div>
        <div className="hidden md:flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate("/login")}>Entrar</Button>
          <Button size="sm" onClick={() => navigate("/cadastro")} className="bg-primary text-primary-foreground hover:bg-primary/90">
            Começar grátis
          </Button>
        </div>

        {/* Mobile toggle */}
        <button className="md:hidden text-foreground" onClick={() => setOpen(!open)}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="md:hidden border-t border-border bg-background px-6 pb-4 pt-2 space-y-3">
          {links.map((l) => (
            <a key={l} href={`#${l.toLowerCase().replace(/ /g, "-")}`} className="block text-sm text-muted-foreground" onClick={() => setOpen(false)}>
              {l}
            </a>
          ))}
          <div className="flex gap-2 pt-2">
            <Button variant="ghost" size="sm" className="flex-1" onClick={() => navigate("/login")}>Entrar</Button>
            <Button size="sm" className="flex-1 bg-primary text-primary-foreground" onClick={() => navigate("/cadastro")}>Começar grátis</Button>
          </div>
        </div>
      )}
    </nav>
  );
}

/* ─── Hero ─── */
function Hero() {
  const navigate = useNavigate();
  return (
    <section className="relative pt-32 pb-20 md:pt-44 md:pb-32 overflow-hidden">
      {/* Glow bg */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-primary/5 blur-[120px] pointer-events-none" />

      <div className="relative mx-auto max-w-7xl px-6 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 py-1.5 text-xs text-muted-foreground mb-8">
          <Zap size={12} className="text-primary" />
          Plataforma completa para food service
        </div>

        <h1 className="mx-auto max-w-4xl text-4xl font-extrabold tracking-tight sm:text-5xl md:text-6xl lg:text-7xl leading-[1.1]">
          Gerencie seu negócio com{" "}
          <span className="bg-gradient-to-r from-primary to-emerald-400 bg-clip-text text-transparent">
            inteligência total
          </span>
        </h1>

        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl">
          Comandas, estoque, financeiro e relatórios em uma só plataforma.
          Simplifique a operação e maximize seus resultados.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" onClick={() => navigate("/cadastro")} className="bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-8 text-base font-semibold shadow-[0_0_24px_hsl(82_90%_58%/0.3)]">
            Começar gratuitamente
            <ArrowRight size={18} className="ml-2" />
          </Button>
          <Button size="lg" variant="outline" className="h-12 px-8 text-base">
            Ver demonstração
          </Button>
        </div>

        {/* Mockup */}
        <div className="mt-16 mx-auto max-w-5xl">
          <div className="rounded-xl border border-border bg-card/60 backdrop-blur-sm p-2 shadow-2xl shadow-primary/5">
            <div className="rounded-lg bg-card border border-border overflow-hidden">
              {/* Fake toolbar */}
              <div className="flex items-center gap-2 px-4 py-3 border-b border-border">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-destructive/60" />
                  <div className="w-3 h-3 rounded-full bg-warning/60" />
                  <div className="w-3 h-3 rounded-full bg-success/60" />
                </div>
                <div className="flex-1 mx-4">
                  <div className="mx-auto w-64 h-6 rounded-md bg-secondary" />
                </div>
              </div>
              {/* Fake dashboard */}
              <div className="p-6 grid grid-cols-3 gap-4">
                {[
                  { label: "Faturamento", value: "R$ 42.850" },
                  { label: "Comandas", value: "328" },
                  { label: "Ticket Médio", value: "R$ 130,64" },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-lg border border-border bg-secondary/30 p-4">
                    <p className="text-xs text-muted-foreground">{kpi.label}</p>
                    <p className="mt-1 text-xl font-bold text-primary">{kpi.value}</p>
                  </div>
                ))}
                <div className="col-span-2 h-32 rounded-lg border border-border bg-secondary/20 flex items-center justify-center">
                  <BarChart3 size={40} className="text-primary/30" />
                </div>
                <div className="h-32 rounded-lg border border-border bg-secondary/20 flex items-center justify-center">
                  <TrendingUp size={32} className="text-primary/30" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Social Proof ─── */
function SocialProof() {
  const stats = [
    { value: "500+", label: "Estabelecimentos" },
    { value: "1.2M+", label: "Comandas processadas" },
    { value: "4.9", label: "Avaliação média", icon: <Star size={14} className="text-primary fill-primary" /> },
    { value: "99.9%", label: "Uptime garantido" },
  ];

  return (
    <section className="border-y border-border bg-secondary/20 py-12">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <div className="flex items-center justify-center gap-1.5">
                <span className="text-2xl font-bold text-foreground md:text-3xl">{s.value}</span>
                {s.icon}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Problem → Solution ─── */
function ProblemSolution() {
  const items = [
    {
      problem: "Controle manual de pedidos gera erros e atrasos",
      solution: "Comandas digitais em tempo real com envio direto para cozinha e balcão, eliminando falhas de comunicação.",
    },
    {
      problem: "Estoque descontrolado causa desperdício e falta de insumos",
      solution: "Gestão automática de insumos com alertas de validade, projeção de consumo e rastreabilidade por lotes.",
    },
    {
      problem: "Falta de visibilidade financeira impede o crescimento",
      solution: "Dashboard gerencial com lucro líquido, ticket médio, metas e relatórios detalhados por período.",
    },
  ];

  return (
    <section id="funcionalidades" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-16">
          <p className="text-sm font-medium text-primary mb-3">Problema e solução</p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Chega de improvisar a gestão do seu negócio
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {items.map((item, i) => (
            <div key={i} className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-[0_0_24px_hsl(82_90%_58%/0.08)]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
                <X size={18} className="text-destructive" />
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">{item.problem}</p>

              <div className="my-5 h-px bg-border" />

              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Check size={18} className="text-primary" />
              </div>
              <p className="text-sm text-foreground leading-relaxed">{item.solution}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Features ─── */
function Features() {
  const features = [
    { icon: ClipboardList, title: "Gestão de Comandas", desc: "Crie, edite e acompanhe pedidos em tempo real com envio direto para produção." },
    { icon: Package, title: "Controle de Estoque", desc: "Insumos, lotes, validade e projeção de consumo com baixa automática." },
    { icon: CreditCard, title: "Caixa e Pagamentos", desc: "Abertura e fechamento de caixa, múltiplas formas de pagamento e conferência." },
    { icon: BarChart3, title: "Relatórios e Metas", desc: "Dashboard gerencial, faturamento, ticket médio e metas financeiras." },
    { icon: ChefHat, title: "Cozinha e Balcão", desc: "Telas de produção em tempo real com controle de status por pedido." },
    { icon: MapPin, title: "Multi-unidade", desc: "Gerencie filiais com dashboard consolidado e dados independentes por loja." },
  ];

  return (
    <section className="py-20 md:py-28 bg-secondary/10">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-16">
          <p className="text-sm font-medium text-primary mb-3">Funcionalidades</p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Tudo que você precisa, em um só lugar
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            Ferramentas projetadas para a realidade do food service brasileiro.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="group rounded-xl border border-border bg-card p-6 transition-all hover:border-primary/30 hover:shadow-[0_0_24px_hsl(82_90%_58%/0.08)]">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                <f.icon size={22} />
              </div>
              <h3 className="text-base font-semibold mb-2">{f.title}</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── How It Works ─── */
function HowItWorks() {
  const steps = [
    { icon: Users, num: "01", title: "Crie sua conta", desc: "Cadastro rápido e gratuito. Em menos de 2 minutos você já está dentro." },
    { icon: Settings, num: "02", title: "Configure sua operação", desc: "Monte seu cardápio, cadastre insumos e personalize seu caixa." },
    { icon: Rocket, num: "03", title: "Cresça com dados", desc: "Acompanhe métricas, otimize processos e escale suas unidades." },
  ];

  return (
    <section id="como-funciona" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-16">
          <p className="text-sm font-medium text-primary mb-3">Como funciona</p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Três passos para transformar sua operação
          </h2>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={i} className="relative text-center">
              {/* Connector line */}
              {i < 2 && (
                <div className="hidden md:block absolute top-10 left-[60%] w-[80%] h-px bg-gradient-to-r from-primary/40 to-transparent" />
              )}
              <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/20 bg-primary/5">
                <s.icon size={32} className="text-primary" />
              </div>
              <span className="text-xs font-mono text-primary">{s.num}</span>
              <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground max-w-xs mx-auto">{s.desc}</p>
            </div>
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
      name: "Starter",
      desc: "Para quem está começando",
      price: annual ? 97 : 127,
      features: ["1 unidade", "Até 300 comandas/mês", "Gestão de cardápio", "Caixa básico", "Relatório de vendas", "Suporte por e-mail"],
      cta: "Começar agora",
      highlight: false,
    },
    {
      name: "Pro",
      desc: "Para negócios em crescimento",
      price: annual ? 197 : 247,
      features: ["Até 3 unidades", "Comandas ilimitadas", "Estoque e insumos", "Dashboard gerencial", "Cozinha e balcão digital", "Suporte prioritário"],
      cta: "Escolher Pro",
      highlight: true,
    },
    {
      name: "Enterprise",
      desc: "Para redes e franquias",
      price: null,
      features: ["Unidades ilimitadas", "Dashboard consolidado", "API e integrações", "Metas financeiras", "Onboarding dedicado", "SLA garantido"],
      cta: "Falar com vendas",
      highlight: false,
    },
  ];

  return (
    <section id="planos" className="py-20 md:py-28 bg-secondary/10">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-12">
          <p className="text-sm font-medium text-primary mb-3">Planos</p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Escolha o plano ideal para sua operação
          </h2>
          <div className="mt-6 inline-flex items-center gap-3 rounded-full border border-border bg-card px-4 py-2">
            <span className={`text-sm ${!annual ? "text-foreground font-medium" : "text-muted-foreground"}`}>Mensal</span>
            <Switch checked={annual} onCheckedChange={setAnnual} />
            <span className={`text-sm ${annual ? "text-foreground font-medium" : "text-muted-foreground"}`}>
              Anual <span className="text-primary text-xs font-semibold">-20%</span>
            </span>
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-2xl border p-6 flex flex-col transition-all ${
                plan.highlight
                  ? "border-primary bg-card shadow-[0_0_40px_hsl(82_90%_58%/0.1)]"
                  : "border-border bg-card hover:border-primary/30"
              }`}
            >
              {plan.highlight && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-4 py-1 text-xs font-semibold text-primary-foreground">
                  Mais popular
                </div>
              )}
              <h3 className="text-lg font-semibold">{plan.name}</h3>
              <p className="text-sm text-muted-foreground mt-1">{plan.desc}</p>
              <div className="mt-6 mb-6">
                {plan.price ? (
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold">R${plan.price}</span>
                    <span className="text-muted-foreground text-sm">/mês</span>
                  </div>
                ) : (
                  <span className="text-4xl font-extrabold">Sob consulta</span>
                )}
              </div>
              <ul className="flex-1 space-y-3 mb-8">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check size={16} className="mt-0.5 shrink-0 text-primary" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                className={`w-full ${
                  plan.highlight
                    ? "bg-primary text-primary-foreground hover:bg-primary/90 shadow-[0_0_16px_hsl(82_90%_58%/0.25)]"
                    : ""
                }`}
                variant={plan.highlight ? "default" : "outline"}
              >
                {plan.cta}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Testimonials ─── */
function Testimonials() {
  const testimonials = [
    {
      name: "Marcos Oliveira",
      role: "Dono — Espetaria do Marcos",
      text: "Reduzi 40% do desperdício com o controle de estoque. Hoje sei exatamente o que comprar e quando.",
    },
    {
      name: "Camila Santos",
      role: "Gerente — Café Aroma",
      text: "A tela da cozinha acabou com os erros de pedido. Minha equipe é mais ágil e os clientes mais satisfeitos.",
    },
    {
      name: "Rafael Lima",
      role: "Sócio — Burger House (3 unidades)",
      text: "O dashboard consolidado me dá visão total das três lojas. Tomei decisões melhores desde o primeiro mês.",
    },
  ];

  return (
    <section id="depoimentos" className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="text-center mb-16">
          <p className="text-sm font-medium text-primary mb-3">Depoimentos</p>
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
            Quem usa, recomenda
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
          {testimonials.map((t) => (
            <div key={t.name} className="rounded-xl border border-border bg-card p-6">
              <div className="flex gap-1 mb-4">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={14} className="text-primary fill-primary" />
                ))}
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed mb-6">"{t.text}"</p>
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                  {t.name.split(" ").map(n => n[0]).join("")}
                </div>
                <div>
                  <p className="text-sm font-medium">{t.name}</p>
                  <p className="text-xs text-muted-foreground">{t.role}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ─── Final CTA ─── */
function FinalCTA() {
  const navigate = useNavigate();
  return (
    <section className="py-20 md:py-28">
      <div className="mx-auto max-w-7xl px-6">
        <div className="relative rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/5 via-card to-card overflow-hidden p-10 md:p-16 text-center">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(82_90%_58%/0.08),transparent_60%)]" />
          <div className="relative">
            <h2 className="text-3xl font-bold md:text-4xl">
              Pronto para transformar seu negócio?
            </h2>
            <p className="mt-4 text-muted-foreground max-w-xl mx-auto text-lg">
              Comece agora mesmo com um plano gratuito. Sem cartão de crédito, sem compromisso.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button size="lg" onClick={() => navigate("/cadastro")} className="bg-primary text-primary-foreground hover:bg-primary/90 h-12 px-8 text-base font-semibold shadow-[0_0_24px_hsl(82_90%_58%/0.3)]">
                Começar teste grátis
                <ArrowRight size={18} className="ml-2" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── Footer ─── */
function Footer() {
  const cols = [
    { title: "Produto", links: ["Funcionalidades", "Planos", "Integrações", "Atualizações"] },
    { title: "Empresa", links: ["Sobre nós", "Blog", "Carreiras", "Contato"] },
    { title: "Suporte", links: ["Central de ajuda", "Documentação", "Status", "Comunidade"] },
    { title: "Legal", links: ["Termos de uso", "Privacidade", "Cookies", "LGPD"] },
  ];

  return (
    <footer className="border-t border-border bg-card/50 py-12">
      <div className="mx-auto max-w-7xl px-6">
        <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-5">
          <div className="md:col-span-1">
            <span className="text-xl font-bold text-primary">Vaibly</span>
            <p className="mt-3 text-sm text-muted-foreground leading-relaxed">
              Gestão inteligente para food service.
            </p>
          </div>
          {cols.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold mb-3">{col.title}</p>
              <ul className="space-y-2">
                {col.links.map((l) => (
                  <li key={l}>
                    <a href="#" className="text-sm text-muted-foreground hover:text-foreground transition-colors">{l}</a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 pt-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} Vaibly. Todos os direitos reservados.</p>
          <div className="flex gap-4">
            {["LinkedIn", "Instagram", "YouTube"].map((s) => (
              <a key={s} href="#" className="text-xs text-muted-foreground hover:text-foreground transition-colors">{s}</a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ─── Page ─── */
export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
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
