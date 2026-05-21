import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export interface Permissao {
  modulo: string;
  permissao: string;
  concedida: boolean;
}

interface PermissoesContextType {
  permissoes: Permissao[];
  loading: boolean;
  temPermissao: (modulo: string, permissao: string) => boolean;
  podeVerModulo: (modulo: string) => boolean;
}

const PermissoesContext = createContext<PermissoesContextType | undefined>(undefined);

export function PermissoesProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const [permissoes, setPermissoes] = useState<Permissao[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!usuario) {
      setPermissoes([]);
      return;
    }

    // Admin/dono tem acesso total — não precisa carregar permissões
    if (usuario.tipo === "admin") {
      setPermissoes([]);
      setLoading(false);
      return;
    }

    // Carrega permissões finais do funcionário
    const fetchPermissoes = async () => {
      setLoading(true);
      const { data, error } = await supabase.rpc("get_permissoes_usuario", {
        p_usuario_id: usuario.id,
      });
      if (!error && data) {
        setPermissoes(data as Permissao[]);
      }
      setLoading(false);
    };

    fetchPermissoes();
  }, [usuario]);

  const temPermissao = (modulo: string, permissao: string): boolean => {
    // Admin sempre tem permissão
    if (usuario?.tipo === "admin") return true;

    const p = permissoes.find(
      (p) => p.modulo === modulo && p.permissao === permissao
    );
    return p?.concedida === true;
  };

  const podeVerModulo = (modulo: string): boolean => {
    if (usuario?.tipo === "admin") return true;
    return temPermissao(modulo, "visualizar");
  };

  return (
    <PermissoesContext.Provider value={{ permissoes, loading, temPermissao, podeVerModulo }}>
      {children}
    </PermissoesContext.Provider>
  );
}

export function usePermissoes() {
  const ctx = useContext(PermissoesContext);
  if (!ctx) throw new Error("usePermissoes must be used within PermissoesProvider");
  return ctx;
}
