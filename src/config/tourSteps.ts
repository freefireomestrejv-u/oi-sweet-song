import type { DriveStep } from "driver.js";

// Each page gets 3-5 essential steps only
export const tourSteps: Record<string, DriveStep[]> = {
  dashboard: [
    { element: "[data-tour='hero-card']", popover: { title: "Resumo do dia", description: "Aqui você vê faturamento e lucro do ciclo atual de forma rápida.", side: "bottom", align: "center" } },
    { element: "[data-tour='chart']", popover: { title: "Gráfico de vendas", description: "Acompanhe a evolução do faturamento ao longo dos dias.", side: "bottom", align: "center" } },
    { element: "[data-tour='quick-actions']", popover: { title: "Ações rápidas", description: "Acesse as principais funções do sistema com um clique.", side: "top", align: "center" } },
  ],
  comandas: [
    { element: "[data-tour='nova-comanda']", popover: { title: "Nova comanda", description: "Clique aqui para abrir uma nova comanda.", side: "bottom", align: "center" } },
    { element: "[data-tour='lista-comandas']", popover: { title: "Comandas abertas", description: "Veja todas as comandas ativas. Clique em uma para ver detalhes.", side: "top", align: "center" } },
    { element: "[data-tour='filtro-status']", popover: { title: "Filtros", description: "Filtre comandas por status: abertas, fechadas ou todas.", side: "bottom", align: "center" } },
  ],
  "vendas-rapidas": [
    { element: "[data-tour='busca-produto']", popover: { title: "Buscar produto", description: "Digite o nome do produto para encontrá-lo rapidamente.", side: "bottom", align: "center" } },
    { element: "[data-tour='categorias']", popover: { title: "Categorias", description: "Filtre os produtos por categoria.", side: "bottom", align: "center" } },
    { element: "[data-tour='carrinho']", popover: { title: "Carrinho", description: "Veja os itens adicionados e finalize a venda.", side: "left", align: "center" } },
  ],
  caixa: [
    { element: "[data-tour='status-caixa']", popover: { title: "Status do caixa", description: "Veja se o caixa está aberto ou fechado e o valor atual.", side: "bottom", align: "center" } },
    { element: "[data-tour='abrir-fechar']", popover: { title: "Abrir / Fechar caixa", description: "Use este botão para abrir ou fechar o caixa do dia.", side: "bottom", align: "center" } },
    { element: "[data-tour='historico-caixa']", popover: { title: "Histórico", description: "Consulte caixas anteriores e seus totais.", side: "top", align: "center" } },
  ],
  cardapio: [
    { element: "[data-tour='tab-produtos']", popover: { title: "Produtos", description: "Gerencie todos os produtos do seu cardápio.", side: "bottom", align: "center" } },
    { element: "[data-tour='tab-categorias']", popover: { title: "Categorias", description: "Organize seu cardápio em categorias.", side: "bottom", align: "center" } },
    { element: "[data-tour='conteudo-cardapio']", popover: { title: "Lista", description: "Aqui aparecem seus itens. Clique em um para editar.", side: "top", align: "center" } },
  ],
  estoque: [
    { element: "[data-tour='lista-estoque']", popover: { title: "Produtos em estoque", description: "Veja a quantidade atual de cada produto.", side: "top", align: "center" } },
    { element: "[data-tour='ajuste-estoque']", popover: { title: "Ajustar estoque", description: "Clique em um produto para ajustar a quantidade.", side: "bottom", align: "center" } },
    { element: "[data-tour='alertas']", popover: { title: "Alertas", description: "Produtos com estoque abaixo do mínimo aparecem em destaque.", side: "bottom", align: "center" } },
  ],
  insumos: [
    { element: "[data-tour='lista-insumos']", popover: { title: "Seus insumos", description: "Veja todos os ingredientes cadastrados e seu estoque.", side: "top", align: "center" } },
    { element: "[data-tour='novo-insumo']", popover: { title: "Novo insumo", description: "Cadastre um novo ingrediente aqui.", side: "bottom", align: "center" } },
    { element: "[data-tour='compra-insumo']", popover: { title: "Registrar compra", description: "Registre compras para atualizar estoque e custo.", side: "bottom", align: "center" } },
  ],
  relatorios: [
    { element: "[data-tour='filtro-periodo']", popover: { title: "Período", description: "Selecione o período que deseja analisar.", side: "bottom", align: "center" } },
    { element: "[data-tour='resumo-vendas']", popover: { title: "Resumo de vendas", description: "Totais de faturamento, ticket médio e quantidade de vendas.", side: "bottom", align: "center" } },
    { element: "[data-tour='ranking']", popover: { title: "Ranking de produtos", description: "Veja quais produtos mais vendem.", side: "top", align: "center" } },
  ],
  dre: [
    { element: "[data-tour='periodo-dre']", popover: { title: "Período", description: "Escolha o ciclo financeiro para análise.", side: "bottom", align: "center" } },
    { element: "[data-tour='receita']", popover: { title: "Receita bruta", description: "Total de vendas no período selecionado.", side: "bottom", align: "center" } },
    { element: "[data-tour='resultado']", popover: { title: "Resultado líquido", description: "Lucro ou prejuízo após todas as deduções.", side: "top", align: "center" } },
  ],
  "consultor-ia": [
    { element: "[data-tour='chat-input']", popover: { title: "Pergunte ao consultor", description: "Digite sua dúvida sobre o negócio. O consultor analisa seus dados reais.", side: "top", align: "center" } },
    { element: "[data-tour='chat-messages']", popover: { title: "Histórico", description: "Suas conversas anteriores ficam salvas aqui.", side: "bottom", align: "center" } },
  ],
  configuracoes: [
    { element: "[data-tour='config-estabelecimento']", popover: { title: "Dados do estabelecimento", description: "Configure nome, mesas e modo de comanda.", side: "bottom", align: "center" } },
    { element: "[data-tour='config-financeiro']", popover: { title: "Financeiro", description: "Taxas de cartão, impostos e dia de fechamento.", side: "bottom", align: "center" } },
    { element: "[data-tour='config-adicionais']", popover: { title: "Adicionais", description: "Configure campos extras para suas comandas.", side: "top", align: "center" } },
  ],
  funcionarios: [
    { element: "[data-tour='lista-funcionarios']", popover: { title: "Equipe", description: "Veja e gerencie todos os funcionários cadastrados.", side: "top", align: "center" } },
    { element: "[data-tour='novo-funcionario']", popover: { title: "Adicionar", description: "Cadastre novos membros da equipe.", side: "bottom", align: "center" } },
  ],
  compras: [
    { element: "[data-tour='nova-nota']", popover: { title: "Nova nota", description: "Registre uma nota fiscal de compra.", side: "bottom", align: "center" } },
    { element: "[data-tour='lista-notas']", popover: { title: "Histórico de compras", description: "Veja todas as notas registradas.", side: "top", align: "center" } },
    { element: "[data-tour='foto-nota']", popover: { title: "Foto da nota", description: "Tire uma foto e o sistema extrai os dados automaticamente.", side: "bottom", align: "center" } },
  ],
};
