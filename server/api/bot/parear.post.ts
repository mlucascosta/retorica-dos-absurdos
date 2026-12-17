import { z } from 'zod'
import { FetchError } from 'ofetch'

/**
 * Pareamento do bot: ele gera o próprio token, guarda no ambiente dele e envia só o SHA-256.
 * O admin aprova em /admin/config comparando a impressão digital. Nenhum segredo é copiado por pessoa.
 */
const Corpo = z.object({ hash: z.string().regex(/^[0-9a-f]{64}$/) })

export default defineEventHandler(async (event) => {
  const corpo = Corpo.safeParse(await readBody(event))
  if (!corpo.success) throw createError({ statusCode: 422, statusMessage: 'Envie {"hash": "<sha256 do token em hex minúsculo>"}.' })
  try {
    const impressao = await rest<string>(event, 'rpc/bot_solicitar_pareamento', {}, { method: 'POST', body: { p_hash: corpo.data.hash } })
    return { ok: true, impressao, proximo_passo: 'Peça à direção para aprovar este pareamento em /admin/config conferindo a impressão digital.' }
  }
  catch (e) {
    if (e instanceof FetchError) {
      throw createError({ statusCode: 422, statusMessage: ((e.data as { message?: string } | undefined)?.message ?? 'Falha no pareamento.').slice(0, 300) })
    }
    throw e
  }
})
