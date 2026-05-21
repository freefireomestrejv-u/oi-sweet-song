import { useState, useCallback } from "react";
import PremiumLoader from "@/components/PremiumLoader";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sparkles, RefreshCw, TrendingUp, AlertTriangle, Trophy, Package,
} from "lucide-react";
import { toast } from "sonner";
import { formatBRL } from "@/utils/format";

const fmt = formatBRL;

type Recomendacao = {
  nome: string;
  quantidade: number;
  margem_unitaria: number;
  faturamento_potencial: number;
};

export default function MixIdeal() {
  const { usuario, loading } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();

  const [recomendacoes, setRecomendacoes] = useState<Recomendacao[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const buscarRecomendacao = useCallback(async () => {
    if (!estabelecimentoAtivoId) return;
    setIsLoading(true);
    setErrorMsg(null);
    setRecomendacoes(null);

    try {
      const { data: insumos } = await supabase
        .from("insumos")
        .select("id, nome, estoque_atual, custo_unitario_atual, controla_estoque")
        .eq("estabelecimento_id", estabelecimentoAtivoId)
        .eq("controla_estoque", true);

      if (!insumos || insumos.length === 0) {
        setErrorMsg("Cadastre seus insumos e vincule fichas técnicas aos produtos para receber recomendações personalizadas.");
        return;
      }

      const estoqueMap: Record<string, number> = {};
      const custoMap: Record<string, number> = {};
      const nomeInsumoMap: Record<string, string> = {};
      insumos.forEach(i => {
        estoqueMap[i.id] = Number(i.estoque_atual);
        custoMap[i.id] = Number(i.custo_unitario_atual);
        nomeInsumoMap[i.id] = i.nome;
      });

      const { data: produtos } = await supabase
        .from("produtos")
        .select("id, nome, preco_venda, preco_custo")
        .eq("estabelecimento_id", estabelecimentoAtivoId)
        .eq("ativo", true);

      if (!produtos || produtos.length === 0) {
        setErrorMsg("Cadastre seus insumos e vincule fichas técnicas aos produtos para receber recomendações personalizadas.");
        return;
      }

      const produtoIds = produtos.map(p => p.id);
      const { data: fichas } = await supabase
        .from("produto_insumos")
        .select("produto_id, insumo_id, quantidade_usada")
        .in("produto_id", produtoIds);

      if (!fichas || fichas.length === 0) {
        setErrorMsg("Cadastre seus insumos e vincule fichas técnicas aos produtos para receber recomendações personalizadas.");
        return;
      }

      const fichasPorProduto: Record<string, { insumo_id: string; quantidade_usada: number }[]> = {};
      fichas.forEach(f => {
        if (!fichasPorProduto[f.produto_id]) fichasPorProduto[f.produto_id] = [];
        fichasPorProduto[f.produto_id].push({ insumo_id: f.insumo_id, quantidade_usada: Number(f.quantidade_usada) });
      });

      const resultados: Recomendacao[] = [];

      for (const produto of produtos) {
        const ficha = fichasPorProduto[produto.id];
        if (!ficha || ficha.length === 0) continue;

        let maxQtd = Infinity;
        for (const item of ficha) {
          const disponivel = estoqueMap[item.insumo_id] ?? 0;
          if (item.quantidade_usada <= 0) continue;
          const possivel = Math.floor(disponivel / item.quantidade_usada);
          maxQtd = Math.min(maxQtd, possivel);
        }

        if (!isFinite(maxQtd) || maxQtd <= 0) continue;

        const custoUnitario = ficha.reduce((sum, item) => sum + (custoMap[item.insumo_id] ?? 0) * item.quantidade_usada, 0);
        const margemUnitaria = Number(produto.preco_venda) - custoUnitario;

        resultados.push({
          nome: produto.nome,
          quantidade: maxQtd,
          margem_unitaria: margemUnitaria,
          faturamento_potencial: Number(produto.preco_venda) * maxQtd,
        });
      }

      if (resultados.length === 0) {
        setErrorMsg("Nenhum produto pode ser produzido com o estoque atual. Verifique se seus insumos possuem saldo.");
        return;
      }

      resultados.sort((a, b) => b.margem_unitaria - a.margem_unitaria);
      setRecomendacoes(resultados);
    } catch (err: any) {
      toast.error(err?.message ?? "Erro ao buscar recomendações");
      setErrorMsg("Erro inesperado. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, [estabelecimentoAtivoId]);

  if (!usuario) return <Navigate to="/login" replace />;

  return (
    <div className="min-h-full bg-background p-4 sm:p-6 lg:p-8 text-foreground">
      <div className="mx-auto max-w-3xl">

        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-orange-400/10 mb-4">
            <Sparkles className="h-7 w-7 text-orange-400" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">Aumente seu Lucro</h1>
          <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
            Com base nos insumos que você tem em estoque, identificamos quais produtos você pode produzir agora e quais deles geram mais lucro. Siga a recomendação para aproveitar ao máximo o que você já tem.
          </p>
        </div>

        {/* CTA Button */}
        {!recomendacoes && !errorMsg && (
          <div className="flex justify-center mb-10">
            <Button
              onClick={buscarRecomendacao}
              disabled={isLoading}
              className="bg-orange-500 text-white hover:bg-orange-400 font-bold px-8 py-6 text-base rounded-2xl gap-2"
            >
              {isLoading ? (
                <><RefreshCw className="h-5 w-5 animate-spin" /> Analisando...</>
              ) : (
                <><TrendingUp className="h-5 w-5" /> Ver recomendação</>
              )}
            </Button>
          </div>
        )}

        {/* Error */}
        {errorMsg && (
          <div className="rounded-2xl border border-border bg-card p-8 text-center mb-6">
            <AlertTriangle className="h-8 w-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">{errorMsg}</p>
            <Button
              onClick={buscarRecomendacao}
              disabled={isLoading}
              variant="outline"
              className="mt-4"
            >
              Tentar novamente
            </Button>
          </div>
        )}

        {/* Results */}
        {recomendacoes && recomendacoes.length > 0 && (
          <div className="space-y-4">
            {/* Refresh button */}
            <div className="flex justify-end">
              <Button
                onClick={buscarRecomendacao}
                disabled={isLoading}
                variant="outline"
                size="sm"
                className="gap-1.5"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
                Atualizar
              </Button>
            </div>

            {recomendacoes.map((r, i) => (
              <div
                key={r.nome}
                className={`rounded-2xl border p-5 transition-all ${
                  i === 0
                    ? "border-orange-400/30 bg-orange-400/5"
                    : "border-border bg-card"
                }`}
              >
                <div className="flex items-start gap-4">
                  {/* Rank */}
                  <div className={`flex items-center justify-center h-10 w-10 rounded-xl shrink-0 font-bold text-sm ${
                    i === 0 ? "bg-orange-500 text-white" : "bg-muted text-muted-foreground"
                  }`}>
                    {i === 0 ? <Trophy className="h-5 w-5" /> : `#${i + 1}`}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-base font-bold text-foreground truncate">{r.nome}</h3>
                      {i === 0 && (
                        <span className="text-[10px] font-bold bg-orange-400/20 text-orange-400 px-2 py-0.5 rounded-md whitespace-nowrap">
                          Melhor opção agora
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-x-6 gap-y-1 mt-2">
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Quantidade</p>
                        <p className="text-sm font-bold text-foreground">{r.quantidade} unidades</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Margem unitária</p>
                        <p className={`text-sm font-bold ${r.margem_unitaria >= 0 ? "text-orange-400" : "text-red-400"}`}>
                          {fmt(r.margem_unitaria)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Faturamento potencial</p>
                        <p className="text-sm font-bold text-foreground">{fmt(r.faturamento_potencial)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
