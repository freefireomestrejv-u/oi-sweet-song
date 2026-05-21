import { useState, useCallback, useRef } from "react";
import { Upload, FileSpreadsheet, Check, AlertTriangle, Loader2, Trash2, Link, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUnidades } from "@/hooks/useUnidades";
import { useQueryClient } from "@tanstack/react-query";
import * as XLSX from "xlsx";

interface ProdutoIfood {
  nome: string;
  descricao: string;
  preco: number;
  categoria: string;
  foto_url: string | null;
  selecionado: boolean;
  duplicado: boolean;
}

export default function ImportarIfood() {
  const { usuario } = useAuth();
  const { estabelecimentoAtivoId } = useUnidades();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);

  const [produtos, setProdutos] = useState<ProdutoIfood[]>([]);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState("");
  const [ifoodUrl, setIfoodUrl] = useState("");
  const [scraping, setScraping] = useState(false);

  const estabId = estabelecimentoAtivoId ?? usuario?.estabelecimento_id;

  // ---- Shared: check duplicates ----
  const checkDuplicates = async (parsed: Omit<ProdutoIfood, "selecionado" | "duplicado">[]) => {
    const { data: existentes } = await supabase
      .from("produtos")
      .select("nome")
      .eq("estabelecimento_id", estabId!);

    const nomesExistentes = new Set((existentes || []).map((p: any) => p.nome.toLowerCase().trim()));

    return parsed.map(p => ({
      ...p,
      selecionado: true,
      duplicado: nomesExistentes.has(p.nome.toLowerCase().trim()),
    }));
  };

  // ---- FILE UPLOAD ----
  const handleFile = useCallback(async (file: File) => {
    setParsing(true);
    setFileName(file.name);
    try {
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });

      if (rows.length === 0) {
        toast.error("Arquivo vazio ou formato não reconhecido.");
        setParsing(false);
        return;
      }

      const firstRow = rows[0];
      const keys = Object.keys(firstRow);
      const findCol = (candidates: string[]) =>
        keys.find(k => candidates.some(c => k.toLowerCase().includes(c.toLowerCase())));

      const colNome = findCol(["nome", "name", "produto", "item", "título", "title"]) || keys[0];
      const colDesc = findCol(["descrição", "descricao", "description", "desc"]) || "";
      const colPreco = findCol(["preço", "preco", "price", "valor"]) || "";
      const colCat = findCol(["categoria", "category", "grupo", "group", "seção", "section"]) || "";

      const raw = rows
        .filter(r => r[colNome] && String(r[colNome]).trim())
        .map(r => {
          const nome = String(r[colNome]).trim();
          const rawPreco = colPreco ? r[colPreco] : 0;
          const preco = typeof rawPreco === "number" ? rawPreco : parseFloat(String(rawPreco).replace(/[^\d.,]/g, "").replace(",", ".")) || 0;
          return {
            nome,
            descricao: colDesc ? String(r[colDesc] || "").trim() : "",
            preco,
            categoria: colCat ? String(r[colCat] || "").trim() : "Importado iFood",
            foto_url: null,
          };
        });

      if (raw.length === 0) {
        toast.error("Nenhum produto encontrado no arquivo.");
      } else {
        const withDups = await checkDuplicates(raw);
        setProdutos(withDups);
        toast.success(`${withDups.length} produto(s) encontrado(s)!`);
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Erro ao processar o arquivo. Verifique se é um .xlsx válido.");
    } finally {
      setParsing(false);
    }
  }, [estabId]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  // ---- URL SCRAPING ----
  const handleScrapeUrl = async () => {
    const url = ifoodUrl.trim();
    if (!url) {
      toast.error("Cole o link do cardápio do iFood.");
      return;
    }
    if (!url.includes("ifood.com.br")) {
      toast.error("O link precisa ser do iFood (ifood.com.br).");
      return;
    }
    if (url.includes("portal.ifood.com.br")) {
      toast.error("Use o link público do restaurante (ifood.com.br/delivery/...), não o Portal do Parceiro.");
      return;
    }

    setScraping(true);
    try {
      const { data, error } = await supabase.functions.invoke("scrape-ifood-cardapio", {
        body: { url },
      });

      if (error) throw new Error(error.message);
      if (!data?.success) throw new Error(data?.error || "Erro ao extrair cardápio.");

      const rawProdutos = (data.produtos || []) as { nome: string; descricao: string; preco: number; categoria: string; foto_url: string | null }[];

      if (rawProdutos.length === 0) {
        toast.error("Nenhum produto encontrado na página. Tente usar a importação via arquivo .xlsx.");
        return;
      }

      const withDups = await checkDuplicates(rawProdutos);
      setProdutos(withDups);
      setFileName(`iFood (${rawProdutos.length} itens via link)`);
      toast.success(`${withDups.length} produto(s) extraído(s) do cardápio!`);
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Erro ao acessar o cardápio. Tente a importação via arquivo.");
    } finally {
      setScraping(false);
    }
  };

  // ---- Shared actions ----
  const toggleAll = (checked: boolean) => {
    setProdutos(prev => prev.map(p => ({ ...p, selecionado: checked })));
  };

  const toggleItem = (idx: number) => {
    setProdutos(prev => prev.map((p, i) => i === idx ? { ...p, selecionado: !p.selecionado } : p));
  };

  const handleImport = async () => {
    const selecionados = produtos.filter(p => p.selecionado);
    if (selecionados.length === 0) {
      toast.error("Selecione ao menos um produto.");
      return;
    }
    if (!estabId) return;

    setImporting(true);
    try {
      const categoriasUnicas = [...new Set(selecionados.map(p => p.categoria))];
      const { data: existingCats } = await supabase
        .from("categorias")
        .select("id, nome")
        .eq("estabelecimento_id", estabId);

      const catMap: Record<string, string> = {};
      for (const cat of existingCats || []) {
        catMap[cat.nome.toLowerCase().trim()] = cat.id;
      }

      for (const catNome of categoriasUnicas) {
        if (!catMap[catNome.toLowerCase().trim()]) {
          const { data: newCat, error } = await supabase
            .from("categorias")
            .insert({ nome: catNome, estabelecimento_id: estabId })
            .select("id")
            .single();
          if (error) throw error;
          catMap[catNome.toLowerCase().trim()] = newCat.id;
        }
      }

      let criados = 0;
      let atualizados = 0;

      for (const prod of selecionados) {
        const catId = catMap[prod.categoria.toLowerCase().trim()];
        if (prod.duplicado) {
          const { error } = await supabase
            .from("produtos")
            .update({ preco_venda: prod.preco })
            .eq("estabelecimento_id", estabId)
            .ilike("nome", prod.nome.trim());
          if (!error) atualizados++;
        } else {
          const { error } = await supabase
            .from("produtos")
            .insert({
              nome: prod.nome,
              descricao: prod.descricao || null,
              preco_venda: prod.preco,
              preco_custo: 0,
              categoria_id: catId,
              estabelecimento_id: estabId,
              ativo: true,
              modo_custo: "manual",
            });
          if (!error) criados++;
        }
      }

      let digitalCriados = 0;
      const { data: cardapioDigital } = await supabase
        .from("cardapio_digital")
        .select("id")
        .eq("estabelecimento_id", estabId)
        .limit(1)
        .maybeSingle();

      if (cardapioDigital) {
        const cdId = cardapioDigital.id;

        const { data: existingDigitalCats } = await supabase
          .from("cardapio_digital_categorias")
          .select("id, nome")
          .eq("cardapio_id", cdId);

        const digitalCatMap: Record<string, string> = {};
        for (const cat of existingDigitalCats || []) {
          digitalCatMap[cat.nome.toLowerCase().trim()] = cat.id;
        }

        for (const catNome of categoriasUnicas) {
          const key = catNome.toLowerCase().trim();
          if (!digitalCatMap[key]) {
            const { data: newCat, error } = await supabase
              .from("cardapio_digital_categorias")
              .insert({ nome: catNome, cardapio_id: cdId })
              .select("id")
              .single();
            if (!error && newCat) digitalCatMap[key] = newCat.id;
          }
        }

        const { data: existingDigitalProds } = await supabase
          .from("cardapio_digital_produtos")
          .select("nome")
          .eq("cardapio_id", cdId);
        const digitalExistentes = new Set((existingDigitalProds || []).map((p: any) => p.nome.toLowerCase().trim()));

        for (const prod of selecionados) {
          const key = prod.nome.toLowerCase().trim();
          const digitalCatId = digitalCatMap[prod.categoria.toLowerCase().trim()];
          if (!digitalExistentes.has(key) && digitalCatId) {
            // Proxy iFood image through edge function to avoid CORS
            let finalFotoUrl: string | null = null;
            if (prod.foto_url) {
              try {
                const { data: proxyData } = await supabase.functions.invoke("proxy-image", {
                  body: { image_url: prod.foto_url },
                });
                if (proxyData?.success && proxyData?.url) {
                  finalFotoUrl = proxyData.url;
                }
              } catch (e) {
                console.warn(`Falha ao fazer proxy da imagem para ${prod.nome}:`, e);
              }
            }

            const { error } = await supabase
              .from("cardapio_digital_produtos")
              .insert({
                nome: prod.nome,
                descricao: prod.descricao || null,
                preco: prod.preco,
                categoria_id: digitalCatId,
                cardapio_id: cdId,
                ativo: true,
                foto_url: finalFotoUrl,
              });
            if (!error) digitalCriados++;
          } else if (digitalExistentes.has(key) && digitalCatId) {
            // Update price AND photo for existing products
            let finalFotoUrl: string | null = null;
            if (prod.foto_url) {
              try {
                const { data: proxyData } = await supabase.functions.invoke("proxy-image", {
                  body: { image_url: prod.foto_url },
                });
                if (proxyData?.success && proxyData?.url) {
                  finalFotoUrl = proxyData.url;
                }
              } catch (e) {
                console.warn(`Falha ao fazer proxy da imagem para ${prod.nome}:`, e);
              }
            }
            const updatePayload: any = { preco: prod.preco, descricao: prod.descricao || null };
            if (finalFotoUrl) updatePayload.foto_url = finalFotoUrl;
            await supabase
              .from("cardapio_digital_produtos")
              .update(updatePayload)
              .eq("cardapio_id", cdId)
              .ilike("nome", prod.nome.trim());
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: ["produtos"] });
      queryClient.invalidateQueries({ queryKey: ["categorias"] });
      queryClient.invalidateQueries({ queryKey: ["cardapio-digital"] });

      const msgs: string[] = [];
      if (criados > 0) msgs.push(`${criados} criado(s)`);
      if (atualizados > 0) msgs.push(`${atualizados} atualizado(s)`);
      if (digitalCriados > 0) msgs.push(`${digitalCriados} no cardápio digital`);
      toast.success(`Importação concluída! ${msgs.join(", ")}.`);

      setProdutos([]);
      setFileName("");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Erro ao importar produtos.");
    } finally {
      setImporting(false);
    }
  };

  const selecionadosCount = produtos.filter(p => p.selecionado).length;
  const duplicadosCount = produtos.filter(p => p.duplicado).length;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Importar do iFood</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Importe seu cardápio do iFood via arquivo Excel ou diretamente pelo link do restaurante.
        </p>
      </div>

      {produtos.length === 0 && (
        <Tabs defaultValue="arquivo" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-muted/50">
            <TabsTrigger value="arquivo" className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4" />
              Via Arquivo
            </TabsTrigger>
            <TabsTrigger value="link" className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              Via Link
            </TabsTrigger>
          </TabsList>

          <TabsContent value="arquivo" className="space-y-4 mt-4">
            <Card className="border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Como exportar seu cardápio do iFood:</h3>
              <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1.5">
                <li>Acesse o <strong className="text-foreground">Portal do Parceiro iFood</strong></li>
                <li>Vá em <strong className="text-foreground">Cardápio → Gerenciar cardápio</strong></li>
                <li>Clique em <strong className="text-foreground">Exportar</strong> (ícone de download)</li>
                <li>Salve o arquivo <strong className="text-foreground">.xlsx</strong> e importe aqui</li>
              </ol>
            </Card>

            <div
              onDragOver={e => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileRef.current?.click()}
              className="border-2 border-dashed border-border hover:border-primary/50 rounded-2xl p-10 flex flex-col items-center justify-center gap-3 cursor-pointer transition-colors bg-muted/30"
            >
              {parsing ? (
                <Loader2 className="h-8 w-8 text-primary animate-spin" />
              ) : (
                <Upload className="h-8 w-8 text-muted-foreground" />
              )}
              <p className="text-sm text-muted-foreground text-center">
                {parsing ? "Processando..." : "Arraste o arquivo .xlsx aqui ou clique para selecionar"}
              </p>
              <input
                ref={fileRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                  e.target.value = "";
                }}
              />
            </div>
          </TabsContent>

          <TabsContent value="link" className="space-y-4 mt-4">
            <Card className="border-border bg-card p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Como importar via link:</h3>
              <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1.5">
                <li>Abra o <strong className="text-foreground">iFood</strong> no navegador (não o Portal do Parceiro)</li>
                <li>Pesquise e abra a <strong className="text-foreground">página pública do seu restaurante</strong></li>
                <li>O link deve ser parecido com: <code className="text-primary text-xs">ifood.com.br/delivery/cidade/nome-do-restaurante/uuid</code></li>
                <li>Copie o <strong className="text-foreground">link da barra de endereço</strong> e cole abaixo</li>
              </ol>
              <p className="text-xs text-amber-500 dark:text-amber-400 mt-2">
                ⚠️ Não use o link do Portal do Parceiro (portal.ifood.com.br). Use o link público que seus clientes acessam.
              </p>
            </Card>

            <div className="flex gap-3">
              <div className="flex-1 relative">
                <Link className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={ifoodUrl}
                  onChange={e => setIfoodUrl(e.target.value)}
                  placeholder="https://www.ifood.com.br/delivery/..."
                  className="pl-10"
                  disabled={scraping}
                />
              </div>
              <Button
                onClick={handleScrapeUrl}
                disabled={scraping || !ifoodUrl.trim()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold min-w-[140px]"
              >
                {scraping ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />Buscando...</>
                ) : (
                  <><Globe className="h-4 w-4 mr-2" />Buscar cardápio</>
                )}
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              💡 A extração via link pode não capturar todos os produtos. Para resultados completos, use a importação via arquivo.
            </p>
          </TabsContent>
        </Tabs>
      )}

      {produtos.length > 0 && (
        <>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="h-5 w-5 text-primary" />
              <span className="text-sm text-foreground font-medium">{fileName}</span>
              <span className="text-xs text-muted-foreground">({produtos.length} itens)</span>
              {duplicadosCount > 0 && (
                <span className="text-xs text-amber-500 dark:text-amber-400 flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {duplicadosCount} duplicado(s) — preço será atualizado
                </span>
              )}
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setProdutos([]); setFileName(""); }}
              className="text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-1" /> Limpar
            </Button>
          </div>

          <Card className="border-border bg-card overflow-hidden">
            <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left w-10">
                      <Checkbox
                        checked={selecionadosCount === produtos.length}
                        onCheckedChange={(c) => toggleAll(!!c)}
                      />
                    </th>
                    <th className="px-3 py-2 text-left text-muted-foreground font-medium">Produto</th>
                    <th className="px-3 py-2 text-left text-muted-foreground font-medium">Categoria</th>
                    <th className="px-3 py-2 text-right text-muted-foreground font-medium">Preço</th>
                    <th className="px-3 py-2 text-center text-muted-foreground font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {produtos.map((p, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2">
                        <Checkbox
                          checked={p.selecionado}
                          onCheckedChange={() => toggleItem(i)}
                        />
                      </td>
                      <td className="px-3 py-2">
                        <p className="text-foreground font-medium truncate max-w-[200px]">{p.nome}</p>
                        {p.descricao && (
                          <p className="text-xs text-muted-foreground truncate max-w-[200px]">{p.descricao}</p>
                        )}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{p.categoria}</td>
                      <td className="px-3 py-2 text-right text-foreground">
                        R$ {p.preco.toFixed(2).replace(".", ",")}
                      </td>
                      <td className="px-3 py-2 text-center">
                        {p.duplicado ? (
                          <span className="text-xs bg-amber-500/10 text-amber-500 dark:text-amber-400 px-2 py-0.5 rounded-full">Atualizar</span>
                        ) : (
                          <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">Novo</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">
              {selecionadosCount} de {produtos.length} selecionado(s)
            </p>
            <Button
              onClick={handleImport}
              disabled={importing || selecionadosCount === 0}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold"
            >
              {importing ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Importando...</>
              ) : (
                <><Check className="h-4 w-4 mr-2" />Importar {selecionadosCount} produto(s)</>
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
