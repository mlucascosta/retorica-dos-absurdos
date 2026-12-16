import type { Database } from '~/types/banco'

/**
 * Regras de apresentação do fluxo editorial (folha operacional, 8 passos).
 * As regras que bloqueiam publicação vivem no banco; aqui só há rótulos e o
 * mapeamento de status para passo, usados pelo painel.
 */

type Enums = Database['public']['Enums']
export type StatusPauta = Enums['status_pauta']
export type StatusMateria = Enums['status_materia']
export type Papel = Enums['papel']
export type TipoVerificacao = Enums['tipo_verificacao']
export type Classificacao = Enums['classificacao_temporal']

export const PASSOS = [
  { n: 1, nome: 'Garimpo' },
  { n: 2, nome: 'Verificação' },
  { n: 3, nome: 'Piada' },
  { n: 4, nome: 'Formato' },
  { n: 5, nome: 'Redação' },
  { n: 6, nome: 'Controle' },
  { n: 7, nome: 'Distribuição' },
  { n: 8, nome: 'Arquivo' },
] as const

export function passoDaPauta(status: StatusPauta): number | null {
  if (status === 'garimpo') return 1
  if (status === 'verificada') return 2
  return null // em_producao segue pela matéria; descartada e arquivada saem do quadro
}

export function passoDaMateria(status: StatusMateria): number | null {
  switch (status) {
    case 'com_angulo': return 3
    case 'formatada': return 4
    case 'rascunho': return 5
    case 'em_revisao':
    case 'aprovada': return 6
    case 'publicada': return 7
    case 'avaliada': return 8
    default: return null
  }
}

export const ROTULO_STATUS_MATERIA: Record<StatusMateria, string> = {
  com_angulo: 'com ângulo',
  formatada: 'formatada',
  rascunho: 'rascunho',
  em_revisao: 'em revisão',
  aprovada: 'aprovada',
  publicada: 'publicada',
  avaliada: 'avaliada',
  descartada: 'descartada',
  arquivada: 'arquivada',
  retirada: 'retirada do ar',
}

export const ROTULO_STATUS_PAUTA: Record<StatusPauta, string> = {
  garimpo: 'garimpo',
  verificada: 'verificada',
  em_producao: 'em produção',
  descartada: 'descartada',
  arquivada: 'arquivada',
}

export const ROTULO_PAPEL: Record<Papel, string> = {
  admin: 'Admin · direção',
  editor: 'Editor',
  revisor_externo: 'Revisor externo',
  assistente_ia: 'IA assistente (Grok)',
}

export const ROTULO_CLASSIFICACAO: Record<Classificacao, string> = {
  quente: 'Quente',
  recorrente: 'Recorrente',
  atemporal: 'Atemporal',
  sazonal: 'Sazonal',
}

/** Os cinco movimentos (Manual, cap. de redação), na ordem do editor A05. */
export const MOVIMENTOS = [
  { campo: 'mov_realidade', nome: 'Realidade', pergunta: 'O leitor reconhece o ponto de partida?' },
  { campo: 'mov_contradicao', nome: 'Contradição', pergunta: 'Onde o discurso e o fato se separam?' },
  { campo: 'mov_extrapolacao', nome: 'Extrapolação', pergunta: 'A lógica foi levada adiante sem trair o ponto de partida?' },
  { campo: 'mov_escalada', nome: 'Escalada', pergunta: 'Cada parágrafo sobe um degrau?' },
  { campo: 'mov_arremate', nome: 'Arremate', pergunta: 'O fechamento produz impacto sem explicar a piada? (Regra 4)' },
] as const

export type CampoMovimento = typeof MOVIMENTOS[number]['campo']

/** Itens das quatro verificações (tela A06 do design). */
export const VERIFICACOES: Record<TipoVerificacao, { nome: string, itens: string[] }> = {
  factual: {
    nome: 'Factual',
    itens: [
      'A fonte existe?',
      'A informação está correta?',
      'A data está correta?',
      'O contexto foi preservado?',
      'Nenhuma declaração inventada atribuída a pessoa real',
    ],
  },
  humoristica: {
    nome: 'Humorística',
    itens: [
      'Existe uma piada identificável?',
      'O alvo está claro?',
      'Há uma ideia central?',
      'O texto possui progressão?',
      'O fechamento é satisfatório?',
      'Não depende de conhecimento muito específico',
    ],
  },
  responsabilidade: {
    nome: 'Responsabilidade',
    itens: [
      'Nenhuma pessoa privada exposta',
      'Baixo risco de leitura como notícia real',
      'Sem acusação potencialmente danosa',
      'Ficção devidamente identificada',
      'Avaliação jurídica dispensada ou feita',
    ],
  },
  editorial: {
    nome: 'Editorial',
    itens: [
      'Parece Retórica dos Absurdos?',
      'O assunto é relevante?',
      'A linguagem está adequada?',
      'A publicação merece ser feita?',
    ],
  },
}

/** Uma verificação só passa com todos os itens marcados. */
export function verificacaoOk(itens: Record<string, boolean>, tipo: TipoVerificacao): boolean {
  return VERIFICACOES[tipo].itens.every(i => itens[i] === true)
}

/** Slug a partir da manchete, no formato que o banco aceita. */
export function slugificar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

/** Mensagem legível de um erro do Supabase/Postgres (as funções do banco já escrevem em português). */
export function mensagemDeErro(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') return e.message
  return 'Algo deu errado. Tente de novo.'
}
