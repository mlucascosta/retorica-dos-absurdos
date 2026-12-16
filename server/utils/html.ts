import sanitizeHtml from 'sanitize-html'

/**
 * HTML das reportagens especiais. Vem da redação, mas passa por lista de permissões antes de ir ao leitor:
 * sem script, iframe, formulário, evento on*, nem url() em CSS. Links externos ganham rel seguro.
 */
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
  return sanitizeHtml(html, {
    allowedTags: [
      'section', 'article', 'header', 'footer', 'aside', 'figure', 'figcaption', 'div', 'span', 'p', 'br', 'hr',
      'h2', 'h3', 'h4', 'blockquote', 'cite', 'q', 'strong', 'b', 'em', 'i', 's', 'small', 'sup', 'sub', 'mark', 'abbr', 'time',
      'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'a', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'code', 'pre',
    ],
    allowedAttributes: {
      '*': ['style', 'id', 'class', 'aria-label', 'aria-labelledby', 'role', 'lang'],
      'a': ['href', 'title', 'rel', 'target'],
      'time': ['datetime'],
      'td': ['colspan', 'rowspan'],
      'th': ['colspan', 'rowspan', 'scope'],
      'abbr': ['title'],
      'ol': ['start'],
    },
    allowedSchemes: ['https', 'mailto'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    allowedStyles: { '*': Object.fromEntries(PROPRIEDADES.map(p => [p, CSS_VALOR])) },
    transformTags: {
      a: (tag, attribs) => {
        const externo = /^https:\/\//.test(attribs.href ?? '')
        return { tagName: 'a', attribs: externo ? { ...attribs, rel: 'noopener noreferrer nofollow', target: '_blank' } : attribs }
      },
    },
  })
}
