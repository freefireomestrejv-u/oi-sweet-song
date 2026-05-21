import { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { CheckCircle, XCircle, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type StepStatus = "pending" | "loading" | "done" | "error";

type Step = {
  label: string;
  status: StepStatus;
};

type Props = {
  open: boolean;
  onFinished: () => void;
  executeFn: () => Promise<void>;
};

const STEP_LABELS = [
  "Registrando pagamento...",
  "Descontando estoque...",
  "Atualizando caixa...",
  "Finalizando comanda...",
];

const STEP_DELAY = 600; // ms between visual steps

export function FechamentoProgressModal({ open, onFinished, executeFn }: Props) {
  const [steps, setSteps] = useState<Step[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);
  const [started, setStarted] = useState(false);

  const reset = useCallback(() => {
    setSteps(STEP_LABELS.map((label) => ({ label, status: "pending" })));
    setErrorMessage(null);
    setShowSuccess(false);
    setStarted(false);
  }, []);

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  useEffect(() => {
    if (!open || started) return;
    setStarted(true);

    const run = async () => {
      // Start the visual step animation
      let currentStep = 0;
      let failed = false;

      const advanceStep = () =>
        new Promise<void>((resolve) => {
          setSteps((prev) =>
            prev.map((s, i) =>
              i === currentStep ? { ...s, status: "loading" } : s
            )
          );
          setTimeout(() => {
            if (!failed) {
              setSteps((prev) =>
                prev.map((s, i) =>
                  i === currentStep ? { ...s, status: "done" } : s
                )
              );
              currentStep++;
            }
            resolve();
          }, STEP_DELAY);
        });

      // Execute the actual RPC in parallel with step animations
      let rpcDone = false;
      let rpcError: string | null = null;

      const rpcPromise = executeFn()
        .then(() => {
          rpcDone = true;
        })
        .catch((e: any) => {
          rpcError = e?.message || "Erro desconhecido";
          rpcDone = true;
        });

      // Animate steps, but wait for RPC on the last step
      for (let i = 0; i < STEP_LABELS.length; i++) {
        if (failed) break;

        // On last step, wait for RPC to finish
        if (i === STEP_LABELS.length - 1) {
          setSteps((prev) =>
            prev.map((s, idx) =>
              idx === i ? { ...s, status: "loading" } : s
            )
          );
          await rpcPromise;

          if (rpcError) {
            failed = true;
            setSteps((prev) =>
              prev.map((s, idx) =>
                idx === i ? { ...s, status: "error" } : s
              )
            );
            setErrorMessage(rpcError);
            break;
          }

          setSteps((prev) =>
            prev.map((s, idx) =>
              idx === i ? { ...s, status: "done" } : s
            )
          );
        } else {
          await advanceStep();

          // If RPC already failed during earlier steps, show error on current
          if (rpcDone && rpcError) {
            failed = true;
            setSteps((prev) =>
              prev.map((s, idx) => {
                if (idx <= currentStep - 1) return s; // already done
                if (idx === currentStep)
                  return { ...s, status: "error" };
                return s;
              })
            );
            setErrorMessage(rpcError);
            break;
          }
        }
      }

      if (!failed) {
        setShowSuccess(true);
        setTimeout(() => {
          onFinished();
        }, 1000);
      }
    };

    run();
  }, [open, started]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="sm:max-w-lg border-border/60 bg-card rounded-[2rem] p-0 [&>button]:hidden shadow-premium-lg"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <div className="px-10 py-12 flex flex-col items-center gap-8">
          <AnimatePresence mode="wait">
            {showSuccess ? (
              <motion.div
                key="success"
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="flex flex-col items-center gap-4"
              >
                <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center">
                  <CheckCircle className="h-12 w-12 text-primary" />
                </div>
                <p className="text-xl font-bold text-foreground">Comanda fechada!</p>
              </motion.div>
            ) : (
              <motion.div
                key="steps"
                className="w-full space-y-3"
                initial={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <h3 className="text-center text-xl font-bold text-foreground mb-8">
                  Fechando comanda...
                </h3>

                {steps.map((step, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-4 rounded-xl bg-secondary/50 px-5 py-4"
                  >
                    <div className="w-7 h-7 flex items-center justify-center shrink-0">
                      {step.status === "pending" && (
                        <div className="w-2.5 h-2.5 rounded-full bg-muted-foreground/30" />
                      )}
                      {step.status === "loading" && (
                        <Loader2 className="h-5 w-5 text-primary animate-spin" />
                      )}
                      {step.status === "done" && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 15 }}
                        >
                          <CheckCircle className="h-5 w-5 text-primary" />
                        </motion.div>
                      )}
                      {step.status === "error" && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 400, damping: 15 }}
                        >
                          <XCircle className="h-5 w-5 text-destructive" />
                        </motion.div>
                      )}
                    </div>
                    <span
                      className={`text-sm font-medium transition-colors ${
                        step.status === "done"
                          ? "text-primary"
                          : step.status === "error"
                          ? "text-destructive"
                          : step.status === "loading"
                          ? "text-foreground"
                          : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </motion.div>
                ))}

                {errorMessage && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-4 rounded-xl border border-destructive/20 bg-destructive/5 p-5 text-center"
                  >
                    <p className="text-sm font-medium text-destructive mb-1">
                      {errorMessage}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Nenhuma alteração foi salva. Tente novamente.
                    </p>
                  </motion.div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
