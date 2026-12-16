import { z } from 'zod'

const Filtros = z.object({
  territorio: z.string().regex(/^[a-z0-9-]+$/).max(60).optional(),
  formato: z.coerce.number().int().min(1).max(8).optional(),
  limite: z.coerce.number().int().min(1).max(50).optional(),
  pagina: z.coerce.number().int().min(1).max(500).optional(),
})

export default defineEventHandler(async (event) => {
  const filtros = await getValidatedQuery(event, q => Filtros.parse(q))
  return await listarMaterias(event, filtros)
})
