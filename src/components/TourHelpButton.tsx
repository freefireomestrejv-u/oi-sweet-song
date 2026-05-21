import { HelpCircle } from "lucide-react";

interface TourHelpButtonProps {
  onClick: () => void;
}

export function TourHelpButton({ onClick }: TourHelpButtonProps) {
  return (
    <button
      onClick={onClick}
      className="fixed top-3 right-3 z-[90] flex h-9 w-9 items-center justify-center rounded-full bg-orange-500/10 border border-orange-500/20 text-orange-400 hover:bg-orange-500/20 transition-all md:top-4 md:right-4"
      aria-label="Ajuda — refazer tour"
      title="Ver tour da tela"
    >
      <HelpCircle className="h-4 w-4" />
    </button>
  );
}
