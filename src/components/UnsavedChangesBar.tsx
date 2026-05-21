import { AnimatePresence, motion } from "framer-motion";
import { Save, X } from "lucide-react";

interface UnsavedChangesBarProps {
  hasChanges: boolean;
  onSave: () => void;
  onDiscard: () => void;
  saving?: boolean;
  message?: string;
}

export default function UnsavedChangesBar({
  hasChanges,
  onSave,
  onDiscard,
  saving = false,
  message = "Você tem alterações não salvas",
}: UnsavedChangesBarProps) {
  return (
    <AnimatePresence>
      {hasChanges && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-4 rounded-2xl border border-white/10 bg-[#141414]/95 backdrop-blur-xl px-6 py-3 shadow-[0_8px_32px_rgba(0,0,0,0.5)]"
        >
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            <span className="text-sm font-semibold text-zinc-300 whitespace-nowrap">
              {message}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onDiscard}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-transparent px-4 py-2 text-xs font-bold text-zinc-400 hover:text-white hover:bg-white/5 transition-all disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" />
              Descartar
            </button>
            <button
              onClick={onSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-white hover:bg-orange-400 shadow-[0_0_15px_rgba(249,115,22,0.2)] transition-all disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
