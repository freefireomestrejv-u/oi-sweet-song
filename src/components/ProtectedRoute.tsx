import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredType?: "admin" | "atendente";
}

export default function ProtectedRoute({ children, requiredType }: ProtectedRouteProps) {
  const { session, usuario, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!usuario) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <p className="text-muted-foreground">Carregando dados do usuário...</p>
      </div>
    );
  }

  if (requiredType && usuario.tipo !== requiredType) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
