import type { H3Event } from 'h3'

/**
 * Leitura pública do Supabase pelo PostgREST, com a chave publicável e o papel anon.
 * O RLS só deixa o leitor ver matérias no ar e as colunas do site (ADR 0003).
 * Sem Supabase configurado (build local), as listas voltam vazias.
 */

export interface MateriaResumo {
  id: number
  slug: string
  manchete: string
  subtitulo: string | null
  formato: number
  territorio: string
  categoria: 'A' | 'B' | 'C'
  imagem_ia: boolean
  publicada_em: string
  especial: boolean
  assinatura: string | null
  por_ia: boolean
}

export interface MateriaCompleta extends MateriaResumo {
  corpo: string | null
  tecnica: string | null
  ponto_de_partida: string | null
  corpo_html: string | null
  versao: number
}

export interface FontePublica { nome: string, url: string, coletado_em: string, wayback_url: string | null }
export interface MarcoPublico { id: number, materia_id: number, data: string, precisao: 'dia' | 'mes' | 'ano', fato: string, fonte_nome: string | null, fonte_url: string | null }
const COLUNAS_MARCO = 'id,materia_id,data,precisao,fato,fonte_nome,fonte_url'
export interface CorrecaoPublica { id: number, materia_id: number, tipo: string, antes: string, depois: string, nota_publica: string | null, publicada_em: string }

export const COLUNAS_RESUMO = 'id,slug,manchete,subtitulo,formato,territorio,categoria,imagem_ia,publicada_em,especial,assinatura,por_ia'
const COLUNAS_COMPLETA = `${COLUNAS_RESUMO},corpo,tecnica,ponto_de_partida,corpo_html,versao`
const NO_AR = 'in.(publicada,avaliada)'

function config(event?: H3Event) {
  const { supabaseUrl, supabaseKey } = useRuntimeConfig(event).public
  return supabaseUrl && supabaseKey ? { url: supabaseUrl as string, key: supabaseKey as string } : null
}

export async function rest<T>(event: H3Event | undefined, caminho: string, query: Record<string, string | number> = {}, init: { method?: 'GET' | 'POST', body?: unknown } = {}): Promise<T | null> {
  const c = config(event)
  if (!c) return null
  return await $fetch<T>(`${c.url}/rest/v1/${caminho}`, {
    method: init.method ?? 'GET',
    query,
    body: init.body as Record<string, unknown> | undefined,
    headers: { apikey: c.key, Authorization: `Bearer ${c.key}` },
    timeout: 8000,
    retry: 1,
  })
}

export async function listarMaterias(event: H3Event | undefined, filtros: { territorio?: string, formato?: number, limite?: number, pagina?: number } = {}) {
  const limite = Math.min(Math.max(filtros.limite ?? 12, 1), 50)
  const pagina = Math.max(filtros.pagina ?? 1, 1)
  const query: Record<string, string | number> = {
    select: COLUNAS_RESUMO,
    status: NO_AR,
    order: 'publicada_em.desc',
    limit: limite,
    offset: (pagina - 1) * limite,
  }
  if (filtros.territorio) query.territorio = `eq.${filtros.territorio}`
  if (filtros.formato) query.formato = `eq.${filtros.formato}`
  return (await rest<MateriaResumo[]>(event, 'materias', query)) ?? []
}

export interface MateriaPublica {
  materia: MateriaCompleta | null
  fontes: FontePublica[]
  correcoes: CorrecaoPublica[]
  linhaDoTempo: MarcoPublico[]
  dispensa: { justificativa: string, em: string } | null
  retiradaEm: string | null
}

export async function buscarMateria(event: H3Event | undefined, slug: string): Promise<MateriaPublica | null> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null
  const r = await rest<MateriaCompleta[]>(event, 'materias', { select: COLUNAS_COMPLETA, status: NO_AR, slug: `eq.${slug}`, limit: 1 })
  const bruta = r?.[0]
  const materia = bruta ? { ...bruta, corpo_html: sanitizarHtmlEspecial(bruta.corpo_html) } : undefined
  if (!materia) {
    const retiradaEm = await rest<string | null>(event, 'rpc/retirada_publica', {}, { method: 'POST', body: { p_slug: slug } })
    return retiradaEm ? { materia: null, fontes: [], correcoes: [], linhaDoTempo: [], dispensa: null, retiradaEm } : null
  }
  const [fontes, correcoes, linhaDoTempo, dispensas] = await Promise.all([
    materia.categoria === 'A'
      ? rest<FontePublica[]>(event, 'rpc/fontes_publicas', {}, { method: 'POST', body: { p_materia_id: materia.id } })
      : Promise.resolve([] as FontePublica[]),
    rest<CorrecaoPublica[]>(event, 'correcoes', { select: 'id,materia_id,tipo,antes,depois,nota_publica,publicada_em', materia_id: `eq.${materia.id}`, publica: 'eq.true', order: 'publicada_em.desc' }),
    rest<MarcoPublico[]>(event, 'linha_do_tempo', { select: COLUNAS_MARCO, materia_id: `eq.${materia.id}`, order: 'data.asc,id.asc' }),
    rest<{ justificativa: string, em: string }[]>(event, 'rpc/dispensa_publica', {}, { method: 'POST', body: { p_materia_id: materia.id } }),
  ])
  return { materia, fontes: fontes ?? [], correcoes: correcoes ?? [], linhaDoTempo: linhaDoTempo ?? [], dispensa: dispensas?.[0] ?? null, retiradaEm: null }
}

export async function listarCorrecoes(event: H3Event | undefined) {
  const correcoes = (await rest<CorrecaoPublica[]>(event, 'correcoes', { select: 'id,materia_id,tipo,antes,depois,nota_publica,publicada_em', publica: 'eq.true', order: 'publicada_em.desc', limit: 200 })) ?? []
  if (!correcoes.length) return []
  const ids = [...new Set(correcoes.map(c => c.materia_id))]
  // Correção de matéria retirada continua listada; o link só aparece se a matéria estiver no ar.
  const materias = (await rest<{ id: number, slug: string, manchete: string }[]>(event, 'materias', { select: 'id,slug,manchete', status: NO_AR, id: `in.(${ids.join(',')})` })) ?? []
  return correcoes.map(c => ({ ...c, materia: materias.find(m => m.id === c.materia_id) ?? null }))
}

/** Todos os marcos de matérias no ar, mais recentes primeiro, com a matéria de cada um (o RLS já filtra). */
export async function listarLinhaDoTempo(event: H3Event | undefined, limite = 300) {
  const marcos = (await rest<MarcoPublico[]>(event, 'linha_do_tempo', { select: COLUNAS_MARCO, order: 'data.desc,id.desc', limit: Math.min(Math.max(limite, 1), 500) })) ?? []
  if (!marcos.length) return []
  const ids = [...new Set(marcos.map(m => m.materia_id))]
  const materias = (await rest<{ id: number, slug: string, manchete: string }[]>(event, 'materias', { select: 'id,slug,manchete', status: NO_AR, id: `in.(${ids.join(',')})` })) ?? []
  return marcos
    .map(m => ({ ...m, materia: materias.find(x => x.id === m.materia_id) ?? null }))
    .filter(m => m.materia)
}
