function esc(s: string) {
  return s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

export default defineEventHandler(async (event) => {
  const site = useRuntimeConfig(event).public.siteUrl as string
  const materias = await listarMaterias(event, { limite: 30 })
  const itens = materias.map(m => `
    <item>
      <title>${esc(`[SÁTIRA] ${m.manchete}`)}</title>
      <link>${esc(`${site}/m/${m.slug}`)}</link>
      <guid isPermaLink="true">${esc(`${site}/m/${m.slug}`)}</guid>
      <pubDate>${new Date(m.publicada_em).toUTCString()}</pubDate>
      <description>${esc(`${m.subtitulo ?? ''} — Conteúdo satírico.`.trim())}</description>
    </item>`).join('')
  setHeader(event, 'content-type', 'application/rss+xml; charset=utf-8')
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Retórica dos Absurdos</title>
    <link>${esc(site)}</link>
    <description>Publicação brasileira de sátira. Tudo aqui é sátira.</description>
    <language>pt-BR</language>${itens}
  </channel>
</rss>
`
})
