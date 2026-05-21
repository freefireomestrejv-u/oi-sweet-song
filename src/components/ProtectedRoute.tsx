import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import PremiumLoader from "@/components/PremiumLoader";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredType?: "admin" | "atendente";
}

export default function ProtectedRoute({ children, requiredType }: ProtectedRouteProps) {
  const { session, usuario, loading, authError, retryFetchUsuario } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PremiumLoader />
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!usuario && authError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4 max-w-sm px-4">
          <AlertTriangle className="h-10 w-10 mx-auto text-destructive" />
          <h2 className="text-lg font-bold text-foreground">Erro ao carregar dados</h2>
          <p className="text-sm text-muted-foreground">Não foi possível carregar seu perfil. Verifique sua conexão e tente novamente.</p>
          <div className="flex gap-3 justify-center">
            <Button onClick={retryFetchUsuario} className="gap-2">
              <RefreshCw className="h-4 w-4" /> Tentar novamente
            </Button>
            <Button variant="outline" onClick={() => window.location.href = "/login"}>
              Voltar ao login
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!usuario) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PremiumLoader />
      </div>
    );
  }

  if (requiredType && usuario.tipo !== requiredType) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
