import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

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
}

const UnidadesContext = createContext<UnidadesContextType | undefined>(undefined);

const STORAGE_KEY = "unidade_ativa_id";

export function UnidadesProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const [unidades, setUnidades] = useState<Unidade[]>([]);
  const [unidadeAtiva, setUnidadeAtiva] = useState<Unidade | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    if (!usuario) {
      setUnidades([]);
      setUnidadeAtiva(null);
      return;
    }

    setLoading(true);
    try {
      // Busca o estabelecimento atual do usuário
      const { data: meuEstab } = await supabase
        .from("estabelecimentos")
        .select("id, nome, parent_id, created_at")
        .eq("id", usuario.estabelecimento_id)
        .single();

      if (!meuEstab) return;

      // Determina o root: se tem parent, o root é o parent; senão, é o próprio
      const rootId = meuEstab.parent_id ?? meuEstab.id;

      // Busca todas as unidades do grupo (root + filhas)
      const { data: todasUnidades } = await supabase
        .from("estabelecimentos")
        .select("id, nome, parent_id, created_at")
        .or(`id.eq.${rootId},parent_id.eq.${rootId}`)
        .order("created_at");

      const lista = (todasUnidades ?? []) as Unidade[];
      setUnidades(lista);
      setError(null);

      // Restaura unidade ativa do localStorage ou usa a atual do usuário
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

  const selecionarUnidade = (unidade: Unidade) => {
    setUnidadeAtiva(unidade);
    localStorage.setItem(STORAGE_KEY, unidade.id);
  };

  const isGrupo = unidades.length > 1;
  const estabelecimentoAtivoId = unidadeAtiva?.id ?? usuario?.estabelecimento_id ?? null;

  return (
    <UnidadesContext.Provider value={{ unidades, unidadeAtiva, estabelecimentoAtivoId, isGrupo, loading, error, selecionarUnidade, recarregar: carregar }}>
      {children}
    </UnidadesContext.Provider>
  );
}

export function useUnidades() {
  const ctx = useContext(UnidadesContext);
  if (!ctx) throw new Error("useUnidades must be used within UnidadesProvider");
  return ctx;
}
