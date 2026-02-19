import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import {
  Loader2, ArrowRight, LayoutGrid, CheckCircle2,
  Lock, Mail, ChefHat, UtensilsCrossed, Sparkles
} from "lucide-react";

// ─── ANIMAÇÕES ─────────────────────────────────────────────────────────────

const CustomStyles = () => (
  <style>{`
    @keyframes float {
      0%, 100% { transform: translateY(0px) rotate(-15deg); }
      50% { transform: translateY(-20px) rotate(-5deg); }
    }
    @keyframes float-delayed {
      0%, 100% { transform: translateY(0px) rotate(15deg); }
      50% { transform: translateY(-20px) rotate(25deg); }
    }
    @keyframes twinkle {
      0%, 100% { opacity: 0.2; transform: scale(0.8); }
      50% { opacity: 1; transform: scale(1.2); }
    }
    .animate-float { animation: float 6s ease-in-out infinite; }
    .animate-float-delayed { animation: float-delayed 7s ease-in-out infinite; }
    .animate-twinkle { animation: twinkle 4s ease-in-out infinite; }
    .delay-300 { animation-delay: 300ms; }
    .delay-700 { animation-delay: 700ms; }
    .delay-1000 { animation-delay: 1000ms; }
  `}</style>
);

// ──────────────────────────────────────────────────────────────────────────

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) {
        toast.error(typeof error === "string" ? error : "Falha ao entrar");
      } else {
        toast.success("Bem-vindo de volta!");
        navigate("/");
      }
    } catch (err) {
      toast.error("Erro inesperado");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#020202] text-zinc-100 font-sans overflow-hidden relative selection:bg-lime-400 selection:text-black">
      <CustomStyles />

      {/* ── BACKGROUND IMAGE (desktop only) ── */}
      <div
        className="absolute inset-0 z-0 hidden lg:block pointer-events-none"
        style={{
          backgroundImage: "url('https://i.postimg.cc/qMp3KXVn/Design-sem-nome-20260219-122107-0000.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
          opacity: 0.18,
        }}
      />

      {/* ── BACKGROUND ATMOSFÉRICO ── */}

      {/* Horizonte Verde */}
      <div className="absolute bottom-[-30vh] left-1/2 -translate-x-1/2 w-[140vw] h-[70vh] bg-lime-500/10 blur-[100px] rounded-[100%] pointer-events-none opacity-60 z-0 animate-pulse" />

      {/* Partículas */}
      <div className="absolute inset-0 z-0 opacity-40 pointer-events-none">
        <div className="absolute top-[20%] left-[20%] w-1 h-1 bg-white rounded-full animate-twinkle" />
        <div className="absolute top-[40%] right-[30%] w-1 h-1 bg-lime-400 rounded-full animate-twinkle delay-700" />
        <div className="absolute bottom-[30%] left-[10%] w-1.5 h-1.5 bg-white/50 rounded-full animate-twinkle delay-1000" />
        <div className="absolute top-[15%] right-[15%] w-1 h-1 bg-white rounded-full animate-twinkle delay-300" />
      </div>

      {/* Ícones Flutuantes */}
      <div className="absolute top-[15%] left-[15%] text-lime-400/20 animate-float z-0 hidden lg:block pointer-events-none">
        <ChefHat className="h-24 w-24" />
      </div>
      <div className="absolute bottom-[20%] right-[15%] text-lime-400/20 animate-float-delayed z-0 hidden lg:block pointer-events-none">
        <UtensilsCrossed className="h-20 w-20" />
      </div>

      {/* ── CARTÃO DE LOGIN ── */}
      <div className="relative z-10 w-full max-w-md p-6">

        {/* Glow atrás do cartão */}
        <div className="absolute inset-0 bg-lime-400/5 blur-2xl rounded-full transform scale-90 z-[-1]" />

        <div className="w-full bg-zinc-900/30 backdrop-blur-xl border border-white/10 rounded-[2.5rem] shadow-2xl overflow-hidden p-8 sm:p-10 relative group hover:border-lime-400/30 transition-all duration-500">

          {/* Brilho Superior */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-1 bg-gradient-to-r from-transparent via-lime-400/50 to-transparent blur-sm group-hover:via-lime-400 transition-all duration-500" />

          {/* Header */}
          <div className="text-center space-y-6 mb-10">
            <div className="inline-flex items-center justify-center p-4 rounded-[1.5rem] bg-gradient-to-b from-zinc-800/50 to-zinc-900/50 border border-white/5 shadow-inner">
              <div className="h-10 w-10 rounded-xl bg-lime-400 flex items-center justify-center shadow-[0_0_15px_rgba(163,230,53,0.5)]">
                <LayoutGrid className="h-6 w-6 text-black" />
              </div>
            </div>
            <div className="space-y-2">
              <h1 className="text-3xl font-bold tracking-tight text-white flex items-center justify-center gap-2">
                RestaurantOS
                <Sparkles className="h-5 w-5 text-lime-400 animate-pulse" />
              </h1>
              <p className="text-zinc-400 text-sm">Acesse seu painel de controle</p>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-4">

              <div className="group space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1 group-focus-within:text-lime-400 transition-colors">
                  Email
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-zinc-500 group-focus-within:text-lime-400 transition-colors" />
                  </div>
                  <input
                    type="email"
                    id="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="block w-full h-12 pl-11 pr-4 rounded-xl border border-zinc-800 bg-zinc-950/50 text-white placeholder:text-zinc-600 focus:border-lime-400 focus:ring-1 focus:ring-lime-400 focus:bg-zinc-900 transition-all outline-none"
                    required
                  />
                </div>
              </div>

              <div className="group space-y-1.5">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1 group-focus-within:text-lime-400 transition-colors">
                  Senha
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-zinc-500 group-focus-within:text-lime-400 transition-colors" />
                  </div>
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="block w-full h-12 pl-11 pr-4 rounded-xl border border-zinc-800 bg-zinc-950/50 text-white placeholder:text-zinc-600 focus:border-lime-400 focus:ring-1 focus:ring-lime-400 focus:bg-zinc-900 transition-all outline-none"
                    required
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full relative group overflow-hidden rounded-xl bg-gradient-to-r from-lime-400 to-lime-500 p-[1px] focus:outline-none focus:ring-2 focus:ring-lime-400 focus:ring-offset-2 focus:ring-offset-zinc-950 transition-all active:scale-[0.98]"
              >
                <div className="relative flex items-center justify-center gap-2 h-12 w-full bg-black/10 group-hover:bg-transparent transition-colors rounded-[11px]">
                  {loading ? (
                    <Loader2 className="h-5 w-5 text-black animate-spin" />
                  ) : (
                    <>
                      <span className="text-sm font-bold text-black group-hover:text-black/80">ENTRAR</span>
                      <ArrowRight className="h-4 w-4 text-black group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </div>
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-zinc-500 pt-4">
              <Link to="/cadastro" className="hover:text-white transition-colors">
                Criar conta
              </Link>
              <Link to="/recuperar" className="hover:text-lime-400 transition-colors">
                Recuperar senha
              </Link>
            </div>
          </form>
        </div>

        <p className="text-center mt-8 text-[10px] text-zinc-600 uppercase tracking-widest font-bold opacity-50">
          Powered by RestaurantOS v2.0
        </p>
      </div>
    </div>
  );
}
