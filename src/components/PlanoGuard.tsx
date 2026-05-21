import { useLocation, Navigate } from "react-router-dom";
import { usePlano, getModuloFromPath } from "@/hooks/usePlano";
import { useAuth } from "@/hooks/useAuth";

/**
 * Wraps routes that require plan-based access.
 * If the current route maps to a module not included in the user's plan,
 * redirects to /upgrade.
 */
export default function PlanoGuard({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { temAcesso, loading, plano } = usePlano();
  const { usuario } = useAuth();

  // Don't guard while loading or if no user/plan info
  if (loading || !usuario || !plano) return <>{children}</>;

  const modulo = getModuloFromPath(pathname);

  // If this route doesn't map to any module, allow access (e.g. /configuracoes)
  if (!modulo) return <>{children}</>;

  // If user has access to this module, allow
  if (temAcesso(modulo)) return <>{children}</>;

  // Blocked — redirect to upgrade
  return <Navigate to="/upgrade" replace />;
}
