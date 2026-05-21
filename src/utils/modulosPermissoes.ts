/**
 * Definição centralizada de todos os módulos e permissões do sistema.
 * Usada por CargosConfig, UsuariosConfig e sidebar.
 *
 * IMPORTANTE: Módulos exclusivos do dono/admin (multiunidades, configurações,
 * planos, gestão de equipe) NÃO aparecem aqui — são sempre bloqueados
 * para funcionários e não configuráveis.
 *
 * Cada módulo tem um `planoModulo` que indica qual chave no array
 * `modulos_permitidos` do plano o controla. Se o dono não tem acesso
 * a esse módulo no plano, o módulo inteiro ficará bloqueado no editor
 * de permissões (não pode dar ao funcionário o que ele mesmo não tem).
 */

export interface PermissaoDefinicao {
  id: string;
  nome: string;
  dependeDe?: string;
}

export interface ModuloDefinicao {
  id: string;
  nome: string;
  /** Chave correspondente em planos.modulos_permitidos. Se omitido, usa o próprio id. */
  planoModulo?: string;
  permissoes: PermissaoDefinicao[];
}

export const MODULOS: ModuloDefinicao[] = [
  // Dashboard NÃO aparece aqui — é exclusivo do admin
  {
    id: "comandas",
    nome: "Comandas",
    permissoes: [
      { id: "visualizar", nome: "Visualizar comandas" },
      { id: "criar", nome: "Criar comandas", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar comandas", dependeDe: "visualizar" },
      { id: "fechar", nome: "Fechar comandas", dependeDe: "visualizar" },
      { id: "cancelar_item", nome: "Cancelar itens", dependeDe: "visualizar" },
      { id: "desconto", nome: "Aplicar desconto", dependeDe: "visualizar" },
      { id: "reabrir", nome: "Reabrir comanda fechada", dependeDe: "visualizar" },
      { id: "alterar_pagamento", nome: "Alterar forma de pagamento", dependeDe: "visualizar" },
      { id: "excluir", nome: "Excluir comanda", dependeDe: "visualizar" },
    ],
  },
  {
    id: "central_balcao",
    nome: "Central do Balcão",
    permissoes: [
      { id: "visualizar", nome: "Visualizar central do balcão" },
    ],
  },
  {
    id: "producao",
    nome: "Produção / Cozinha",
    planoModulo: "cozinha",
    permissoes: [
      { id: "visualizar", nome: "Visualizar fila de produção" },
    ],
  },
  {
    id: "vendas_rapidas",
    nome: "Venda Rápida",
    permissoes: [
      { id: "visualizar", nome: "Visualizar venda rápida" },
      { id: "registrar", nome: "Registrar venda", dependeDe: "visualizar" },
    ],
  },
  {
    id: "caixa",
    nome: "Caixa",
    permissoes: [
      { id: "visualizar", nome: "Visualizar caixa" },
      { id: "abrir", nome: "Abrir caixa", dependeDe: "visualizar" },
      { id: "fechar", nome: "Fechar caixa", dependeDe: "visualizar" },
      { id: "sangria", nome: "Fazer sangria", dependeDe: "visualizar" },
      { id: "relatorios", nome: "Ver relatórios de caixa", dependeDe: "visualizar" },
    ],
  },
  {
    id: "cardapio",
    nome: "Cardápio",
    permissoes: [
      { id: "visualizar", nome: "Visualizar cardápio" },
      { id: "criar", nome: "Criar itens", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar itens", dependeDe: "visualizar" },
      { id: "excluir", nome: "Excluir itens", dependeDe: "visualizar" },
    ],
  },
  {
    id: "financeiro",
    nome: "Financeiro",
    planoModulo: "gastos",
    permissoes: [
      { id: "visualizar", nome: "Visualizar financeiro" },
      { id: "editar_gastos", nome: "Editar gastos", dependeDe: "visualizar" },
      { id: "ver_lucro", nome: "Ver lucro", dependeDe: "visualizar" },
      { id: "ver_impostos", nome: "Ver impostos", dependeDe: "visualizar" },
    ],
  },
  {
    id: "relatorios",
    nome: "Relatórios",
    planoModulo: "relatorios_basicos",
    permissoes: [
      { id: "visualizar", nome: "Visualizar relatórios" },
      { id: "exportar_pdf", nome: "Exportar relatórios em PDF", dependeDe: "visualizar" },
    ],
  },
  {
    id: "estoque",
    nome: "Estoque",
    permissoes: [
      { id: "visualizar", nome: "Visualizar estoque" },
      { id: "adicionar_insumos", nome: "Adicionar insumos", dependeDe: "visualizar" },
      { id: "editar_insumos", nome: "Editar insumos", dependeDe: "visualizar" },
      { id: "baixa_manual", nome: "Baixa manual", dependeDe: "visualizar" },
      { id: "relatorios", nome: "Ver relatórios", dependeDe: "visualizar" },
    ],
  },
  {
    id: "insumos",
    nome: "Insumos",
    permissoes: [
      { id: "visualizar", nome: "Visualizar insumos" },
      { id: "criar", nome: "Criar insumos", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar insumos", dependeDe: "visualizar" },
      { id: "excluir", nome: "Excluir insumos", dependeDe: "visualizar" },
    ],
  },
  {
    id: "preparos",
    nome: "Preparos",
    permissoes: [
      { id: "visualizar", nome: "Visualizar preparos" },
      { id: "criar", nome: "Criar preparos", dependeDe: "visualizar" },
      { id: "editar", nome: "Editar preparos", dependeDe: "visualizar" },
      { id: "produzir", nome: "Executar produção", dependeDe: "visualizar" },
    ],
  },
  {
    id: "compras",
    nome: "Compras",
    permissoes: [
      { id: "visualizar", nome: "Visualizar compras" },
      { id: "registrar", nome: "Registrar compra", dependeDe: "visualizar" },
    ],
  },
  {
    id: "promocoes",
    nome: "Promoções",
    permissoes: [
      { id: "visualizar", nome: "Visualizar promoções" },
      { id: "criar", nome: "Criar promoções", dependeDe: "visualizar" },
      { id: "encerrar", nome: "Encerrar promoções", dependeDe: "visualizar" },
    ],
  },
  {
    id: "metas",
    nome: "Metas",
    permissoes: [
      { id: "visualizar", nome: "Visualizar metas" },
      { id: "criar", nome: "Criar/editar metas", dependeDe: "visualizar" },
    ],
  },
  {
    id: "validade_perdas",
    nome: "Validade e Perdas",
    planoModulo: "validade",
    permissoes: [
      { id: "visualizar", nome: "Visualizar validades e perdas" },
      { id: "registrar_perda", nome: "Registrar perda", dependeDe: "visualizar" },
    ],
  },
  {
    id: "consultor_ia",
    nome: "Consultor IA",
    permissoes: [
      { id: "visualizar", nome: "Acessar consultor IA" },
    ],
  },
  {
    id: "chamadas",
    nome: "Chamadas",
    permissoes: [
      { id: "visualizar", nome: "Visualizar chamadas" },
      { id: "enviar", nome: "Enviar chamada", dependeDe: "visualizar" },
    ],
  },
  {
    id: "notas",
    nome: "Notas",
    permissoes: [
      { id: "visualizar", nome: "Visualizar notas" },
      { id: "criar", nome: "Criar/editar notas", dependeDe: "visualizar" },
    ],
  },
  {
    id: "alteracoes",
    nome: "Histórico de Alterações",
    permissoes: [
      { id: "visualizar", nome: "Visualizar alterações" },
      { id: "desfazer", nome: "Desfazer alterações", dependeDe: "visualizar" },
    ],
  },
];
