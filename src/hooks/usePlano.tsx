import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";

interface PlanoInfo {
  plano_id: string;
  nome: string;
  modulos_permitidos: string[];
  max_unidades: number;
}

interface PlanoContextType {
  plano: PlanoInfo | null;
  loading: boolean;
  temAcesso: (modulo: string) => boolean;
}

const PlanoContext = createContext<PlanoContextType>({
  plano: null,
  loading: true,
  temAcesso: () => true,
});

// Mapeamento de rotas para módulos do plano
const ROTA_MODULO: Record<string, string> = {
  "/": "dashboard",
  "/cardapio": "cardapio",
  "/caixa": "caixa",
  "/gastos-financeiros": "gastos",
  "/dre": "dre",
  "/relatorios": "relatorios_basicos",
  "/configuracoes": "configuracoes",
  "/comandas": "comandas",
  "/central-balcao": "central_balcao",
  "/cozinha": "cozinha",
  "/producao": "comandas", // produção depende de comandas
  "/insumos": "insumos",
  "/preparos": "preparos",
  "/estoque": "estoque",
  "/metas": "metas",
  "/dashboard-consolidado": "dashboard_consolidado",
  "/dashboard-gerencial": "dashboard_gerencial",
  "/projecao-estoque": "projecao_estoque",
  "/mix-ideal": "mix_ideal",
  "/historico-financeiro": "historico_financeiro",
  "/vendas-rapidas": "vendas_rapidas",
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
  const { unidadeAtiva } = useUnidades();
  const [plano, setPlano] = useState<PlanoInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!usuario) {
      setPlano(null);
      setLoading(false);
      return;
    }

    const estabId = unidadeAtiva?.id ?? usuario.estabelecimento_id;

    const fetchPlano = async () => {
      setLoading(true);
      try {
        const { data } = await supabase.rpc("get_plano_estabelecimento" as any, {
          p_estabelecimento_id: estabId,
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
  }, [usuario, unidadeAtiva?.id]);

  const temAcesso = useCallback(
    (modulo: string): boolean => {
      if (!plano) return false;
      return plano.modulos_permitidos.includes(modulo);
    },
    [plano]
  );

  return (
    <PlanoContext.Provider value={{ plano, loading, temAcesso }}>
      {children}
    </PlanoContext.Provider>
  );
}

export function usePlano() {
  return useContext(PlanoContext);
}
