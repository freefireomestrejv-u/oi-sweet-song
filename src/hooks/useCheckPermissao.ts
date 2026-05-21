import { useCallback } from "react";
import { usePermissoes } from "@/hooks/usePermissoes";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

/**
 * Returns a function `check(modulo, permissao)` that:
 * - Returns true if the user has permission (or is admin)
 * - Returns false and shows a toast if denied
 */
export function useCheckPermissao() {
  const { temPermissao } = usePermissoes();
  const { usuario } = useAuth();

  const check = useCallback(
    (modulo: string, permissao: string): boolean => {
      // Admin always has permission
      if (usuario?.tipo === "admin") return true;

      if (!temPermissao(modulo, permissao)) {
        toast.error("Você não tem permissão para realizar esta ação. Solicite ao administrador.");
        return false;
      }
      return true;
    },
    [temPermissao, usuario]
  );

  return check;
}
