import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Loader2, LayoutGrid } from "lucide-react";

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
    <div className="min-h-screen w-full flex items-center justify-center bg-[#09090B] text-zinc-100 font-sans selection:bg-lime-400 selection:text-black relative overflow-hidden">

      {/* Brilho diagonal superior esquerdo */}
      <div className="absolute top-[-250px] left-[-200px] w-[600px] h-[500px] bg-white/10 blur-[130px] rounded-[100%] rotate-[-45deg] pointer-events-none" />

      {/* Grid com fade */}
      <div
        className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none"
        style={{
          maskImage: "linear-gradient(to bottom, black 0%, transparent 60%)",
          WebkitMaskImage: "linear-gradient(to bottom, black 0%, transparent 60%)",
        }}
      />

      <div className="w-full max-w-[360px] p-6 relative z-10 flex flex-col items-center">

        {/* Logo */}
        <div className="mb-6 flex h-10 w-10 items-center justify-center rounded-lg bg-[#18181B] border border-[#27272A] shadow-sm">
          <LayoutGrid className="h-5 w-5 text-lime-400" />
        </div>

        {/* Título */}
        <div className="text-center mb-8">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100">
            Entrar no RestaurantOS
          </h1>
          <p className="text-sm text-zinc-500 mt-1.5">
            Insira os seus dados para continuar
          </p>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="w-full space-y-4">
          <div className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-zinc-300 mb-1.5">
                Email
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="exemplo@restaurante.com"
                className="w-full h-10 px-3 bg-[#18181B] border border-[#27272A] rounded-md text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/50 transition-colors"
                required
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-zinc-300">
                  Senha
                </label>
                <Link to="/recuperar-senha" className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors">
                  Esqueceu a senha?
                </Link>
              </div>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-10 px-3 bg-[#18181B] border border-[#27272A] rounded-md text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-lime-400 focus:ring-1 focus:ring-lime-400/50 transition-colors"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-10 mt-2 flex items-center justify-center gap-2 bg-lime-400 hover:bg-lime-500 text-black text-sm font-medium rounded-md transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Continuar"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-zinc-500">
            Não tem uma conta?{" "}
            <Link to="/cadastro" className="text-zinc-300 hover:text-white transition-colors">
              Criar conta
            </Link>
          </p>
        </div>

      </div>
    </div>
  );
}
