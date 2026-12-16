import { z } from 'zod'
import { FetchError } from 'ofetch'

/**
 * Publicação automática pelo bot (Benjamin A. Rolla). Autenticação: `Authorization: Bearer <token>`,
 * token gerado em /admin/config. As travas (liga/desliga, limite diário, matriz de risco, fontes) ficam no banco,
 * em public.bot_publicar. Aqui o HTML é conferido contra o filtro do site: se o filtro removeria texto,
 * imagem ou vídeo, a matéria volta com o motivo, em vez de ir ao ar mutilada.
 */
const Fonte = z.object({
  url: z.string().url().startsWith('https://'),
  nome: z.string().min(2).max(200),
  tipo: z.enum(['primaria', 'secundaria', 'rede_social']),
  trecho: z.string().max(1000).optional(),
})
const Dados = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120),
  manchete: z.string().min(10).max(160),
  subtitulo: z.string().max(300).optional(),
  corpo_html: z.string().min(200).max(400000),
  especial: z.boolean().default(false),
  formato: z.number().int().min(1).max(20),
  territorio: z.string().min(2).max(60),
  categoria: z.enum(['A', 'B', 'C']),
  classificacao: z.enum(['quente', 'recorrente', 'atemporal', 'sazonal']).default('quente'),
  tecnica: z.string().max(60).optional(),
  alvo_descricao: z.string().max(300).optional(),
  alvo_identificavel: z.boolean().default(false),
  pessoa_identificavel: z.boolean().default(false),
  ponto_de_partida: z.string().max(1500).optional(),
  matriz: z.object({
    pessoa_privada: z.boolean(),
    vitimas_identificaveis: z.boolean(),
    menores_ou_familiares: z.boolean(),
    aparencia_fisica: z.boolean(),
    instituicao_real: z.enum(['nomeada', 'ficcionalizada', 'ficticia', 'nenhuma']),
  }),
  fontes: z.array(Fonte).min(2).max(40),
})

export default defineEventHandler(async (event) => {
  const auth = getHeader(event, 'authorization') ?? ''
  const token = /^Bearer (rda_[0-9a-f]{64})$/.exec(auth)?.[1]
  if (!token) throw createError({ statusCode: 401, statusMessage: 'Envie Authorization: Bearer <token do bot>.' })

  const dados = Dados.safeParse(await readBody(event))
  if (!dados.success) {
    throw createError({ statusCode: 422, statusMessage: 'Dados inválidos.', data: { problemas: dados.error.issues.map(i => `${i.path.join('.')}: ${i.message}`) } })
  }
  const problemas = conferirFormato(dados.data.corpo_html)
  if (problemas.length) throw createError({ statusCode: 422, statusMessage: 'HTML fora do formato do editor.', data: { problemas } })

  const corpo = { ...dados.data, corpo: dados.data.corpo_html.replace(/<\/(p|h2|h3|h4|li|blockquote|figcaption|td|th)>/gi, '\n\n').replace(/<[^>]+>/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim() }
  try {
    const r = await rest<{ id: number, slug: string, publicadas_hoje: number, limite: number }>(event, 'rpc/bot_publicar', {}, { method: 'POST', body: { p_token: token, p_dados: corpo } })
    if (!r) throw createError({ statusCode: 503, statusMessage: 'Banco não configurado.' })
    const base = getRequestURL(event).origin
    return { ok: true, ...r, url: `${base}/m/${r.slug}` }
  }
  catch (e) {
    if (e instanceof FetchError) {
      const msg = (e.data as { message?: string } | undefined)?.message ?? 'Falha ao publicar.'
      throw createError({ statusCode: /Token do bot/.test(msg) ? 401 : 422, statusMessage: msg.slice(0, 300) })
    }
    throw e
  }
})
