import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Inline skeleton for data values (numbers, text) while loading.
 * Use instead of showing "0" or empty values.
 */
export function DataSkeleton({ className, width = "w-20" }: { className?: string; width?: string }) {
  return <Skeleton className={cn("h-6 rounded-lg inline-block", width, className)} />;
}

/** Large number skeleton (e.g., R$ 1.234,56) */
export function NumberSkeleton({ className, size = "lg" }: { className?: string; size?: "sm" | "md" | "lg" | "xl" }) {
  const sizes = {
    sm: "h-4 w-16",
    md: "h-6 w-24",
    lg: "h-8 w-32",
    xl: "h-10 w-40",
  };
  return <Skeleton className={cn("rounded-lg", sizes[size], className)} />;
}

/** Refreshing indicator — subtle dot that pulses when data is being refreshed in background */
export function RefreshingIndicator({ isRefetching }: { isRefetching: boolean }) {
  if (!isRefetching) return null;
  return (
    <span className="inline-flex items-center gap-1.5 text-[10px] text-muted-foreground animate-in fade-in duration-300">
      <span className="h-1.5 w-1.5 rounded-full bg-orange-400 animate-pulse" />
      Atualizando
    </span>
  );
}
