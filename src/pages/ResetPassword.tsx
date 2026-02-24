import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Lock, ChefHat, AlertTriangle } from "lucide-react";

export default function ResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [tokenExpired, setTokenExpired] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Check URL hash for error
    const hash = window.location.hash;
    if (hash.includes("error_description") || hash.includes("error=")) {
      setTokenExpired(true);
      return;
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setSessionReady(true);
      }
    });

    // Also check if we already have a session (user clicked link and session was established)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setSessionReady(true);
      }
    });

    // Timeout: if no recovery session after 5 seconds, show expired
    const timeout = setTimeout(() => {
      setSessionReady((ready) => {
        if (!ready) setTokenExpired(true);
        return ready;
      });
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (password !== confirm) {
      toast.error("As senhas não coincidem.");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Senha redefinida com sucesso!");
      navigate("/login");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-md animate-fade-in">
        <div className="relative rounded-2xl bg-card/50 backdrop-blur-2xl p-8 overflow-hidden" style={{ boxShadow: "0 8px 40px hsl(0 0% 0% / 0.5)" }}>
          <div className="flex flex-col items-center mb-8">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary shadow-lg">
              <ChefHat className="h-7 w-7 text-primary-foreground" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-foreground">Nova senha</h1>
            <p className="mt-1 text-sm text-muted-foreground text-center">Defina sua nova senha abaixo</p>
          </div>

          {tokenExpired ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <AlertTriangle className="h-10 w-10 text-destructive" />
              <p className="text-sm text-muted-foreground">
                O link de recuperação expirou ou é inválido.
              </p>
              <Link to="/login">
                <Button variant="outline">Solicitar novo link</Button>
              </Link>
            </div>
          ) : !sessionReady ? (
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="h-8 w-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">Verificando link...</p>
            </div>
          ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Nova senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" required className="pl-10 h-11 bg-secondary/60 border-border/60" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="confirm" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Confirmar senha</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input id="confirm" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="••••••••" required className="pl-10 h-11 bg-secondary/60 border-border/60" />
              </div>
            </div>
            <Button type="submit" disabled={loading} className="w-full h-11 font-bold text-sm bg-primary text-primary-foreground hover:bg-primary/90">
              {loading ? "Salvando..." : "Redefinir senha"}
            </Button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
