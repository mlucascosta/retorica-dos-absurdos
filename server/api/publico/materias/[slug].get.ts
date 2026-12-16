export default defineEventHandler(async (event) => {
  const slug = getRouterParam(event, 'slug') ?? ''
  const r = await buscarMateria(event, slug)
  if (!r) throw createError({ statusCode: 404, statusMessage: 'Matéria não encontrada' })
  return r
})
