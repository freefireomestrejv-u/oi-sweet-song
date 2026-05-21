import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Eye, EyeOff, Mail, Lock } from "lucide-react";
import logoVaibly from "@/assets/logo-vaibly.png";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      toast.error("Informe um e-mail válido");
      return;
    }
    setLoading(true);
    const { error } = await signIn(email, password);
    setLoading(false);

    if (error) {
      toast.error(error);
    } else {
      navigate("/");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-white px-4 relative overflow-hidden">
      {/* Grid background pattern with fade */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, hsl(0 0% 0% / 0.04) 1px, transparent 1px),
            linear-gradient(to bottom, hsl(0 0% 0% / 0.04) 1px, transparent 1px)
          `,
          backgroundSize: "40px 40px",
          maskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 30%, rgba(0,0,0,0) 65%)",
          WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0.6) 30%, rgba(0,0,0,0) 65%)",
        }}
      />

      {/* Orange light flare — left side */}
      <div
        className="absolute pointer-events-none"
        style={{
          top: "-10%",
          left: "-20%",
          width: "70%",
          height: "80%",
          background: "radial-gradient(ellipse at 20% 20%, hsl(25 95% 53% / 0.08) 0%, hsl(25 95% 53% / 0.03) 40%, transparent 70%)",
          transform: "rotate(-20deg)",
          filter: "blur(24px)",
        }}
      />

      {/* Card */}
      <div className="relative z-10 w-full max-w-md animate-fade-in">
        <div
          className="relative rounded-2xl bg-white border border-zinc-200 p-8 overflow-hidden"
          style={{
            boxShadow: "0 8px 40px hsl(0 0% 0% / 0.08)",
          }}
        >
          {/* Gradient border overlay */}
          <div
            className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{
              padding: "1px",
              background: "linear-gradient(135deg, hsl(25 95% 53% / 0.25) 0%, hsl(25 95% 53% / 0.06) 40%, hsl(0 0% 0% / 0.03) 100%)",
              WebkitMask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
              WebkitMaskComposite: "xor",
              maskComposite: "exclude",
            }}
          />
          {/* Logo / Icon */}
          <div className="flex flex-col items-center mb-8">
            <div className="mb-4">
              <img src={logoVaibly} alt="Vaibly" className="h-14 w-14 object-contain" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-900">Bem-vindo de volta</h1>
            <p className="mt-1 text-sm text-zinc-500 text-center">
              Acesse sua conta para continuar gerenciando
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                E-mail
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  required
                  className="pl-10 h-11 bg-zinc-50 border-zinc-200 focus-visible:border-primary focus-visible:ring-primary/20 placeholder:text-zinc-400 transition-all"
                />
              </div>
            </div>

            {/* Senha */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  Senha
                </Label>
                <button
                  type="button"
                  onClick={() => setShowForgot(true)}
                  className="text-xs text-primary hover:underline underline-offset-4 transition-colors"
                >
                  Esqueci minha senha
                </button>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="pl-10 pr-10 h-11 bg-zinc-50 border-zinc-200 focus-visible:border-primary focus-visible:ring-primary/20 placeholder:text-zinc-400 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 transition-colors"
                  tabIndex={-1}
                  aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 mt-2 font-bold text-sm tracking-wide bg-primary text-primary-foreground hover:bg-primary/90 active:scale-[0.98] transition-all duration-150 shadow-md"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 rounded-full border-2 border-primary-foreground/30 border-t-primary-foreground animate-spin" />
                  Entrando...
                </span>
              ) : (
                "Acessar plataforma"
              )}
            </Button>
          </form>

          {/* Divider + Cadastro */}
          <div className="mt-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-zinc-200" />
            <span className="text-xs text-zinc-400">ou</span>
            <div className="h-px flex-1 bg-zinc-200" />
          </div>

          <p className="mt-4 text-center text-sm text-zinc-500">
            Não tem conta?{" "}
            <Link to="/cadastro" className="font-semibold text-primary hover:underline underline-offset-4 transition-colors">
              Assine agora
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot password modal */}
      <Dialog open={showForgot} onOpenChange={setShowForgot}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Recuperar senha</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setForgotLoading(true);
              const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
                redirectTo: `${window.location.origin}/reset-password`,
              });
              setForgotLoading(false);
              if (error) {
                toast.error(error.message);
              } else {
                toast.success("E-mail de recuperação enviado! Verifique sua caixa de entrada.");
                setShowForgot(false);
              }
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">E-mail da conta</Label>
              <Input
                id="forgot-email"
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="seu@email.com"
                required
              />
            </div>
            <Button type="submit" disabled={forgotLoading} className="w-full">
              {forgotLoading ? "Enviando..." : "Enviar link de recuperação"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
