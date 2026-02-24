export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      assinaturas: {
        Row: {
          criado_em: string
          estabelecimento_id: string
          expira_em: string | null
          id: string
          inicio_em: string
          mp_payer_email: string | null
          mp_plan_id: string | null
          mp_subscription_id: string | null
          periodo: string
          plano_id: string
          status: string
        }
        Insert: {
          criado_em?: string
          estabelecimento_id: string
          expira_em?: string | null
          id?: string
          inicio_em?: string
          mp_payer_email?: string | null
          mp_plan_id?: string | null
          mp_subscription_id?: string | null
          periodo?: string
          plano_id: string
          status?: string
        }
        Update: {
          criado_em?: string
          estabelecimento_id?: string
          expira_em?: string | null
          id?: string
          inicio_em?: string
          mp_payer_email?: string | null
          mp_plan_id?: string | null
          mp_subscription_id?: string | null
          periodo?: string
          plano_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: true
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_plano_id_fkey"
            columns: ["plano_id"]
            isOneToOne: false
            referencedRelation: "planos"
            referencedColumns: ["id"]
          },
        ]
      }
      caixas: {
        Row: {
          aberto_em: string
          aberto_por: string
          diferenca_dinheiro: number | null
          estabelecimento_id: string
          fechado_em: string | null
          fechado_por: string | null
          id: string
          status: string
          total_credito: number
          total_debito: number
          total_dinheiro: number
          total_geral: number
          total_pix: number
          valor_contado_dinheiro: number | null
          valor_inicial: number
        }
        Insert: {
          aberto_em?: string
          aberto_por: string
          diferenca_dinheiro?: number | null
          estabelecimento_id: string
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          status?: string
          total_credito?: number
          total_debito?: number
          total_dinheiro?: number
          total_geral?: number
          total_pix?: number
          valor_contado_dinheiro?: number | null
          valor_inicial?: number
        }
        Update: {
          aberto_em?: string
          aberto_por?: string
          diferenca_dinheiro?: number | null
          estabelecimento_id?: string
          fechado_em?: string | null
          fechado_por?: string | null
          id?: string
          status?: string
          total_credito?: number
          total_debito?: number
          total_dinheiro?: number
          total_geral?: number
          total_pix?: number
          valor_contado_dinheiro?: number | null
          valor_inicial?: number
        }
        Relationships: [
          {
            foreignKeyName: "caixas_aberto_por_fkey"
            columns: ["aberto_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixas_estabelecimento_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "caixas_fechado_por_fkey"
            columns: ["fechado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      cargos: {
        Row: {
          atualizado_em: string
          criado_em: string
          descricao: string | null
          estabelecimento_id: string
          id: string
          nome: string
        }
        Insert: {
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          estabelecimento_id: string
          id?: string
          nome: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          descricao?: string | null
          estabelecimento_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "cargos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      categorias: {
        Row: {
          ativo: boolean
          created_at: string
          estabelecimento_id: string
          id: string
          nome: string
          ordem_exibicao: number
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          estabelecimento_id: string
          id?: string
          nome: string
          ordem_exibicao?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          estabelecimento_id?: string
          id?: string
          nome?: string
          ordem_exibicao?: number
        }
        Relationships: [
          {
            foreignKeyName: "categorias_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      comanda_itens: {
        Row: {
          atualizado_em: string
          comanda_id: string
          created_at: string
          id: string
          modo: string
          nome_produto: string
          observacao_item: string | null
          ordem_chegada: string
          preco_unitario: number
          produto_id: string
          quantidade: number
          quantidade_enviada: number
          quantidade_ja_paga: number
          quantidade_pedida: number
          status_item: string
          subtotal: number
        }
        Insert: {
          atualizado_em?: string
          comanda_id: string
          created_at?: string
          id?: string
          modo?: string
          nome_produto: string
          observacao_item?: string | null
          ordem_chegada?: string
          preco_unitario: number
          produto_id: string
          quantidade?: number
          quantidade_enviada?: number
          quantidade_ja_paga?: number
          quantidade_pedida?: number
          status_item?: string
          subtotal: number
        }
        Update: {
          atualizado_em?: string
          comanda_id?: string
          created_at?: string
          id?: string
          modo?: string
          nome_produto?: string
          observacao_item?: string | null
          ordem_chegada?: string
          preco_unitario?: number
          produto_id?: string
          quantidade?: number
          quantidade_enviada?: number
          quantidade_ja_paga?: number
          quantidade_pedida?: number
          status_item?: string
          subtotal?: number
        }
        Relationships: [
          {
            foreignKeyName: "comanda_itens_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comanda_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      comandas: {
        Row: {
          adicionais: Json | null
          caixa_id: string | null
          closed_at: string | null
          created_at: string
          criada_por: string
          em_edicao_em: string | null
          em_edicao_por: string | null
          estabelecimento_id: string
          forma_pagamento: string | null
          id: string
          nome_cliente: string | null
          numero: number
          numero_diario: number
          numero_mesa: string | null
          observacoes: string | null
          status: string
          status_pagamento: string
          status_producao: string
          valor_pago: number
          valor_total: number
        }
        Insert: {
          adicionais?: Json | null
          caixa_id?: string | null
          closed_at?: string | null
          created_at?: string
          criada_por: string
          em_edicao_em?: string | null
          em_edicao_por?: string | null
          estabelecimento_id: string
          forma_pagamento?: string | null
          id?: string
          nome_cliente?: string | null
          numero: number
          numero_diario?: number
          numero_mesa?: string | null
          observacoes?: string | null
          status?: string
          status_pagamento?: string
          status_producao?: string
          valor_pago?: number
          valor_total?: number
        }
        Update: {
          adicionais?: Json | null
          caixa_id?: string | null
          closed_at?: string | null
          created_at?: string
          criada_por?: string
          em_edicao_em?: string | null
          em_edicao_por?: string | null
          estabelecimento_id?: string
          forma_pagamento?: string | null
          id?: string
          nome_cliente?: string | null
          numero?: number
          numero_diario?: number
          numero_mesa?: string | null
          observacoes?: string | null
          status?: string
          status_pagamento?: string
          status_producao?: string
          valor_pago?: number
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "comandas_caixa_id_fkey"
            columns: ["caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_em_edicao_por_fkey"
            columns: ["em_edicao_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comandas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      compras_insumos: {
        Row: {
          created_at: string
          custo_unitario_calculado: number
          estabelecimento_id: string
          estoque_adicionado: number
          id: string
          insumo_id: string
          quantidade_comprada: number
          quantidade_por_unidade_compra: number
          usuario_id: string | null
          valor_pago_por_unidade_compra: number
        }
        Insert: {
          created_at?: string
          custo_unitario_calculado: number
          estabelecimento_id: string
          estoque_adicionado: number
          id?: string
          insumo_id: string
          quantidade_comprada?: number
          quantidade_por_unidade_compra: number
          usuario_id?: string | null
          valor_pago_por_unidade_compra: number
        }
        Update: {
          created_at?: string
          custo_unitario_calculado?: number
          estabelecimento_id?: string
          estoque_adicionado?: number
          id?: string
          insumo_id?: string
          quantidade_comprada?: number
          quantidade_por_unidade_compra?: number
          usuario_id?: string | null
          valor_pago_por_unidade_compra?: number
        }
        Relationships: [
          {
            foreignKeyName: "compras_insumos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "compras_insumos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes_adicionais_comanda: {
        Row: {
          ativo: boolean
          criado_em: string
          estabelecimento_id: string
          id: string
          nome: string
          opcoes: Json | null
          ordem: number
          tipo: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          estabelecimento_id: string
          id?: string
          nome: string
          opcoes?: Json | null
          ordem?: number
          tipo?: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          nome?: string
          opcoes?: Json | null
          ordem?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_adicionais_estabelecimento"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes_financeiras: {
        Row: {
          aliquota_percentual: number
          created_at: string
          dia_fechamento: number
          estabelecimento_id: string
          id: string
          percentual_imposto: number | null
          regime_tributario: string | null
          taxa_credito_percentual: number
          taxa_debito_percentual: number
          tipo_imposto: string | null
          valor_das: number | null
        }
        Insert: {
          aliquota_percentual?: number
          created_at?: string
          dia_fechamento?: number
          estabelecimento_id: string
          id?: string
          percentual_imposto?: number | null
          regime_tributario?: string | null
          taxa_credito_percentual?: number
          taxa_debito_percentual?: number
          tipo_imposto?: string | null
          valor_das?: number | null
        }
        Update: {
          aliquota_percentual?: number
          created_at?: string
          dia_fechamento?: number
          estabelecimento_id?: string
          id?: string
          percentual_imposto?: number | null
          regime_tributario?: string | null
          taxa_credito_percentual?: number
          taxa_debito_percentual?: number
          tipo_imposto?: string | null
          valor_das?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "configuracoes_financeiras_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      estabelecimentos: {
        Row: {
          created_at: string
          estilo_comanda: string
          id: string
          momento_identificacao: string
          nome: string
          onboarding_concluido: boolean
          parent_id: string | null
        }
        Insert: {
          created_at?: string
          estilo_comanda?: string
          id?: string
          momento_identificacao?: string
          nome: string
          onboarding_concluido?: boolean
          parent_id?: string | null
        }
        Update: {
          created_at?: string
          estilo_comanda?: string
          id?: string
          momento_identificacao?: string
          nome?: string
          onboarding_concluido?: boolean
          parent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "estabelecimentos_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque: {
        Row: {
          id: string
          produto_id: string
          quantidade_atual: number
          updated_at: string
        }
        Insert: {
          id?: string
          produto_id: string
          quantidade_atual?: number
          updated_at?: string
        }
        Update: {
          id?: string
          produto_id?: string
          quantidade_atual?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: true
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      fila_impressao: {
        Row: {
          comanda_id: string
          criado_em: string
          estabelecimento_id: string
          id: string
          impresso_em: string | null
          item_id: string
          setor: string
          status: string
          tentativas: number
          tipo_evento: string
        }
        Insert: {
          comanda_id: string
          criado_em?: string
          estabelecimento_id: string
          id?: string
          impresso_em?: string | null
          item_id: string
          setor?: string
          status?: string
          tentativas?: number
          tipo_evento?: string
        }
        Update: {
          comanda_id?: string
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          impresso_em?: string | null
          item_id?: string
          setor?: string
          status?: string
          tentativas?: number
          tipo_evento?: string
        }
        Relationships: []
      }
      gastos_fixos: {
        Row: {
          ativo: boolean
          created_at: string
          descricao: string
          estabelecimento_id: string
          id: string
          observacao: string | null
          valor: number
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          descricao: string
          estabelecimento_id: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          descricao?: string
          estabelecimento_id?: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "gastos_fixos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      gastos_variaveis: {
        Row: {
          created_at: string
          data_referencia: string | null
          descricao: string
          estabelecimento_id: string
          id: string
          observacao: string | null
          valor: number
        }
        Insert: {
          created_at?: string
          data_referencia?: string | null
          descricao: string
          estabelecimento_id: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Update: {
          created_at?: string
          data_referencia?: string | null
          descricao?: string
          estabelecimento_id?: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "gastos_variaveis_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_ciclos: {
        Row: {
          created_at: string
          data_fim: string
          data_inicio: string
          estabelecimento_id: string
          fechado_em: string
          id: string
          total_fixos: number
          total_geral: number
          total_variaveis: number
        }
        Insert: {
          created_at?: string
          data_fim: string
          data_inicio: string
          estabelecimento_id: string
          fechado_em?: string
          id?: string
          total_fixos?: number
          total_geral?: number
          total_variaveis?: number
        }
        Update: {
          created_at?: string
          data_fim?: string
          data_inicio?: string
          estabelecimento_id?: string
          fechado_em?: string
          id?: string
          total_fixos?: number
          total_geral?: number
          total_variaveis?: number
        }
        Relationships: [
          {
            foreignKeyName: "historico_ciclos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_itens_fixos: {
        Row: {
          ciclo_id: string
          created_at: string
          descricao: string
          id: string
          observacao: string | null
          valor: number
        }
        Insert: {
          ciclo_id: string
          created_at?: string
          descricao: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Update: {
          ciclo_id?: string
          created_at?: string
          descricao?: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "historico_itens_fixos_ciclo_id_fkey"
            columns: ["ciclo_id"]
            isOneToOne: false
            referencedRelation: "historico_ciclos"
            referencedColumns: ["id"]
          },
        ]
      }
      historico_itens_variaveis: {
        Row: {
          ciclo_id: string
          created_at: string
          data_lancamento: string | null
          descricao: string
          id: string
          observacao: string | null
          valor: number
        }
        Insert: {
          ciclo_id: string
          created_at?: string
          data_lancamento?: string | null
          descricao: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Update: {
          ciclo_id?: string
          created_at?: string
          data_lancamento?: string | null
          descricao?: string
          id?: string
          observacao?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "historico_itens_variaveis_ciclo_id_fkey"
            columns: ["ciclo_id"]
            isOneToOne: false
            referencedRelation: "historico_ciclos"
            referencedColumns: ["id"]
          },
        ]
      }
      ifood_importacoes: {
        Row: {
          created_at: string
          estabelecimento_id: string
          faturamento_bruto: number
          faturamento_liquido: number
          id: string
          periodo_fim: string | null
          periodo_inicio: string | null
          total_taxas: number
        }
        Insert: {
          created_at?: string
          estabelecimento_id: string
          faturamento_bruto?: number
          faturamento_liquido?: number
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          total_taxas?: number
        }
        Update: {
          created_at?: string
          estabelecimento_id?: string
          faturamento_bruto?: number
          faturamento_liquido?: number
          id?: string
          periodo_fim?: string | null
          periodo_inicio?: string | null
          total_taxas?: number
        }
        Relationships: [
          {
            foreignKeyName: "ifood_importacoes_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      insumos: {
        Row: {
          controla_estoque: boolean
          created_at: string
          custo_unitario_atual: number
          estabelecimento_id: string
          estoque_atual: number
          estoque_minimo: number
          id: string
          nome: string
          unidade_medida: string
          updated_at: string
        }
        Insert: {
          controla_estoque?: boolean
          created_at?: string
          custo_unitario_atual?: number
          estabelecimento_id: string
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome: string
          unidade_medida?: string
          updated_at?: string
        }
        Update: {
          controla_estoque?: boolean
          created_at?: string
          custo_unitario_atual?: number
          estabelecimento_id?: string
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome?: string
          unidade_medida?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "insumos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      lotes_insumos: {
        Row: {
          ativo: boolean
          created_at: string
          custo_unitario: number
          data_entrada: string
          data_validade: string
          estabelecimento_id: string
          id: string
          insumo_id: string
          lote: string | null
          quantidade: number
          usuario_id: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          custo_unitario?: number
          data_entrada?: string
          data_validade: string
          estabelecimento_id: string
          id?: string
          insumo_id: string
          lote?: string | null
          quantidade?: number
          usuario_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          custo_unitario?: number
          data_entrada?: string
          data_validade?: string
          estabelecimento_id?: string
          id?: string
          insumo_id?: string
          lote?: string | null
          quantidade?: number
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lotes_insumos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_insumos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      lotes_preparos: {
        Row: {
          ativo: boolean
          created_at: string
          custo_unitario: number
          data_entrada: string
          data_validade: string
          estabelecimento_id: string
          id: string
          lote: string | null
          preparo_id: string
          quantidade: number
          usuario_id: string | null
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          custo_unitario?: number
          data_entrada?: string
          data_validade: string
          estabelecimento_id: string
          id?: string
          lote?: string | null
          preparo_id: string
          quantidade?: number
          usuario_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          custo_unitario?: number
          data_entrada?: string
          data_validade?: string
          estabelecimento_id?: string
          id?: string
          lote?: string | null
          preparo_id?: string
          quantidade?: number
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lotes_preparos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_preparos_preparo_id_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lotes_preparos_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      metas_financeiras: {
        Row: {
          ativo: boolean
          created_at: string
          data_fim: string
          data_inicio: string
          descricao: string | null
          estabelecimento_id: string
          id: string
          periodo: string
          tipo: string
          updated_at: string
          valor_meta: number
        }
        Insert: {
          ativo?: boolean
          created_at?: string
          data_fim: string
          data_inicio: string
          descricao?: string | null
          estabelecimento_id: string
          id?: string
          periodo?: string
          tipo: string
          updated_at?: string
          valor_meta?: number
        }
        Update: {
          ativo?: boolean
          created_at?: string
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          estabelecimento_id?: string
          id?: string
          periodo?: string
          tipo?: string
          updated_at?: string
          valor_meta?: number
        }
        Relationships: []
      }
      movimentacoes_estoque: {
        Row: {
          created_at: string
          id: string
          observacao: string | null
          produto_id: string
          quantidade: number
          tipo: string
          usuario_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          observacao?: string | null
          produto_id: string
          quantidade: number
          tipo: string
          usuario_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          observacao?: string | null
          produto_id?: string
          quantidade?: number
          tipo?: string
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_estoque_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_estoque_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes_preparo: {
        Row: {
          criado_em: string
          id: string
          preparo_id: string
          quantidade: number
          referencia: string | null
          tipo: string
        }
        Insert: {
          criado_em?: string
          id?: string
          preparo_id: string
          quantidade: number
          referencia?: string | null
          tipo: string
        }
        Update: {
          criado_em?: string
          id?: string
          preparo_id?: string
          quantidade?: number
          referencia?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_preparo_preparo_id_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamento_itens: {
        Row: {
          comanda_item_id: string
          id: string
          pagamento_id: string
          quantidade: number
          subtotal: number
          valor_unitario: number
        }
        Insert: {
          comanda_item_id: string
          id?: string
          pagamento_id: string
          quantidade?: number
          subtotal: number
          valor_unitario: number
        }
        Update: {
          comanda_item_id?: string
          id?: string
          pagamento_id?: string
          quantidade?: number
          subtotal?: number
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamento_itens_comanda_item_fkey"
            columns: ["comanda_item_id"]
            isOneToOne: false
            referencedRelation: "comanda_itens"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamento_itens_pagamento_fkey"
            columns: ["pagamento_id"]
            isOneToOne: false
            referencedRelation: "pagamentos"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          comanda_id: string
          criado_em: string
          estabelecimento_id: string
          id: string
          metodo: string
          registrado_por: string
          valor: number
        }
        Insert: {
          comanda_id: string
          criado_em?: string
          estabelecimento_id: string
          id?: string
          metodo?: string
          registrado_por: string
          valor: number
        }
        Update: {
          comanda_id?: string
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          metodo?: string
          registrado_por?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_comanda_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_estabelecimento_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_usuario_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_balcao: {
        Row: {
          comanda_id: string
          criado_em: string
          criado_por: string
          estabelecimento_id: string
          id: string
          impresso_em: string | null
          status: string
          visualizado_em: string | null
        }
        Insert: {
          comanda_id: string
          criado_em?: string
          criado_por: string
          estabelecimento_id: string
          id?: string
          impresso_em?: string | null
          status?: string
          visualizado_em?: string | null
        }
        Update: {
          comanda_id?: string
          criado_em?: string
          criado_por?: string
          estabelecimento_id?: string
          id?: string
          impresso_em?: string | null
          status?: string
          visualizado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_pedidos_balcao_comanda"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pedidos_balcao_estabelecimento"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_pedidos_balcao_usuario"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pedidos_balcao_itens: {
        Row: {
          id: string
          item_id: string
          modo: string
          nome_produto: string
          observacao_item: string | null
          pedido_balcao_id: string
          quantidade: number
        }
        Insert: {
          id?: string
          item_id: string
          modo?: string
          nome_produto: string
          observacao_item?: string | null
          pedido_balcao_id: string
          quantidade?: number
        }
        Update: {
          id?: string
          item_id?: string
          modo?: string
          nome_produto?: string
          observacao_item?: string | null
          pedido_balcao_id?: string
          quantidade?: number
        }
        Relationships: [
          {
            foreignKeyName: "fk_pedidos_balcao_itens_pedido"
            columns: ["pedido_balcao_id"]
            isOneToOne: false
            referencedRelation: "pedidos_balcao"
            referencedColumns: ["id"]
          },
        ]
      }
      perdas: {
        Row: {
          created_at: string
          estabelecimento_id: string
          id: string
          insumo_id: string | null
          lote_id: string | null
          motivo: string | null
          observacao: string | null
          preparo_id: string | null
          produto_id: string | null
          quantidade: number
          responsavel: string | null
          tipo_perda: string
          usuario_registro_id: string
          valor_total_custo: number
          valor_unitario_base: number
        }
        Insert: {
          created_at?: string
          estabelecimento_id: string
          id?: string
          insumo_id?: string | null
          lote_id?: string | null
          motivo?: string | null
          observacao?: string | null
          preparo_id?: string | null
          produto_id?: string | null
          quantidade: number
          responsavel?: string | null
          tipo_perda?: string
          usuario_registro_id: string
          valor_total_custo?: number
          valor_unitario_base?: number
        }
        Update: {
          created_at?: string
          estabelecimento_id?: string
          id?: string
          insumo_id?: string | null
          lote_id?: string | null
          motivo?: string | null
          observacao?: string | null
          preparo_id?: string | null
          produto_id?: string | null
          quantidade?: number
          responsavel?: string | null
          tipo_perda?: string
          usuario_registro_id?: string
          valor_total_custo?: number
          valor_unitario_base?: number
        }
        Relationships: [
          {
            foreignKeyName: "perdas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdas_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdas_preparo_id_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdas_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perdas_usuario_registro_id_fkey"
            columns: ["usuario_registro_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      permissoes_cargo: {
        Row: {
          cargo_id: string
          concedida: boolean
          criado_em: string
          id: string
          modulo: string
          permissao: string
        }
        Insert: {
          cargo_id: string
          concedida?: boolean
          criado_em?: string
          id?: string
          modulo: string
          permissao: string
        }
        Update: {
          cargo_id?: string
          concedida?: boolean
          criado_em?: string
          id?: string
          modulo?: string
          permissao?: string
        }
        Relationships: [
          {
            foreignKeyName: "permissoes_cargo_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["id"]
          },
        ]
      }
      permissoes_usuario: {
        Row: {
          concedida: boolean
          criado_em: string
          id: string
          modulo: string
          permissao: string
          usuario_id: string
        }
        Insert: {
          concedida?: boolean
          criado_em?: string
          id?: string
          modulo: string
          permissao: string
          usuario_id: string
        }
        Update: {
          concedida?: boolean
          criado_em?: string
          id?: string
          modulo?: string
          permissao?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "permissoes_usuario_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      planos: {
        Row: {
          ativo: boolean
          criado_em: string
          descricao: string | null
          id: string
          max_unidades: number
          modulos_permitidos: string[]
          nome: string
          preco_mensal: number
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          id?: string
          max_unidades?: number
          modulos_permitidos?: string[]
          nome: string
          preco_mensal?: number
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          descricao?: string | null
          id?: string
          max_unidades?: number
          modulos_permitidos?: string[]
          nome?: string
          preco_mensal?: number
        }
        Relationships: []
      }
      preparo_itens: {
        Row: {
          criado_em: string
          id: string
          insumo_id: string
          preparo_id: string
          quantidade_usada: number
        }
        Insert: {
          criado_em?: string
          id?: string
          insumo_id: string
          preparo_id: string
          quantidade_usada: number
        }
        Update: {
          criado_em?: string
          id?: string
          insumo_id?: string
          preparo_id?: string
          quantidade_usada?: number
        }
        Relationships: [
          {
            foreignKeyName: "preparo_itens_insumo_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "preparo_itens_preparo_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
        ]
      }
      preparos: {
        Row: {
          criado_em: string
          custo_total_calculado: number
          custo_unitario_calculado: number
          estabelecimento_id: string
          estoque_atual: number
          id: string
          nome: string
          rendimento_total: number
          unidade_medida: string
        }
        Insert: {
          criado_em?: string
          custo_total_calculado?: number
          custo_unitario_calculado?: number
          estabelecimento_id: string
          estoque_atual?: number
          id?: string
          nome: string
          rendimento_total: number
          unidade_medida?: string
        }
        Update: {
          criado_em?: string
          custo_total_calculado?: number
          custo_unitario_calculado?: number
          estabelecimento_id?: string
          estoque_atual?: number
          id?: string
          nome?: string
          rendimento_total?: number
          unidade_medida?: string
        }
        Relationships: [
          {
            foreignKeyName: "preparos_estabelecimento_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      producoes_preparo: {
        Row: {
          criado_em: string
          custo_total_producao: number
          custo_unitario_producao: number
          estabelecimento_id: string
          id: string
          preparo_id: string
          quantidade_produzida: number
          usuario_id: string | null
        }
        Insert: {
          criado_em?: string
          custo_total_producao?: number
          custo_unitario_producao?: number
          estabelecimento_id: string
          id?: string
          preparo_id: string
          quantidade_produzida: number
          usuario_id?: string | null
        }
        Update: {
          criado_em?: string
          custo_total_producao?: number
          custo_unitario_producao?: number
          estabelecimento_id?: string
          id?: string
          preparo_id?: string
          quantidade_produzida?: number
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "producoes_preparo_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producoes_preparo_preparo_id_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producoes_preparo_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      produto_insumos: {
        Row: {
          created_at: string
          id: string
          insumo_id: string
          produto_id: string
          quantidade_usada: number
        }
        Insert: {
          created_at?: string
          id?: string
          insumo_id: string
          produto_id: string
          quantidade_usada: number
        }
        Update: {
          created_at?: string
          id?: string
          insumo_id?: string
          produto_id?: string
          quantidade_usada?: number
        }
        Relationships: [
          {
            foreignKeyName: "produto_insumos_insumo_id_fkey"
            columns: ["insumo_id"]
            isOneToOne: false
            referencedRelation: "insumos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_insumos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      produto_preparos: {
        Row: {
          created_at: string
          id: string
          preparo_id: string
          produto_id: string
          quantidade_usada: number
        }
        Insert: {
          created_at?: string
          id?: string
          preparo_id: string
          produto_id: string
          quantidade_usada: number
        }
        Update: {
          created_at?: string
          id?: string
          preparo_id?: string
          produto_id?: string
          quantidade_usada?: number
        }
        Relationships: [
          {
            foreignKeyName: "produto_preparos_preparo_id_fkey"
            columns: ["preparo_id"]
            isOneToOne: false
            referencedRelation: "preparos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produto_preparos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      produtos: {
        Row: {
          ativo: boolean
          categoria_id: string
          controla_estoque: boolean
          created_at: string
          estabelecimento_id: string
          estoque_minimo: number
          id: string
          modo_custo: string
          nome: string
          ordem_exibicao: number
          preco_custo: number
          preco_venda: number
          setor: string
        }
        Insert: {
          ativo?: boolean
          categoria_id: string
          controla_estoque?: boolean
          created_at?: string
          estabelecimento_id: string
          estoque_minimo?: number
          id?: string
          modo_custo?: string
          nome: string
          ordem_exibicao?: number
          preco_custo?: number
          preco_venda?: number
          setor?: string
        }
        Update: {
          ativo?: boolean
          categoria_id?: string
          controla_estoque?: boolean
          created_at?: string
          estabelecimento_id?: string
          estoque_minimo?: number
          id?: string
          modo_custo?: string
          nome?: string
          ordem_exibicao?: number
          preco_custo?: number
          preco_venda?: number
          setor?: string
        }
        Relationships: [
          {
            foreignKeyName: "produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "produtos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      usuarios: {
        Row: {
          ativo: boolean
          auth_user_id: string
          cargo_id: string | null
          created_at: string
          email: string
          estabelecimento_id: string
          id: string
          nome: string
          tipo: string
          tipo_conta: string
        }
        Insert: {
          ativo?: boolean
          auth_user_id: string
          cargo_id?: string | null
          created_at?: string
          email: string
          estabelecimento_id: string
          id?: string
          nome: string
          tipo?: string
          tipo_conta?: string
        }
        Update: {
          ativo?: boolean
          auth_user_id?: string
          cargo_id?: string | null
          created_at?: string
          email?: string
          estabelecimento_id?: string
          id?: string
          nome?: string
          tipo?: string
          tipo_conta?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_cargo_id_fkey"
            columns: ["cargo_id"]
            isOneToOne: false
            referencedRelation: "cargos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      venda_rapida_itens: {
        Row: {
          id: string
          nome_produto: string
          preco_unitario: number
          produto_id: string
          quantidade: number
          subtotal: number
          venda_rapida_id: string
        }
        Insert: {
          id?: string
          nome_produto: string
          preco_unitario: number
          produto_id: string
          quantidade?: number
          subtotal: number
          venda_rapida_id: string
        }
        Update: {
          id?: string
          nome_produto?: string
          preco_unitario?: number
          produto_id?: string
          quantidade?: number
          subtotal?: number
          venda_rapida_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "venda_rapida_itens_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venda_rapida_itens_venda_rapida_id_fkey"
            columns: ["venda_rapida_id"]
            isOneToOne: false
            referencedRelation: "vendas_rapidas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_rapidas: {
        Row: {
          caixa_id: string | null
          created_at: string
          estabelecimento_id: string
          forma_pagamento: string
          id: string
          observacoes: string | null
          registrado_por: string
          valor_total: number
        }
        Insert: {
          caixa_id?: string | null
          created_at?: string
          estabelecimento_id: string
          forma_pagamento?: string
          id?: string
          observacoes?: string | null
          registrado_por: string
          valor_total?: number
        }
        Update: {
          caixa_id?: string | null
          created_at?: string
          estabelecimento_id?: string
          forma_pagamento?: string
          id?: string
          observacoes?: string | null
          registrado_por?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "vendas_rapidas_caixa_id_fkey"
            columns: ["caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_rapidas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_rapidas_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      belongs_to_estabelecimento: {
        Args: { estab_id: string }
        Returns: boolean
      }
      criar_unidade_filha: {
        Args: { p_nome: string; p_parent_id: string }
        Returns: string
      }
      executar_producao_preparo: {
        Args: {
          p_preparo_id: string
          p_quantidade: number
          p_usuario_id?: string
        }
        Returns: Json
      }
      fechar_ciclo_mensal: {
        Args: {
          p_data_fim: string
          p_data_inicio: string
          p_estabelecimento_id: string
        }
        Returns: Json
      }
      get_alertas_validade: { Args: never; Returns: Json }
      get_grupo_estabelecimentos: {
        Args: { p_user_id?: string }
        Returns: string[]
      }
      get_next_numero_diario: {
        Args: { p_estabelecimento_id: string }
        Returns: number
      }
      get_permissoes_usuario: {
        Args: { p_usuario_id: string }
        Returns: {
          concedida: boolean
          modulo: string
          permissao: string
        }[]
      }
      get_plano_estabelecimento: {
        Args: { p_estabelecimento_id?: string }
        Returns: Json
      }
      get_projecao_por_estoque: { Args: never; Returns: Json }
      get_relatorio_atendentes:
        | {
            Args: { p_data_fim: string; p_data_inicio: string }
            Returns: {
              nome: string
              qtd_comandas: number
              ticket_medio: number
              total_vendido: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              nome: string
              qtd_comandas: number
              ticket_medio: number
              total_vendido: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              nome: string
              qtd_comandas: number
              ticket_medio: number
              total_vendido: number
            }[]
          }
      get_relatorio_caixa: {
        Args: { p_data_fim: string; p_data_inicio: string }
        Returns: {
          aberto_em: string
          diferenca_dinheiro: number
          fechado_em: string
          id: string
          nome_aberto_por: string
          nome_fechado_por: string
          total_credito: number
          total_debito: number
          total_dinheiro: number
          total_geral: number
          total_pix: number
          valor_contado_dinheiro: number
          valor_inicial: number
        }[]
      }
      get_relatorio_pagamentos:
        | {
            Args: { p_data_fim: string; p_data_inicio: string }
            Returns: {
              forma_pagamento: string
              percentual: number
              total: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              forma_pagamento: string
              percentual: number
              total: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              forma_pagamento: string
              percentual: number
              total: number
            }[]
          }
      get_relatorio_produtos:
        | {
            Args: { p_data_fim: string; p_data_inicio: string }
            Returns: {
              nome_produto: string
              quantidade_total: number
              total_faturado: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              nome_produto: string
              quantidade_total: number
              total_faturado: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              nome_produto: string
              quantidade_total: number
              total_faturado: number
            }[]
          }
      get_relatorio_resumo:
        | {
            Args: { p_data_fim: string; p_data_inicio: string }
            Returns: {
              qtd_comandas: number
              ticket_medio: number
              total_faturado: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              qtd_comandas: number
              ticket_medio: number
              total_faturado: number
            }[]
          }
        | {
            Args: {
              p_data_fim: string
              p_data_inicio: string
              p_usuario_id?: string
            }
            Returns: {
              qtd_comandas: number
              ticket_medio: number
              total_faturado: number
            }[]
          }
      get_user_estabelecimento_id: { Args: never; Returns: string }
      is_admin: { Args: never; Returns: boolean }
      is_atendente: { Args: never; Returns: boolean }
      is_balconista: { Args: never; Returns: boolean }
      recalcular_custo_preparo: { Args: { pid: string }; Returns: undefined }
      registrar_pagamento_comanda: {
        Args: {
          p_comanda_id: string
          p_estabelecimento_id: string
          p_itens?: Json
          p_metodo: string
          p_registrado_por: string
          p_valor: number
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
