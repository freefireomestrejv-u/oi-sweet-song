import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Users } from "lucide-react";
import UsuariosConfig from "@/components/configuracoes/UsuariosConfig";
import { UsageBadge } from "@/components/UsageBadge";

export default function Funcionarios() {
  const { usuario, loading } = useAuth();
  

  // ProtectedRoute handles auth loading
  if (!usuario) return <Navigate to="/login" replace />;
  if (usuario.tipo !== "admin") return <Navigate to="/" replace />;

  return (
    <div className="p-4 md:p-6 space-y-6 pb-20 relative">
      
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-2xl bg-primary/10">
          <Users className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-foreground tracking-tight">Funcionários</h1>
          <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest mt-0.5">Gestão de Equipe</p>
        </div>
        <div className="ml-auto flex items-center gap-3" data-tour="novo-funcionario">
          <UsageBadge chave="funcionarios" />
        </div>
      </div>

      <div className="rounded-[2rem] p-4 md:p-6 lg:p-8 bg-card border border-border text-foreground" data-tour="lista-funcionarios">
        <UsuariosConfig />
      </div>
    </div>
  );
}
