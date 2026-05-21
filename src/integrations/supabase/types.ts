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
      alteracoes: {
        Row: {
          criado_em: string
          dados_anteriores: Json | null
          dados_novos: Json | null
          descricao: string
          desfeito: boolean
          desfeito_em: string | null
          desfeito_por: string | null
          entidade_id: string
          entidade_tipo: string
          estabelecimento_id: string
          id: string
          tipo_acao: string
          usuario_id: string
        }
        Insert: {
          criado_em?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          descricao: string
          desfeito?: boolean
          desfeito_em?: string | null
          desfeito_por?: string | null
          entidade_id: string
          entidade_tipo: string
          estabelecimento_id: string
          id?: string
          tipo_acao: string
          usuario_id: string
        }
        Update: {
          criado_em?: string
          dados_anteriores?: Json | null
          dados_novos?: Json | null
          descricao?: string
          desfeito?: boolean
          desfeito_em?: string | null
          desfeito_por?: string | null
          entidade_id?: string
          entidade_tipo?: string
          estabelecimento_id?: string
          id?: string
          tipo_acao?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alteracoes_desfeito_por_fkey"
            columns: ["desfeito_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alteracoes_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alteracoes_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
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
      cardapio_digital: {
        Row: {
          ativo: boolean
          atualizado_em: string
          banner_url: string | null
          categorias_sugestao: string[] | null
          cor_principal: string
          criado_em: string
          endereco: string | null
          estabelecimento_id: string | null
          formas_pagamento_entrega: string[] | null
          horario_funcionamento: Json | null
          id: string
          logo_url: string | null
          modo_cardapio: string
          nome_estabelecimento: string
          oferece_entrega: boolean
          pedido_minimo_entrega: number | null
          slug: string
          tema: string
          user_id: string | null
          whatsapp: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          banner_url?: string | null
          categorias_sugestao?: string[] | null
          cor_principal?: string
          criado_em?: string
          endereco?: string | null
          estabelecimento_id?: string | null
          formas_pagamento_entrega?: string[] | null
          horario_funcionamento?: Json | null
          id?: string
          logo_url?: string | null
          modo_cardapio?: string
          nome_estabelecimento: string
          oferece_entrega?: boolean
          pedido_minimo_entrega?: number | null
          slug: string
          tema?: string
          user_id?: string | null
          whatsapp: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          banner_url?: string | null
          categorias_sugestao?: string[] | null
          cor_principal?: string
          criado_em?: string
          endereco?: string | null
          estabelecimento_id?: string | null
          formas_pagamento_entrega?: string[] | null
          horario_funcionamento?: Json | null
          id?: string
          logo_url?: string | null
          modo_cardapio?: string
          nome_estabelecimento?: string
          oferece_entrega?: boolean
          pedido_minimo_entrega?: number | null
          slug?: string
          tema?: string
          user_id?: string | null
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_adicionais_grupos: {
        Row: {
          cardapio_id: string
          categoria_id: string | null
          categoria_ids: string[]
          criado_em: string
          exibicao: string
          id: string
          max_selecoes: number | null
          nome: string
          nome_exibido: string
          obrigatorio: boolean
          ordem: number
          produto_id: string | null
          produto_ids: string[]
          tipo_acao: string
          tipo_selecao: string
          vinculacao_tipo: string
        }
        Insert: {
          cardapio_id: string
          categoria_id?: string | null
          categoria_ids?: string[]
          criado_em?: string
          exibicao?: string
          id?: string
          max_selecoes?: number | null
          nome: string
          nome_exibido?: string
          obrigatorio?: boolean
          ordem?: number
          produto_id?: string | null
          produto_ids?: string[]
          tipo_acao?: string
          tipo_selecao?: string
          vinculacao_tipo?: string
        }
        Update: {
          cardapio_id?: string
          categoria_id?: string | null
          categoria_ids?: string[]
          criado_em?: string
          exibicao?: string
          id?: string
          max_selecoes?: number | null
          nome?: string
          nome_exibido?: string
          obrigatorio?: boolean
          ordem?: number
          produto_id?: string | null
          produto_ids?: string[]
          tipo_acao?: string
          tipo_selecao?: string
          vinculacao_tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_adicionais_grupos_cardapio_id_fkey"
            columns: ["cardapio_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardapio_digital_adicionais_grupos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_categorias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardapio_digital_adicionais_grupos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_adicionais_opcoes: {
        Row: {
          criado_em: string
          foto_url: string | null
          grupo_id: string
          id: string
          nome: string
          ordem: number
          preco: number
        }
        Insert: {
          criado_em?: string
          foto_url?: string | null
          grupo_id: string
          id?: string
          nome: string
          ordem?: number
          preco?: number
        }
        Update: {
          criado_em?: string
          foto_url?: string | null
          grupo_id?: string
          id?: string
          nome?: string
          ordem?: number
          preco?: number
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_adicionais_opcoes_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_adicionais_grupos"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_categorias: {
        Row: {
          ativo: boolean
          cardapio_id: string
          criado_em: string
          fixa: boolean
          id: string
          nome: string
          ordem: number
        }
        Insert: {
          ativo?: boolean
          cardapio_id: string
          criado_em?: string
          fixa?: boolean
          id?: string
          nome: string
          ordem?: number
        }
        Update: {
          ativo?: boolean
          cardapio_id?: string
          criado_em?: string
          fixa?: boolean
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_categorias_cardapio_id_fkey"
            columns: ["cardapio_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_itens_diarios: {
        Row: {
          arquivado: boolean
          cardapio_id: string
          categoria_id: string
          criado_em: string
          data_referencia: string
          descricao: string | null
          foto_url: string | null
          id: string
          nome: string
          preco: number
        }
        Insert: {
          arquivado?: boolean
          cardapio_id: string
          categoria_id: string
          criado_em?: string
          data_referencia?: string
          descricao?: string | null
          foto_url?: string | null
          id?: string
          nome: string
          preco?: number
        }
        Update: {
          arquivado?: boolean
          cardapio_id?: string
          categoria_id?: string
          criado_em?: string
          data_referencia?: string
          descricao?: string | null
          foto_url?: string | null
          id?: string
          nome?: string
          preco?: number
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_itens_diarios_cardapio_id_fkey"
            columns: ["cardapio_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardapio_digital_itens_diarios_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_produto_variacoes: {
        Row: {
          criado_em: string
          id: string
          nome: string
          ordem: number
          preco: number
          produto_id: string
        }
        Insert: {
          criado_em?: string
          id?: string
          nome: string
          ordem?: number
          preco?: number
          produto_id: string
        }
        Update: {
          criado_em?: string
          id?: string
          nome?: string
          ordem?: number
          preco?: number
          produto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_produto_variacoes_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_produtos"
            referencedColumns: ["id"]
          },
        ]
      }
      cardapio_digital_produtos: {
        Row: {
          ativo: boolean
          atualizado_em: string
          badge: string | null
          cardapio_id: string
          categoria_id: string
          criado_em: string
          descricao: string | null
          destaque: boolean
          dias_semana: number[]
          esgotado: boolean
          foto_url: string | null
          id: string
          nome: string
          ordem: number
          preco: number
          preco_original: number | null
          tem_variacoes: boolean
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          badge?: string | null
          cardapio_id: string
          categoria_id: string
          criado_em?: string
          descricao?: string | null
          destaque?: boolean
          dias_semana?: number[]
          esgotado?: boolean
          foto_url?: string | null
          id?: string
          nome: string
          ordem?: number
          preco?: number
          preco_original?: number | null
          tem_variacoes?: boolean
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          badge?: string | null
          cardapio_id?: string
          categoria_id?: string
          criado_em?: string
          descricao?: string | null
          destaque?: boolean
          dias_semana?: number[]
          esgotado?: boolean
          foto_url?: string | null
          id?: string
          nome?: string
          ordem?: number
          preco?: number
          preco_original?: number | null
          tem_variacoes?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "cardapio_digital_produtos_cardapio_id_fkey"
            columns: ["cardapio_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cardapio_digital_produtos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_categorias"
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
      categorias_custo_operacional: {
        Row: {
          criado_em: string
          estabelecimento_id: string
          id: string
          nome: string
        }
        Insert: {
          criado_em?: string
          estabelecimento_id: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "categorias_custo_operacional_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      chamadas: {
        Row: {
          conteudo: string
          criado_em: string
          destinatario_id: string | null
          emitido_por: string
          estabelecimento_id: string
          id: string
          visto_em: string | null
          visto_por: string | null
        }
        Insert: {
          conteudo: string
          criado_em?: string
          destinatario_id?: string | null
          emitido_por: string
          estabelecimento_id: string
          id?: string
          visto_em?: string | null
          visto_por?: string | null
        }
        Update: {
          conteudo?: string
          criado_em?: string
          destinatario_id?: string | null
          emitido_por?: string
          estabelecimento_id?: string
          id?: string
          visto_em?: string | null
          visto_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chamadas_destinatario_id_fkey"
            columns: ["destinatario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamadas_emitido_por_fkey"
            columns: ["emitido_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamadas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamadas_visto_por_fkey"
            columns: ["visto_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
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
          percentual_desconto: number
          preco_original: number | null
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
          percentual_desconto?: number
          preco_original?: number | null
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
          percentual_desconto?: number
          preco_original?: number | null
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
          desconto_manual: number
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
          parent_comanda_id: string | null
          status: string
          status_pagamento: string
          status_producao: string
          tempo_producao_segundos: number | null
          valor_pago: number
          valor_total: number
        }
        Insert: {
          adicionais?: Json | null
          caixa_id?: string | null
          closed_at?: string | null
          created_at?: string
          criada_por: string
          desconto_manual?: number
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
          parent_comanda_id?: string | null
          status?: string
          status_pagamento?: string
          status_producao?: string
          tempo_producao_segundos?: number | null
          valor_pago?: number
          valor_total?: number
        }
        Update: {
          adicionais?: Json | null
          caixa_id?: string | null
          closed_at?: string | null
          created_at?: string
          criada_por?: string
          desconto_manual?: number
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
          parent_comanda_id?: string | null
          status?: string
          status_pagamento?: string
          status_producao?: string
          tempo_producao_segundos?: number | null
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
          {
            foreignKeyName: "comandas_parent_comanda_id_fkey"
            columns: ["parent_comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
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
          categoria_custo_id: string | null
          criado_em: string
          custo_unitario: number
          estabelecimento_id: string
          id: string
          nome: string
          opcoes: Json | null
          ordem: number
          tem_custo: boolean
          tipo: string
        }
        Insert: {
          ativo?: boolean
          categoria_custo_id?: string | null
          criado_em?: string
          custo_unitario?: number
          estabelecimento_id: string
          id?: string
          nome: string
          opcoes?: Json | null
          ordem?: number
          tem_custo?: boolean
          tipo?: string
        }
        Update: {
          ativo?: boolean
          categoria_custo_id?: string | null
          criado_em?: string
          custo_unitario?: number
          estabelecimento_id?: string
          id?: string
          nome?: string
          opcoes?: Json | null
          ordem?: number
          tem_custo?: boolean
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "configuracoes_adicionais_comanda_categoria_custo_id_fkey"
            columns: ["categoria_custo_id"]
            isOneToOne: false
            referencedRelation: "categorias_custo_operacional"
            referencedColumns: ["id"]
          },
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
      consultor_insights: {
        Row: {
          conteudo: string
          criado_em: string
          data_referencia: string
          estabelecimento_id: string
          id: string
        }
        Insert: {
          conteudo: string
          criado_em?: string
          data_referencia?: string
          estabelecimento_id: string
          id?: string
        }
        Update: {
          conteudo?: string
          criado_em?: string
          data_referencia?: string
          estabelecimento_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultor_insights_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      consultor_mensagens: {
        Row: {
          conteudo: string
          criado_em: string
          estabelecimento_id: string
          id: string
          role: string
          usuario_id: string
        }
        Insert: {
          conteudo: string
          criado_em?: string
          estabelecimento_id: string
          id?: string
          role: string
          usuario_id: string
        }
        Update: {
          conteudo?: string
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          role?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consultor_mensagens_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consultor_mensagens_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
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
          onboarding_step: number
          parent_id: string | null
          sub_modo_balcao: string
          tema: string
          total_mesas: number
          usa_kds: boolean
        }
        Insert: {
          created_at?: string
          estilo_comanda?: string
          id?: string
          momento_identificacao?: string
          nome: string
          onboarding_concluido?: boolean
          onboarding_step?: number
          parent_id?: string | null
          sub_modo_balcao?: string
          tema?: string
          total_mesas?: number
          usa_kds?: boolean
        }
        Update: {
          created_at?: string
          estilo_comanda?: string
          id?: string
          momento_identificacao?: string
          nome?: string
          onboarding_concluido?: boolean
          onboarding_step?: number
          parent_id?: string | null
          sub_modo_balcao?: string
          tema?: string
          total_mesas?: number
          usa_kds?: boolean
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
      fiado_clientes: {
        Row: {
          criado_em: string
          estabelecimento_id: string
          id: string
          nome: string
        }
        Insert: {
          criado_em?: string
          estabelecimento_id: string
          id?: string
          nome: string
        }
        Update: {
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiado_clientes_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      fiado_comandas: {
        Row: {
          cliente_id: string
          comanda_id: string | null
          criado_em: string
          estabelecimento_id: string
          id: string
          quitado_em: string | null
          status: string
          valor_original: number
          valor_pago: number
        }
        Insert: {
          cliente_id: string
          comanda_id?: string | null
          criado_em?: string
          estabelecimento_id: string
          id?: string
          quitado_em?: string | null
          status?: string
          valor_original: number
          valor_pago?: number
        }
        Update: {
          cliente_id?: string
          comanda_id?: string | null
          criado_em?: string
          estabelecimento_id?: string
          id?: string
          quitado_em?: string | null
          status?: string
          valor_original?: number
          valor_pago?: number
        }
        Relationships: [
          {
            foreignKeyName: "fiado_comandas_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "fiado_clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiado_comandas_comanda_id_fkey"
            columns: ["comanda_id"]
            isOneToOne: false
            referencedRelation: "comandas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiado_comandas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      fiado_pagamentos: {
        Row: {
          caixa_id: string | null
          criado_em: string
          estabelecimento_id: string
          fiado_comanda_id: string
          forma_pagamento: string
          id: string
          valor: number
        }
        Insert: {
          caixa_id?: string | null
          criado_em?: string
          estabelecimento_id: string
          fiado_comanda_id: string
          forma_pagamento: string
          id?: string
          valor: number
        }
        Update: {
          caixa_id?: string | null
          criado_em?: string
          estabelecimento_id?: string
          fiado_comanda_id?: string
          forma_pagamento?: string
          id?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "fiado_pagamentos_caixa_id_fkey"
            columns: ["caixa_id"]
            isOneToOne: false
            referencedRelation: "caixas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiado_pagamentos_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fiado_pagamentos_fiado_comanda_id_fkey"
            columns: ["fiado_comanda_id"]
            isOneToOne: false
            referencedRelation: "fiado_comandas"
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
      fila_limpeza_storage: {
        Row: {
          bucket: string
          criado_em: string
          id: string
          path: string
        }
        Insert: {
          bucket: string
          criado_em?: string
          id?: string
          path: string
        }
        Update: {
          bucket?: string
          criado_em?: string
          id?: string
          path?: string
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
          cnpj_nota: string | null
          created_at: string
          data_referencia: string | null
          descricao: string
          estabelecimento_id: string
          id: string
          info_adicional: string | null
          observacao: string | null
          tem_nota: boolean
          valor: number
        }
        Insert: {
          cnpj_nota?: string | null
          created_at?: string
          data_referencia?: string | null
          descricao: string
          estabelecimento_id: string
          id?: string
          info_adicional?: string | null
          observacao?: string | null
          tem_nota?: boolean
          valor?: number
        }
        Update: {
          cnpj_nota?: string | null
          created_at?: string
          data_referencia?: string | null
          descricao?: string
          estabelecimento_id?: string
          id?: string
          info_adicional?: string | null
          observacao?: string | null
          tem_nota?: boolean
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
      historico_cardapio_diario: {
        Row: {
          cardapio_id: string
          categoria_id: string | null
          criado_em: string
          data_referencia: string
          descricao: string | null
          id: string
          nome: string
          preco: number
        }
        Insert: {
          cardapio_id: string
          categoria_id?: string | null
          criado_em?: string
          data_referencia: string
          descricao?: string | null
          id?: string
          nome: string
          preco?: number
        }
        Update: {
          cardapio_id?: string
          categoria_id?: string | null
          criado_em?: string
          data_referencia?: string
          descricao?: string | null
          id?: string
          nome?: string
          preco?: number
        }
        Relationships: [
          {
            foreignKeyName: "historico_cardapio_diario_cardapio_id_fkey"
            columns: ["cardapio_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "historico_cardapio_diario_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "cardapio_digital_categorias"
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
      notas: {
        Row: {
          atualizado_em: string
          conteudo: string
          cor: string
          criado_em: string
          estabelecimento_id: string
          fixada: boolean
          id: string
          titulo: string
          usuario_id: string
        }
        Insert: {
          atualizado_em?: string
          conteudo?: string
          cor?: string
          criado_em?: string
          estabelecimento_id: string
          fixada?: boolean
          id?: string
          titulo?: string
          usuario_id: string
        }
        Update: {
          atualizado_em?: string
          conteudo?: string
          cor?: string
          criado_em?: string
          estabelecimento_id?: string
          fixada?: boolean
          id?: string
          titulo?: string
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_compras: {
        Row: {
          cnpj_fornecedor: string | null
          criado_em: string
          data_compra: string
          descricao_itens: string | null
          estabelecimento_id: string
          fornecedor: string | null
          foto_url: string | null
          id: string
          numero_nota: string | null
          usuario_id: string
          valor_total: number
        }
        Insert: {
          cnpj_fornecedor?: string | null
          criado_em?: string
          data_compra?: string
          descricao_itens?: string | null
          estabelecimento_id: string
          fornecedor?: string | null
          foto_url?: string | null
          id?: string
          numero_nota?: string | null
          usuario_id: string
          valor_total?: number
        }
        Update: {
          cnpj_fornecedor?: string | null
          criado_em?: string
          data_compra?: string
          descricao_itens?: string | null
          estabelecimento_id?: string
          fornecedor?: string | null
          foto_url?: string | null
          id?: string
          numero_nota?: string | null
          usuario_id?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "notas_compras_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_compras_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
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
          limites: Json | null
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
          limites?: Json | null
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
          limites?: Json | null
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
      promocao_produtos: {
        Row: {
          id: string
          produto_id: string
          promocao_id: string
        }
        Insert: {
          id?: string
          produto_id: string
          promocao_id: string
        }
        Update: {
          id?: string
          produto_id?: string
          promocao_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "promocao_produtos_produto_id_fkey"
            columns: ["produto_id"]
            isOneToOne: false
            referencedRelation: "produtos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promocao_produtos_promocao_id_fkey"
            columns: ["promocao_id"]
            isOneToOne: false
            referencedRelation: "promocoes"
            referencedColumns: ["id"]
          },
        ]
      }
      promocoes: {
        Row: {
          abrangencia: string
          criado_em: string
          criado_por: string
          estabelecimento_id: string
          fim_em: string
          id: string
          inicio_em: string
          percentual_desconto: number
          status: string
        }
        Insert: {
          abrangencia?: string
          criado_em?: string
          criado_por: string
          estabelecimento_id: string
          fim_em: string
          id?: string
          inicio_em?: string
          percentual_desconto: number
          status?: string
        }
        Update: {
          abrangencia?: string
          criado_em?: string
          criado_por?: string
          estabelecimento_id?: string
          fim_em?: string
          id?: string
          inicio_em?: string
          percentual_desconto?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "promocoes_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "promocoes_estabelecimento_id_fkey"
            columns: ["estabelecimento_id"]
            isOneToOne: false
            referencedRelation: "estabelecimentos"
            referencedColumns: ["id"]
          },
        ]
      }
      tour_completados: {
        Row: {
          completado_em: string
          id: string
          tela: string
          usuario_id: string
        }
        Insert: {
          completado_em?: string
          id?: string
          tela: string
          usuario_id: string
        }
        Update: {
          completado_em?: string
          id?: string
          tela?: string
          usuario_id?: string
        }
        Relationships: []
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
      alterar_forma_pagamento_comanda: {
        Args: {
          p_comanda_id: string
          p_estabelecimento_id: string
          p_nova_forma: string
        }
        Returns: Json
      }
      arquivar_itens_diarios: { Args: never; Returns: undefined }
      auto_fechar_ciclos_vencidos: { Args: never; Returns: Json }
      belongs_to_estabelecimento: {
        Args: { estab_id: string }
        Returns: boolean
      }
      criar_unidade_filha: {
        Args: { p_nome: string; p_parent_id: string }
        Returns: string
      }
      desfazer_fechamento_comanda: {
        Args: {
          p_comanda_id: string
          p_estabelecimento_id: string
          p_usuario_id: string
        }
        Returns: Json
      }
      excluir_comanda: {
        Args: {
          p_comanda_id: string
          p_estabelecimento_id: string
          p_usuario_id: string
        }
        Returns: Json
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
      fechar_comanda: {
        Args: {
          p_caixa_id?: string
          p_comanda_id: string
          p_desconto_manual?: number
          p_estabelecimento_id: string
          p_forma_pagamento: string
          p_registrado_por: string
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
      get_projecao_mix_estoque: { Args: never; Returns: Json }
      get_projecao_por_estoque: { Args: never; Returns: Json }
      get_relatorio_atendentes: {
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
      get_relatorio_pagamentos: {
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
      get_relatorio_produtos: {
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
      get_relatorio_resumo: {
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
      owns_cardapio_digital: {
        Args: { p_cardapio_id: string }
        Returns: boolean
      }
      pagar_fiado: {
        Args: {
          p_caixa_id?: string
          p_estabelecimento_id: string
          p_fiado_comanda_id: string
          p_forma_pagamento: string
          p_valor: number
        }
        Returns: Json
      }
      recalcular_custo_preparo: { Args: { pid: string }; Returns: undefined }
      registrar_pagamento_comanda: {
        Args: {
          p_caixa_id?: string
          p_comanda_id: string
          p_estabelecimento_id: string
          p_itens?: Json
          p_metodo: string
          p_registrado_por: string
          p_valor: number
        }
        Returns: Json
      }
      restaurar_comanda: {
        Args: { p_alteracao_id: string; p_usuario_id: string }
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
