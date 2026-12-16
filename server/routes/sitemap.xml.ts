const PAGINAS_FIXAS = ['/', '/sobre', '/politica-editorial', '/correcoes', '/aviso-de-satira', '/privacidade', '/diario', '/linha-do-tempo', '/f']

function esc(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.siteUrl as string
  const materias = await listarMaterias(event, { limite: 50 })
  const urls = [
    ...PAGINAS_FIXAS.map(p => `<url><loc>${esc(site + p)}</loc></url>`),
    ...materias.map(m => `<url><loc>${esc(`${site}/m/${m.slug}`)}</loc><lastmod>${m.publicada_em}</lastmod></url>`),
  ]
  setHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>\n`
})
