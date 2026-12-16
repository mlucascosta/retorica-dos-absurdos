import { z } from 'zod'

/**
 * Prévia do editor: devolve o HTML exatamente como o leitor vai recebê-lo (mesmo filtro da página pública).
 * Não grava nada e não lê o banco; só limpa o HTML enviado.
 */
const Corpo = z.object({ html: z.string().max(400000) })

export default defineEventHandler(async (event) => {
  const corpo = Corpo.safeParse(await readBody(event))
  if (!corpo.success) throw createError({ statusCode: 400, statusMessage: 'HTML inválido ou maior que 400 mil caracteres.' })
  return { html: sanitizarHtmlEspecial(corpo.data.html) ?? '' }
})
