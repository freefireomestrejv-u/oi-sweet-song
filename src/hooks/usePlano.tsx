import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";


interface PlanoLimites {
  max_comandas_mes?: number;
  max_produtos?: number;
  max_funcionarios?: number;
  max_insumos?: number;
  max_fichas_tecnicas?: number;
  max_promocoes?: number;
}

interface PlanoInfo {
  plano_id: string;
  nome: string;
  modulos_permitidos: string[];
  max_unidades: number;
  limites?: PlanoLimites;
}

interface PlanoContextType {
  plano: PlanoInfo | null;
  loading: boolean;
  temAcesso: (modulo: string) => boolean;
  getLimite: (chave: keyof PlanoLimites) => number | undefined;
}

const PlanoContext = createContext<PlanoContextType>({
  plano: null,
  loading: true,
  temAcesso: () => true,
  getLimite: () => undefined,
});

// Mapeamento de rotas para módulos do plano
const ROTA_MODULO: Record<string, string> = {
  "/": "dashboard",
  "/dashboard": "dashboard",
  "/cardapio": "cardapio",
  "/caixa": "caixa",
  "/gastos-financeiros": "gastos",
  "/dre": "dre",
  "/relatorios": "relatorios_basicos",
  "/configuracoes": "configuracoes",
  "/comandas": "comandas",
  "/central-balcao": "central_balcao",
  "/cozinha": "cozinha",
  "/producao": "producao",
  "/insumos": "insumos",
  "/preparos": "preparos",
  "/estoque": "estoque",
  "/metas": "metas",
  "/dashboard-consolidado": "dashboard_consolidado",
  "/projecao-estoque": "projecao_estoque",
  "/mix-ideal": "mix_ideal",
  "/historico-financeiro": "historico_financeiro",
  "/vendas-rapidas": "vendas_rapidas",
  "/consultor-ia": "consultor_ia",
  "/compras": "compras",
  "/notas": "notas",
  "/chamadas": "chamadas",
  "/funcionarios": "funcionarios",
  "/cargos": "cargos",
  "/promocoes": "promocoes",
  "/alteracoes": "alteracoes",
  "/importar-ifood": "ifood",
  "/fiado": "fiado",
};

export function getModuloFromPath(path: string): string | undefined {
  // Exact match first
  if (ROTA_MODULO[path]) return ROTA_MODULO[path];
  // Prefix match (e.g. /comandas/:id)
  for (const [rota, modulo] of Object.entries(ROTA_MODULO)) {
    if (rota !== "/" && path.startsWith(rota)) return modulo;
  }
  return undefined;
}

export function PlanoProvider({ children }: { children: ReactNode }) {
  const { usuario } = useAuth();
  const [plano, setPlano] = useState<PlanoInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!usuario) {
      setPlano(null);
      setLoading(false);
      return;
    }

    const fetchPlano = async () => {
      setLoading(true);
      try {
        // Always resolve to root establishment for plan check
        // The RPC itself resolves parent_id, but we also pass the user's
        // own estabelecimento to ensure consistency across all units
        const { data } = await supabase.rpc("get_plano_estabelecimento" as any, {
          p_estabelecimento_id: usuario.estabelecimento_id,
        });

        if (data) {
          setPlano(data as unknown as PlanoInfo);
        } else {
          // Fallback: assume Essencial (most restrictive)
          setPlano(null);
        }
      } catch {
        setPlano(null);
      } finally {
        setLoading(false);
      }
    };

    fetchPlano();
  }, [usuario]);

  const temAcesso = useCallback(
    (modulo: string): boolean => {
      if (!plano) return false;
      return plano.modulos_permitidos.includes(modulo);
    },
    [plano]
  );

  const getLimite = useCallback(
    (chave: keyof PlanoLimites): number | undefined => {
      if (!plano?.limites) return undefined;
      return plano.limites[chave];
    },
    [plano]
  );

  return (
    <PlanoContext.Provider value={{ plano, loading, temAcesso, getLimite }}>
      {children}
    </PlanoContext.Provider>
  );
}

export function usePlano() {
  return useContext(PlanoContext);
}
