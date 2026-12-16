import sanitizeHtml from 'sanitize-html'

/**
 * HTML das reportagens especiais. Vem do banco e NUNCA executa JavaScript no site:
 * lista de permissões sem script, iframe, svg, formulário, evento on*, javascript: nem url() em CSS.
 * Links externos ganham rel seguro.
 *
 * Vídeo do YouTube: a redação escreve só o marcador `<div data-youtube="ID"></div>` (ID de 11 caracteres).
 * O iframe é montado aqui, por este código, depois da limpeza, em youtube-nocookie.com e com sandbox.
 * Um <iframe> com link do YouTube vira esse mesmo marcador; qualquer outro iframe é removido.
 */
// Imagens: só arquivos do Wikimedia Commons (licença livre, crédito na legenda). Nada de imagem de outro domínio.
const URL_IMAGEM = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/[A-Za-z0-9%._,()'-]+(?:\/\d{2,4}px-[A-Za-z0-9%._,()'-]+)?$/
const ID_YOUTUBE = /^[A-Za-z0-9_-]{11}$/
// Aceita também <iframe src="…"> com link do YouTube (watch, youtu.be, embed, shorts): vira o marcador acima.
const URL_YOUTUBE = /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtube-nocookie\.com\/embed\/|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#][^"<>]*)?$/

function iframeYoutube(id: string): string {
  return '<div class="video-youtube" style="position:relative;width:100%;aspect-ratio:16/9;margin:0 0 12px 0;border-radius:12px;overflow:hidden;background:#000">'
    + `<iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vídeo do YouTube" loading="lazy"`
    + ' referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen'
    + ' sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"'
    + ' style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>'
}
const CSS_VALOR = [/^(?!.*(?:url\s*\(|expression\s*\(|@import|javascript:))[^;{}<>\\]*$/i]
const PROPRIEDADES = [
  'color', 'background', 'background-color', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right',
  'border-color', 'border-width', 'border-style', 'border-radius', 'border-collapse', 'border-spacing',
  'margin', 'margin-top', 'margin-bottom', 'margin-left', 'margin-right',
  'padding', 'padding-top', 'padding-bottom', 'padding-left', 'padding-right',
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant-numeric', 'line-height', 'letter-spacing',
  'text-align', 'text-transform', 'text-decoration', 'text-underline-offset', 'white-space', 'vertical-align',
  'display', 'gap', 'grid-template-columns', 'flex', 'flex-wrap', 'flex-direction', 'align-items', 'justify-content',
  'width', 'max-width', 'min-width', 'height', 'overflow-x', 'list-style', 'counter-reset', 'opacity',
]

export function sanitizarHtmlEspecial(html: string | null | undefined): string | null {
  if (!html) return null
  const limpo = sanitizeHtml(html, {
    allowedTags: [
      'section', 'article', 'header', 'footer', 'aside', 'figure', 'figcaption', 'div', 'span', 'p', 'br', 'hr',
      'h2', 'h3', 'h4', 'blockquote', 'cite', 'q', 'strong', 'b', 'em', 'i', 's', 'small', 'sup', 'sub', 'mark', 'abbr', 'time',
      'img', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'a', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'code', 'pre',
    ],
    allowedAttributes: {
      '*': ['style', 'id', 'class', 'aria-label', 'aria-labelledby', 'role', 'lang'],
      'a': ['href', 'title', 'rel', 'target'],
      'time': ['datetime'],
      'td': ['colspan', 'rowspan'],
      'th': ['colspan', 'rowspan', 'scope'],
      'abbr': ['title'],
      'ol': ['start'],
      'div': ['data-youtube'],
      'img': ['src', 'alt', 'width', 'height', 'loading', 'decoding'],
    },
    allowedSchemes: ['https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    allowedStyles: { '*': Object.fromEntries(PROPRIEDADES.map(p => [p, CSS_VALOR])) },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
    transformTags: {
      img: (tag, attribs): { tagName: string, attribs: Record<string, string> } => {
        if (!URL_IMAGEM.test(attribs.src ?? '')) return { tagName: 'img', attribs: {} }
        const { alt = '', width, height, style } = attribs
        const src = attribs.src as string
        return { tagName: 'img', attribs: { src, alt, ...(width ? { width } : {}), ...(height ? { height } : {}), ...(style ? { style } : {}), loading: 'lazy', decoding: 'async' } }
      },
      iframe: (tag, attribs): { tagName: string, attribs: Record<string, string> } => {
        const id = URL_YOUTUBE.exec(attribs.src ?? '')?.[1]
        return id ? { tagName: 'div', attribs: { 'data-youtube': id } } : { tagName: 'iframe', attribs: {} }
      },
      // O marcador de vídeo fica só com o ID validado; qualquer outro atributo é descartado.
      div: (tag, attribs) => {
        if (attribs['data-youtube'] === undefined) return { tagName: 'div', attribs }
        const id = attribs['data-youtube']
        return ID_YOUTUBE.test(id) ? { tagName: 'div', attribs: { 'data-youtube': id } } : { tagName: 'div', attribs: {} }
      },
      a: (tag, attribs) => {
        const externo = /^https:\/\//.test(attribs.href ?? '')
        return { tagName: 'a', attribs: externo ? { ...attribs, rel: 'noopener noreferrer nofollow', target: '_blank' } : attribs }
      },
    },
  })
  return limpo.replace(/<div data-youtube="([A-Za-z0-9_-]{11})">/g, (_m, id: string) => `<div>${iframeYoutube(id)}`)
}
