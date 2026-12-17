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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      aprovacoes: {
        Row: {
          admin_id: string
          aprovado_em: string
          materia_id: number
          versao: number
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          aprovado_em?: string
          materia_id: number
          versao: number
        }
        Update: {
          admin_id?: string
          aprovado_em?: string
          materia_id?: number
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "aprovacoes_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aprovacoes_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
        ]
      }
      arquivos_fonte: {
        Row: {
          arquivado_em: string
          backup_ok: boolean
          captura_path: string | null
          captura_sha256: string | null
          fonte_id: number
          wayback_url: string | null
        }
        ComputedFields: never
        Insert: {
          arquivado_em?: string
          backup_ok?: boolean
          captura_path?: string | null
          captura_sha256?: string | null
          fonte_id: number
          wayback_url?: string | null
        }
        Update: {
          arquivado_em?: string
          backup_ok?: boolean
          captura_path?: string | null
          captura_sha256?: string | null
          fonte_id?: number
          wayback_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "arquivos_fonte_fonte_id_fkey"
            columns: ["fonte_id"]
            isOneToOne: true
            referencedRelation: "fontes"
            referencedColumns: ["id"]
          },
        ]
      }
      assinaturas_revisor: {
        Row: {
          assinado_em: string
          comentario: string | null
          decisao: Database["public"]["Enums"]["decisao_revisor"]
          materia_id: number
          revisor_id: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          assinado_em?: string
          comentario?: string | null
          decisao: Database["public"]["Enums"]["decisao_revisor"]
          materia_id: number
          revisor_id: string
          versao: number
        }
        Update: {
          assinado_em?: string
          comentario?: string | null
          decisao?: Database["public"]["Enums"]["decisao_revisor"]
          materia_id?: number
          revisor_id?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_revisor_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_revisor_revisor_id_fkey"
            columns: ["revisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_credenciais: {
        Row: {
          criado_em: string
          id: boolean
          responsavel: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: boolean
          responsavel: string
          token_hash: string
        }
        Update: {
          criado_em?: string
          id?: boolean
          responsavel?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "bot_credenciais_responsavel_fkey"
            columns: ["responsavel"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bot_pedidos: {
        Row: {
          criado_em: string
          id: number
          impressao: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          id?: never
          impressao?: never
          token_hash: string
        }
        Update: {
          criado_em?: string
          id?: never
          impressao?: never
          token_hash?: string
        }
        Relationships: []
      }
      configuracao: {
        Row: {
          advogado_consultor: string | null
          atualizado_em: string
          atualizado_por: string | null
          bot_assinatura: string
          bot_limite_diario: number
          bot_publica: boolean
          id: boolean
          intervalo_publicacao_horas: number
          janela_fim: number
          janela_inicio: number
          meta_estoque: number
          meta_semana: number
        }
        ComputedFields: never
        Insert: {
          advogado_consultor?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          bot_assinatura?: string
          bot_limite_diario?: number
          bot_publica?: boolean
          id?: boolean
          intervalo_publicacao_horas?: number
          janela_fim?: number
          janela_inicio?: number
          meta_estoque?: number
          meta_semana?: number
        }
        Update: {
          advogado_consultor?: string | null
          atualizado_em?: string
          atualizado_por?: string | null
          bot_assinatura?: string
          bot_limite_diario?: number
          bot_publica?: boolean
          id?: boolean
          intervalo_publicacao_horas?: number
          janela_fim?: number
          janela_inicio?: number
          meta_estoque?: number
          meta_semana?: number
        }
        Relationships: [
          {
            foreignKeyName: "configuracao_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      convites: {
        Row: {
          aceito_em: string | null
          convidado_em: string
          convidado_por: string | null
          email: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
          perfil_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          convidado_em?: string
          convidado_por?: string | null
          email: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
          perfil_id?: string | null
        }
        Update: {
          aceito_em?: string | null
          convidado_em?: string
          convidado_por?: string | null
          email?: string
          nome?: string
          papel?: Database["public"]["Enums"]["papel"]
          perfil_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "convites_convidado_por_fkey"
            columns: ["convidado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      correcoes: {
        Row: {
          antes: string
          depois: string
          id: number
          materia_id: number
          nota_publica: string | null
          por: string
          publica: boolean
          publicada_em: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          antes: string
          depois: string
          id?: never
          materia_id: number
          nota_publica?: string | null
          por: string
          publica?: boolean
          publicada_em?: string
          tipo: string
        }
        Update: {
          antes?: string
          depois?: string
          id?: never
          materia_id?: number
          nota_publica?: string | null
          por?: string
          publica?: boolean
          publicada_em?: string
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "correcoes_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "correcoes_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      dispensas_revisor: {
        Row: {
          em: string
          justificativa: string
          materia_id: number
          por: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          em?: string
          justificativa: string
          materia_id: number
          por: string
          versao: number
        }
        Update: {
          em?: string
          justificativa?: string
          materia_id?: number
          por?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "dispensas_revisor_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispensas_revisor_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fontes: {
        Row: {
          coletado_em: string
          confirmada_por_independente: boolean
          id: number
          nome: string
          pauta_id: number
          tipo: Database["public"]["Enums"]["tipo_fonte"]
          trecho: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          coletado_em?: string
          confirmada_por_independente?: boolean
          id?: never
          nome: string
          pauta_id: number
          tipo: Database["public"]["Enums"]["tipo_fonte"]
          trecho?: string | null
          url: string
        }
        Update: {
          coletado_em?: string
          confirmada_por_independente?: boolean
          id?: never
          nome?: string
          pauta_id?: number
          tipo?: Database["public"]["Enums"]["tipo_fonte"]
          trecho?: string | null
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "fontes_pauta_id_fkey"
            columns: ["pauta_id"]
            isOneToOne: false
            referencedRelation: "pautas"
            referencedColumns: ["id"]
          },
        ]
      }
      formatos: {
        Row: {
          nome: string
          numero: number
          slug: string
          tarja: string | null
        }
        ComputedFields: never
        Insert: {
          nome: string
          numero: number
          slug: string
          tarja?: string | null
        }
        Update: {
          nome?: string
          numero?: number
          slug?: string
          tarja?: string | null
        }
        Relationships: []
      }
      linha_do_tempo: {
        Row: {
          criado_em: string
          criado_por: string | null
          data: string
          fato: string
          fonte_nome: string | null
          fonte_url: string | null
          id: number
          materia_id: number
          precisao: Database["public"]["Enums"]["precisao_data"]
        }
        ComputedFields: never
        Insert: {
          criado_em?: string
          criado_por?: string | null
          data: string
          fato: string
          fonte_nome?: string | null
          fonte_url?: string | null
          id?: never
          materia_id: number
          precisao?: Database["public"]["Enums"]["precisao_data"]
        }
        Update: {
          criado_em?: string
          criado_por?: string | null
          data?: string
          fato?: string
          fonte_nome?: string | null
          fonte_url?: string | null
          id?: never
          materia_id?: number
          precisao?: Database["public"]["Enums"]["precisao_data"]
        }
        Relationships: [
          {
            foreignKeyName: "linha_do_tempo_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
        ]
      }
      log_editorial: {
        Row: {
          acao: string
          em: string
          entidade: string
          hash: string
          hash_anterior: string
          motivo: string | null
          numero: number
          por: string | null
          ref: string
        }
        ComputedFields: never
        Insert: {
          acao: string
          em?: string
          entidade: string
          hash: string
          hash_anterior: string
          motivo?: string | null
          numero?: never
          por?: string | null
          ref: string
        }
        Update: {
          acao?: string
          em?: string
          entidade?: string
          hash?: string
          hash_anterior?: string
          motivo?: string | null
          numero?: never
          por?: string | null
          ref?: string
        }
        Relationships: [
          {
            foreignKeyName: "log_editorial_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      materia_versoes: {
        Row: {
          autor_id: string | null
          conteudo: NonNullable<Json>
          criado_em: string
          materia_id: number
          numero: number
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          conteudo: NonNullable<Json>
          criado_em?: string
          materia_id: number
          numero: number
        }
        Update: {
          autor_id?: string | null
          conteudo?: NonNullable<Json>
          criado_em?: string
          materia_id?: number
          numero?: number
        }
        Relationships: [
          {
            foreignKeyName: "materia_versoes_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materia_versoes_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
        ]
      }
      materias: {
        Row: {
          agendada_para: string | null
          alvo_descricao: string | null
          alvo_identificavel: boolean
          anuncios_ativos: boolean
          assinatura: string | null
          atualizado_em: string
          autor_id: string
          categoria: Database["public"]["Enums"]["categoria"]
          corpo: string | null
          corpo_html: string | null
          criado_em: string
          especial: boolean
          formato: number
          id: number
          imagem_ia: boolean
          manchete: string
          motivo_sem_ads: string | null
          mov_arremate: string | null
          mov_contradicao: string | null
          mov_escalada: string | null
          mov_extrapolacao: string | null
          mov_realidade: string | null
          pauta_id: number | null
          pessoa_identificavel: boolean
          ponto_de_partida: string | null
          por_ia: boolean
          publicada_em: string | null
          slug: string
          status: Database["public"]["Enums"]["status_materia"]
          subtitulo: string | null
          tecnica: string | null
          tecnica_complementar: string | null
          territorio: string
          versao: number
        }
        ComputedFields: never
        Insert: {
          agendada_para?: string | null
          alvo_descricao?: string | null
          alvo_identificavel?: boolean
          anuncios_ativos?: boolean
          assinatura?: string | null
          atualizado_em?: string
          autor_id: string
          categoria: Database["public"]["Enums"]["categoria"]
          corpo?: string | null
          corpo_html?: string | null
          criado_em?: string
          especial?: boolean
          formato: number
          id?: never
          imagem_ia?: boolean
          manchete: string
          motivo_sem_ads?: string | null
          mov_arremate?: string | null
          mov_contradicao?: string | null
          mov_escalada?: string | null
          mov_extrapolacao?: string | null
          mov_realidade?: string | null
          pauta_id?: number | null
          pessoa_identificavel?: boolean
          ponto_de_partida?: string | null
          por_ia?: boolean
          publicada_em?: string | null
          slug: string
          status?: Database["public"]["Enums"]["status_materia"]
          subtitulo?: string | null
          tecnica?: string | null
          tecnica_complementar?: string | null
          territorio: string
          versao?: number
        }
        Update: {
          agendada_para?: string | null
          alvo_descricao?: string | null
          alvo_identificavel?: boolean
          anuncios_ativos?: boolean
          assinatura?: string | null
          atualizado_em?: string
          autor_id?: string
          categoria?: Database["public"]["Enums"]["categoria"]
          corpo?: string | null
          corpo_html?: string | null
          criado_em?: string
          especial?: boolean
          formato?: number
          id?: never
          imagem_ia?: boolean
          manchete?: string
          motivo_sem_ads?: string | null
          mov_arremate?: string | null
          mov_contradicao?: string | null
          mov_escalada?: string | null
          mov_extrapolacao?: string | null
          mov_realidade?: string | null
          pauta_id?: number | null
          pessoa_identificavel?: boolean
          ponto_de_partida?: string | null
          por_ia?: boolean
          publicada_em?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["status_materia"]
          subtitulo?: string | null
          tecnica?: string | null
          tecnica_complementar?: string | null
          territorio?: string
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "materias_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materias_formato_fkey"
            columns: ["formato"]
            isOneToOne: false
            referencedRelation: "formatos"
            referencedColumns: ["numero"]
          },
          {
            foreignKeyName: "materias_pauta_id_fkey"
            columns: ["pauta_id"]
            isOneToOne: false
            referencedRelation: "pautas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "materias_tecnica_complementar_fkey"
            columns: ["tecnica_complementar"]
            isOneToOne: false
            referencedRelation: "tecnicas"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "materias_tecnica_fkey"
            columns: ["tecnica"]
            isOneToOne: false
            referencedRelation: "tecnicas"
            referencedColumns: ["slug"]
          },
          {
            foreignKeyName: "materias_territorio_fkey"
            columns: ["territorio"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["slug"]
          },
        ]
      }
      matriz_risco: {
        Row: {
          aparencia_fisica: boolean
          em: string
          instituicao_real: string | null
          materia_id: number
          menores_ou_familiares: boolean
          pessoa_privada: boolean
          por: string
          versao: number
          vitimas_identificaveis: boolean
        }
        ComputedFields: never
        Insert: {
          aparencia_fisica: boolean
          em?: string
          instituicao_real?: string | null
          materia_id: number
          menores_ou_familiares: boolean
          pessoa_privada: boolean
          por: string
          versao: number
          vitimas_identificaveis: boolean
        }
        Update: {
          aparencia_fisica?: boolean
          em?: string
          instituicao_real?: string | null
          materia_id?: number
          menores_ou_familiares?: boolean
          pessoa_privada?: boolean
          por?: string
          versao?: number
          vitimas_identificaveis?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "matriz_risco_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matriz_risco_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes_juridicas: {
        Row: {
          anexo_path: string | null
          decidida_em: string | null
          decisao: string | null
          id: number
          materia_id: number | null
          nivel: number
          origem: string
          parecer: string | null
          prazo_em: string
          recebida_em: string
          registrada_por: string
        }
        ComputedFields: never
        Insert: {
          anexo_path?: string | null
          decidida_em?: string | null
          decisao?: string | null
          id?: never
          materia_id?: number | null
          nivel: number
          origem: string
          parecer?: string | null
          prazo_em: string
          recebida_em?: string
          registrada_por: string
        }
        Update: {
          anexo_path?: string | null
          decidida_em?: string | null
          decisao?: string | null
          id?: never
          materia_id?: number | null
          nivel?: number
          origem?: string
          parecer?: string | null
          prazo_em?: string
          recebida_em?: string
          registrada_por?: string
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_juridicas_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_juridicas_registrada_por_fkey"
            columns: ["registrada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      ocorrencias: {
        Row: {
          aberta: boolean
          aberta_em: string
          aberta_por: string
          acao: string | null
          descricao: string
          encerrada_em: string | null
          id: number
          materia_id: number
          monitorar_ate: string | null
          nivel: number
        }
        ComputedFields: never
        Insert: {
          aberta?: boolean
          aberta_em?: string
          aberta_por: string
          acao?: string | null
          descricao: string
          encerrada_em?: string | null
          id?: never
          materia_id: number
          monitorar_ate?: string | null
          nivel: number
        }
        Update: {
          aberta?: boolean
          aberta_em?: string
          aberta_por?: string
          acao?: string | null
          descricao?: string
          encerrada_em?: string | null
          id?: never
          materia_id?: number
          monitorar_ate?: string | null
          nivel?: number
        }
        Relationships: [
          {
            foreignKeyName: "ocorrencias_aberta_por_fkey"
            columns: ["aberta_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ocorrencias_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
        ]
      }
      pautas: {
        Row: {
          atualizado_em: string
          classificacao: Database["public"]["Enums"]["classificacao_temporal"]
          criado_em: string
          id: number
          motivo_encerramento: string | null
          prazo: string | null
          responsavel: string | null
          status: Database["public"]["Enums"]["status_pauta"]
          territorio: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          classificacao: Database["public"]["Enums"]["classificacao_temporal"]
          criado_em?: string
          id?: never
          motivo_encerramento?: string | null
          prazo?: string | null
          responsavel?: string | null
          status?: Database["public"]["Enums"]["status_pauta"]
          territorio: string
          titulo: string
        }
        Update: {
          atualizado_em?: string
          classificacao?: Database["public"]["Enums"]["classificacao_temporal"]
          criado_em?: string
          id?: never
          motivo_encerramento?: string | null
          prazo?: string | null
          responsavel?: string | null
          status?: Database["public"]["Enums"]["status_pauta"]
          territorio?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "pautas_responsavel_fkey"
            columns: ["responsavel"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pautas_territorio_fkey"
            columns: ["territorio"]
            isOneToOne: false
            referencedRelation: "territorios"
            referencedColumns: ["slug"]
          },
        ]
      }
      profiles: {
        Row: {
          ativo: boolean
          criado_em: string
          id: string
          nome: string
          papel: Database["public"]["Enums"]["papel"]
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          criado_em?: string
          id: string
          nome: string
          papel?: Database["public"]["Enums"]["papel"]
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome?: string
          papel?: Database["public"]["Enums"]["papel"]
        }
        Relationships: []
      }
      registro_alvos: {
        Row: {
          campo_politico: Database["public"]["Enums"]["campo_politico"]
          decisao_nome: Database["public"]["Enums"]["decisao_nome"]
          materia_id: number
          mes: string
          registrado_em: string
          registrado_por: string
          tipo_alvo: Database["public"]["Enums"]["tipo_alvo"]
        }
        ComputedFields: never
        Insert: {
          campo_politico: Database["public"]["Enums"]["campo_politico"]
          decisao_nome: Database["public"]["Enums"]["decisao_nome"]
          materia_id: number
          mes: string
          registrado_em?: string
          registrado_por: string
          tipo_alvo: Database["public"]["Enums"]["tipo_alvo"]
        }
        Update: {
          campo_politico?: Database["public"]["Enums"]["campo_politico"]
          decisao_nome?: Database["public"]["Enums"]["decisao_nome"]
          materia_id?: number
          mes?: string
          registrado_em?: string
          registrado_por?: string
          tipo_alvo?: Database["public"]["Enums"]["tipo_alvo"]
        }
        Relationships: [
          {
            foreignKeyName: "registro_alvos_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: true
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "registro_alvos_registrado_por_fkey"
            columns: ["registrado_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      revisores_atribuidos: {
        Row: {
          atribuido_em: string
          atribuido_por: string
          materia_id: number
          revisor_id: string
        }
        ComputedFields: never
        Insert: {
          atribuido_em?: string
          atribuido_por: string
          materia_id: number
          revisor_id: string
        }
        Update: {
          atribuido_em?: string
          atribuido_por?: string
          materia_id?: number
          revisor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "revisores_atribuidos_atribuido_por_fkey"
            columns: ["atribuido_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisores_atribuidos_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisores_atribuidos_revisor_id_fkey"
            columns: ["revisor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sugestoes_ia: {
        Row: {
          criada_em: string
          criada_por: string
          decidida_em: string | null
          decidida_por: string | null
          fonte_url: string | null
          id: number
          materia_id: number | null
          modelo: string | null
          motivo: string | null
          pauta_id: number | null
          status: string
          texto: string
          tipo: Database["public"]["Enums"]["tipo_sugestao"]
          titulo: string
        }
        ComputedFields: never
        Insert: {
          criada_em?: string
          criada_por?: string
          decidida_em?: string | null
          decidida_por?: string | null
          fonte_url?: string | null
          id?: never
          materia_id?: number | null
          modelo?: string | null
          motivo?: string | null
          pauta_id?: number | null
          status?: string
          texto: string
          tipo: Database["public"]["Enums"]["tipo_sugestao"]
          titulo: string
        }
        Update: {
          criada_em?: string
          criada_por?: string
          decidida_em?: string | null
          decidida_por?: string | null
          fonte_url?: string | null
          id?: never
          materia_id?: number | null
          modelo?: string | null
          motivo?: string | null
          pauta_id?: number | null
          status?: string
          texto?: string
          tipo?: Database["public"]["Enums"]["tipo_sugestao"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sugestoes_ia_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_ia_decidida_por_fkey"
            columns: ["decidida_por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_ia_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_ia_pauta_id_fkey"
            columns: ["pauta_id"]
            isOneToOne: false
            referencedRelation: "pautas"
            referencedColumns: ["id"]
          },
        ]
      }
      tecnicas: {
        Row: {
          nome: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          nome: string
          slug: string
        }
        Update: {
          nome?: string
          slug?: string
        }
        Relationships: []
      }
      territorios: {
        Row: {
          descricao: string
          nome: string
          ordem: number
          slug: string
        }
        ComputedFields: never
        Insert: {
          descricao: string
          nome: string
          ordem: number
          slug: string
        }
        Update: {
          descricao?: string
          nome?: string
          ordem?: number
          slug?: string
        }
        Relationships: []
      }
      verificacoes: {
        Row: {
          em: string
          itens: NonNullable<Json>
          materia_id: number
          ok: boolean
          por: string
          tipo: Database["public"]["Enums"]["tipo_verificacao"]
          versao: number
        }
        ComputedFields: never
        Insert: {
          em?: string
          itens?: NonNullable<Json>
          materia_id: number
          ok: boolean
          por: string
          tipo: Database["public"]["Enums"]["tipo_verificacao"]
          versao: number
        }
        Update: {
          em?: string
          itens?: NonNullable<Json>
          materia_id?: number
          ok?: boolean
          por?: string
          tipo?: Database["public"]["Enums"]["tipo_verificacao"]
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "verificacoes_materia_id_fkey"
            columns: ["materia_id"]
            isOneToOne: false
            referencedRelation: "materias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "verificacoes_por_fkey"
            columns: ["por"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      abrir_ocorrencia: {
        Args: { p_descricao: string; p_materia_id: number; p_nivel: number }
        Returns: number
      }
      abrir_transicao: { Args: Record<PropertyKey, never>; Returns: undefined }
      agendar_publicacao: {
        Args: { p_materia_id: number; p_quando: string }
        Returns: undefined
      }
      aprovar_materia: { Args: { p_materia_id: number }; Returns: undefined }
      aprovar_pareamento_bot: {
        Args: { p_id: number; p_impressao: string }
        Returns: undefined
      }
      assinar_revisao: {
        Args: {
          p_comentario?: string
          p_decisao: Database["public"]["Enums"]["decisao_revisor"]
          p_materia_id: number
        }
        Returns: undefined
      }
      atribuir_revisor: {
        Args: { p_materia_id: number; p_revisor_id: string }
        Returns: undefined
      }
      avaliar_materia: {
        Args: { p_materia_id: number; p_nota: string }
        Returns: undefined
      }
      bot_pedido_pendente: { Args: Record<PropertyKey, never>; Returns: Json }
      bot_publicar: { Args: { p_dados: Json; p_token: string }; Returns: Json }
      bot_solicitar_pareamento: { Args: { p_hash: string }; Returns: string }
      bot_token_ativo: { Args: Record<PropertyKey, never>; Returns: Json }
      cancelar_convite: { Args: { p_email: string }; Returns: undefined }
      colocar_na_fila: { Args: { p_materia_id: number }; Returns: string }
      convidar: {
        Args: {
          p_email: string
          p_nome: string
          p_papel: Database["public"]["Enums"]["papel"]
        }
        Returns: undefined
      }
      decidir_notificacao: {
        Args: { p_decisao: string; p_notificacao_id: number; p_parecer: string }
        Returns: undefined
      }
      decidir_sugestao: {
        Args: { p_aceitar: boolean; p_id: number; p_motivo?: string }
        Returns: undefined
      }
      descartar_materia: {
        Args: { p_materia_id: number; p_motivo: string }
        Returns: undefined
      }
      devolver_materia: {
        Args: { p_materia_id: number; p_motivo: string }
        Returns: undefined
      }
      dispensa_publica: {
        Args: { p_materia_id: number }
        Returns: {
          em: string
          justificativa: string
        }[]
      }
      dispensar_revisor: {
        Args: { p_justificativa: string; p_materia_id: number }
        Returns: undefined
      }
      eh_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      eh_assistente: { Args: Record<PropertyKey, never>; Returns: boolean }
      eh_redacao: { Args: Record<PropertyKey, never>; Returns: boolean }
      eh_revisor: { Args: Record<PropertyKey, never>; Returns: boolean }
      elevar_ocorrencia: {
        Args: { p_motivo: string; p_nivel: number; p_ocorrencia_id: number }
        Returns: undefined
      }
      encerrar_ocorrencia: {
        Args: { p_acao: string; p_ocorrencia_id: number }
        Returns: undefined
      }
      encerrar_pauta: {
        Args: {
          p_motivo: string
          p_pauta_id: number
          p_status: Database["public"]["Enums"]["status_pauta"]
        }
        Returns: undefined
      }
      enviar_para_revisao: {
        Args: { p_materia_id: number }
        Returns: undefined
      }
      exige_revisor: { Args: { p_materia_id: number }; Returns: boolean }
      exigir: {
        Args: { p_condicao: boolean; p_mensagem: string }
        Returns: undefined
      }
      fechar_transicao: { Args: Record<PropertyKey, never>; Returns: undefined }
      fonte_arquivada: { Args: { p_fonte_id: number }; Returns: boolean }
      fontes_publicas: {
        Args: { p_materia_id: number }
        Returns: {
          coletado_em: string
          nome: string
          url: string
          wayback_url: string
        }[]
      }
      gerar_token_bot: { Args: Record<PropertyKey, never>; Returns: string }
      hash_log: {
        Args: {
          p_acao: string
          p_anterior: string
          p_em: string
          p_entidade: string
          p_motivo: string
          p_por: string
          p_ref: string
        }
        Returns: string
      }
      hook_antes_de_criar_usuario: { Args: { event: Json }; Returns: Json }
      marcar_etapa: {
        Args: {
          p_materia_id: number
          p_status: Database["public"]["Enums"]["status_materia"]
        }
        Returns: undefined
      }
      painel_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      papel_atual: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["papel"]
      }
      pendencias_aprovacao: {
        Args: { p_materia_id: number }
        Returns: string[]
      }
      proximo_horario_da_fila: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      publicar_agendadas: { Args: Record<PropertyKey, never>; Returns: number }
      publicar_materia: { Args: { p_materia_id: number }; Returns: undefined }
      recusar_pareamento_bot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      registrar_log: {
        Args: {
          p_acao: string
          p_entidade: string
          p_motivo?: string
          p_ref: string
        }
        Returns: number
      }
      registrar_notificacao: {
        Args: {
          p_materia_id: number
          p_nivel: number
          p_origem: string
          p_recebida_em?: string
        }
        Returns: number
      }
      retirada_publica: { Args: { p_slug: string }; Returns: string }
      retirar_materia: {
        Args: { p_materia_id: number; p_motivo: string }
        Returns: undefined
      }
      revogar_token_bot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      somar_dias_uteis: {
        Args: { p_dias: number; p_inicio: string }
        Returns: string
      }
      suspender_por_ocorrencia: {
        Args: { p_materia_id: number; p_ocorrencia_id: number }
        Returns: undefined
      }
      transicao_aberta: { Args: Record<PropertyKey, never>; Returns: boolean }
      verificar_log: { Args: Record<PropertyKey, never>; Returns: number }
      verificar_pauta: { Args: { p_pauta_id: number }; Returns: undefined }
    }
    Enums: {
      campo_politico: "governo" | "oposicao" | "neutro" | "nao_aplicavel"
      categoria: "A" | "B" | "C"
      classificacao_temporal: "quente" | "recorrente" | "atemporal" | "sazonal"
      decisao_nome: "nomear" | "ficcionalizar" | "ficticio_obrigatorio"
      decisao_revisor: "aprovar" | "devolver"
      papel: "editor" | "admin" | "revisor_externo" | "assistente_ia"
      precisao_data: "dia" | "mes" | "ano"
      status_materia:
        | "com_angulo"
        | "formatada"
        | "rascunho"
        | "em_revisao"
        | "aprovada"
        | "publicada"
        | "avaliada"
        | "descartada"
        | "arquivada"
        | "retirada"
      status_pauta:
        | "garimpo"
        | "verificada"
        | "em_producao"
        | "descartada"
        | "arquivada"
      tipo_alvo:
        | "autoridade"
        | "instituicao"
        | "empresa"
        | "figura_publica"
        | "comportamento_coletivo"
      tipo_fonte: "primaria" | "secundaria" | "rede_social"
      tipo_sugestao:
        | "pauta"
        | "angulo"
        | "manchete"
        | "rascunho"
        | "coerencia"
        | "resposta_leitor"
      tipo_verificacao:
        | "factual"
        | "humoristica"
        | "responsabilidade"
        | "editorial"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      campo_politico: ["governo", "oposicao", "neutro", "nao_aplicavel"],
      categoria: ["A", "B", "C"],
      classificacao_temporal: ["quente", "recorrente", "atemporal", "sazonal"],
      decisao_nome: ["nomear", "ficcionalizar", "ficticio_obrigatorio"],
      decisao_revisor: ["aprovar", "devolver"],
      papel: ["editor", "admin", "revisor_externo", "assistente_ia"],
      precisao_data: ["dia", "mes", "ano"],
      status_materia: [
        "com_angulo",
        "formatada",
        "rascunho",
        "em_revisao",
        "aprovada",
        "publicada",
        "avaliada",
        "descartada",
        "arquivada",
        "retirada",
      ],
      status_pauta: [
        "garimpo",
        "verificada",
        "em_producao",
        "descartada",
        "arquivada",
      ],
      tipo_alvo: [
        "autoridade",
        "instituicao",
        "empresa",
        "figura_publica",
        "comportamento_coletivo",
      ],
      tipo_fonte: ["primaria", "secundaria", "rede_social"],
      tipo_sugestao: [
        "pauta",
        "angulo",
        "manchete",
        "rascunho",
        "coerencia",
        "resposta_leitor",
      ],
      tipo_verificacao: [
        "factual",
        "humoristica",
        "responsabilidade",
        "editorial",
      ],
    },
  },
} as const

