import { Lock, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { usePlano } from "@/hooks/usePlano";

interface LockedFeatureProps {
  modulo: string;
  /** Label shown in toast/overlay */
  label?: string;
  children: React.ReactNode;
  /** If true, renders children but blocks click. If false, hides children and shows lock placeholder */
  mode?: "overlay" | "replace";
  /** Custom placeholder when mode="replace" */
  placeholder?: React.ReactNode;
  className?: string;
}

/**
 * Wraps any UI element and blocks interaction if the user's plan
 * doesn't include the specified module. Shows a toast + navigates to /upgrade.
 */
export function LockedFeature({ modulo, label, children, mode = "overlay", placeholder, className }: LockedFeatureProps) {
  const { temAcesso, loading, plano } = usePlano();
  const navigate = useNavigate();

  // While loading or if plan not available, render children normally
  if (loading || !plano) return <>{children}</>;

  const hasAccess = temAcesso(modulo);
  if (hasAccess) return <>{children}</>;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toast.error(
      `${label ?? "Este recurso"} não está disponível no plano ${plano.nome}. Faça upgrade para desbloquear.`,
      {
        duration: 4000,
        action: {
          label: "Ver planos",
          onClick: () => navigate("/upgrade"),
        },
      }
    );
  };

  if (mode === "replace") {
    return (
      <div onClick={handleClick} className={`cursor-pointer ${className ?? ""}`}>
        {placeholder ?? (
          <div className="flex items-center gap-2 px-4 py-3 rounded-2xl border border-white/10 bg-white/5 text-zinc-500">
            <Lock className="h-4 w-4" />
            <span className="text-sm font-bold">{label ?? "Recurso bloqueado"}</span>
            <Sparkles className="h-3.5 w-3.5 text-orange-400 ml-auto" />
          </div>
        )}
      </div>
    );
  }

  // overlay mode — render children but intercept clicks
  return (
    <div onClick={handleClick} className={`relative cursor-pointer ${className ?? ""}`}>
      <div className="pointer-events-none opacity-40">
        {children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="flex items-center gap-2 bg-zinc-900/90 border border-white/10 px-4 py-2 rounded-full">
          <Lock className="h-3.5 w-3.5 text-zinc-400" />
          <span className="text-xs font-bold text-zinc-300">Upgrade</span>
          <Sparkles className="h-3.5 w-3.5 text-orange-400" />
        </div>
      </div>
    </div>
  );
}

/**
 * Hook shorthand: returns whether a module is locked for the current plan.
 */
export function useModuloLocked(modulo: string): boolean {
  const { temAcesso, loading, plano } = usePlano();
  if (loading || !plano) return false;
  return !temAcesso(modulo);
}
