import { useEffect, useCallback, useState } from "react";
import { driver, DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export function useTour(tela: string, steps: DriveStep[]) {
  const { usuario } = useAuth();
  const [completed, setCompleted] = useState<boolean | null>(null);

  // Check if tour was already seen
  useEffect(() => {
    if (!usuario) return;
    supabase
      .from("tour_completados" as any)
      .select("id")
      .eq("usuario_id", usuario.id)
      .eq("tela", tela)
      .maybeSingle()
      .then(({ data }) => {
        setCompleted(!!data);
      });
  }, [usuario, tela]);

  const markComplete = useCallback(async () => {
    if (!usuario) return;
    await supabase.from("tour_completados" as any).upsert(
      { usuario_id: usuario.id, tela } as any,
      { onConflict: "usuario_id,tela" }
    );
    setCompleted(true);
  }, [usuario, tela]);

  const startTour = useCallback(() => {
    if (steps.length === 0) return;

    // Lock scroll while tour is active
    document.body.style.overflow = "hidden";

    const d = driver({
      showProgress: true,
      animate: true,
      allowClose: true,
      overlayColor: "rgba(0,0,0,0.7)",
      overlayOpacity: 0.7,
      stagePadding: 4,
      stageRadius: 12,
      smoothScroll: true,
      disableActiveInteraction: true,
      popoverClass: "vaibly-tour-popover",
      nextBtnText: "Próximo",
      prevBtnText: "Anterior",
      doneBtnText: "Concluir",
      progressText: "{{current}} de {{total}}",
      steps,
      onHighlightStarted: (el: any) => {
        const node = el?.getElement?.() ?? el;
        if (node instanceof HTMLElement) {
          node.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      },
      onDestroyStarted: () => {
        document.body.style.overflow = "";
        markComplete();
        d.destroy();
      },
    });
    d.drive();
  }, [steps, markComplete]);

  // Auto-start on first visit
  useEffect(() => {
    if (completed === false && steps.length > 0) {
      const timer = setTimeout(startTour, 1000);
      return () => clearTimeout(timer);
    }
  }, [completed, startTour, steps]);

  return { startTour, completed };
}
