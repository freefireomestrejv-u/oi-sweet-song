import { createContext, useContext, useState, useEffect, ReactNode, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { usePlano } from "@/hooks/usePlano";

export interface Unidade {
  id: string;
  nome: string;
  parent_id: string | null;
  created_at: string;
}

interface UnidadesContextType {
  unidades: Unidade[];
  unidadeAtiva: Unidade | null;
  estabelecimentoAtivoId: string | null;
  isGrupo: boolean;
  loading: boolean;
  error: string | null;
  selecionarUnidade: (unidade: Unidade) => void;
  recarregar: () => void;
  /** Returns true if the given unit is locked by the current plan */
  isUnidadeBloqueada: (unidade: Unidade) => boolean;
  /** Max units allowed by plan (null = unlimited) */
  maxUnidades: number | null;
}

const UnidadesContext = createContext<UnidadesContextType | undefined>(undefined);

const STORAGE_KEY = "unidade_ativa_id";

export function UnidadesProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const { plano } = usePlano();
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [unidadeAtiva, setUnidadeAtiva] = useState<Unidade | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxUnidades = plano?.max_unidades ?? null;

  // Sorted by created_at — first unit is always the "primary"
  const carregar = useCallback(async () => {
    if (!usuario) {
      setUnidades([]);
      setUnidadeAtiva(null);
      return;
    }

    setLoading(true);
    try {
      const { data: meuEstab } = await supabase
        .from("estabelecimentos")
        .select("id, nome, parent_id, created_at")
        .eq("id", usuario.estabelecimento_id)
        .single();

      if (!meuEstab) return;

      const rootId = meuEstab.parent_id ?? meuEstab.id;

      const { data: todasUnidades } = await supabase
        .from("estabelecimentos")
        .select("id, nome, parent_id, created_at")
        .or(`id.eq.${rootId},parent_id.eq.${rootId}`)
        .order("created_at");

      const lista = (todasUnidades ?? []) as Unidade[];
      setUnidades(lista);
      setError(null);

      const savedId = localStorage.getItem(STORAGE_KEY);
      const saved = savedId ? lista.find((u) => u.id === savedId) : null;
      const ativa = saved ?? lista.find((u) => u.id === usuario.estabelecimento_id) ?? lista[0] ?? null;
      setUnidadeAtiva(ativa);
    } catch (err: any) {
      setError(err?.message ?? "Erro ao carregar unidades");
    } finally {
      setLoading(false);
    }
  }, [usuario]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  // Check if a unit is blocked by plan limits
  const isUnidadeBloqueada = useCallback(
    (unidade: Unidade): boolean => {
      if (!maxUnidades || maxUnidades >= 999) return false; // unlimited
      // Units are sorted by created_at — only the first N are allowed
      const idx = unidades.findIndex((u) => u.id === unidade.id);
      return idx >= maxUnidades;
    },
    [unidades, maxUnidades]
  );

  // Auto-redirect to primary unit if active unit is blocked
  useEffect(() => {
    if (!unidadeAtiva || unidades.length === 0 || maxUnidades === null) return;
    if (isUnidadeBloqueada(unidadeAtiva)) {
      // Switch to the first (primary) unit
      const primary = unidades[0];
      if (primary) {
        setUnidadeAtiva(primary);
        localStorage.setItem(STORAGE_KEY, primary.id);
      }
    }
  }, [unidadeAtiva, unidades, maxUnidades, isUnidadeBloqueada]);

  const selecionarUnidade = (unidade: Unidade) => {
    setUnidadeAtiva(unidade);
    localStorage.setItem(STORAGE_KEY, unidade.id);
  };

  const isGrupo = unidades.length > 1;
  const estabelecimentoAtivoId = unidadeAtiva?.id ?? usuario?.estabelecimento_id ?? null;

  return (
    <UnidadesContext.Provider value={{ unidades, unidadeAtiva, estabelecimentoAtivoId, isGrupo, loading, error, selecionarUnidade, recarregar: carregar, isUnidadeBloqueada, maxUnidades }}>
      {children}
    </UnidadesContext.Provider>
  );
}

export function useUnidades() {
  const ctx = useContext(UnidadesContext);
  if (!ctx) throw new Error("useUnidades must be used within UnidadesProvider");
  return ctx;
}
