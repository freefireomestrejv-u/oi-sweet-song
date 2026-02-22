import { Navigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import PremiumLoader from "@/components/PremiumLoader";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredType?: "admin" | "atendente";
}

export default function ProtectedRoute({ children, requiredType }: ProtectedRouteProps) {
  const { session, usuario, loading } = useAuth();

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
