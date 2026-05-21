import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Shield } from "lucide-react";
import CargosConfig from "@/components/configuracoes/CargosConfig";

export default function CargosPage() {
  const { usuario, loading } = useAuth();

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="p-4 md:p-6 space-y-6 pb-20">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-2xl bg-primary/10">
          <Shield className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">Cargos</h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Permissões e Funções</p>
        </div>
      </div>

      <div className="rounded-[2rem] p-4 md:p-6 lg:p-8 bg-card border border-border text-foreground">
        <CargosConfig />
      </div>
    </div>
  );
}
