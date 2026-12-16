import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Youtube from '@tiptap/extension-youtube'
import { TableKit } from '@tiptap/extension-table'

/**
 * Extensões do editor de matérias. A meta é ida e volta sem perda: o HTML especial (estilos inline,
 * section/aside/figure, legendas, vídeo) entra e sai igual. O que o editor não souber preservar é
 * detectado por `perdeConteudo` e o painel manda editar pela aba HTML.
 */

const atributoStyle = {
  style: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute('style'),
    renderHTML: (attrs: Record<string, unknown>) => (attrs.style ? { style: attrs.style } : {}),
  },
}
const atributoId = {
  id: {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute('id'),
    renderHTML: (attrs: Record<string, unknown>) => (attrs.id ? { id: attrs.id } : {}),
  },
}

/** `style` e `id` em todos os nós e marcas comuns. */
const EstiloGlobal = Extension.create({
  name: 'estiloGlobal',
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading', 'blockquote', 'bulletList', 'orderedList', 'listItem', 'table', 'tableRow',
        'tableCell', 'tableHeader', 'image', 'horizontalRule', 'codeBlock', 'bold', 'italic', 'link', 'code', 'strike'],
      attributes: { ...atributoStyle, ...atributoId },
    }]
  },
})

const TAGS_BLOCO = ['section', 'aside', 'article', 'header', 'footer', 'figure', 'div'] as const

/** Contêiner genérico (section, aside, figure…), mantendo a tag e os atributos seguros. */
const Bloco = Node.create({
  name: 'bloco',
  group: 'block',
  content: 'block+',
  defining: true,
  addAttributes() {
    return {
      tag: { default: 'div', parseHTML: el => el.tagName.toLowerCase(), renderHTML: () => ({}) },
      ...atributoStyle,
      ...atributoId,
      ariaLabel: {
        default: null,
        parseHTML: el => el.getAttribute('aria-label'),
        renderHTML: attrs => (attrs.ariaLabel ? { 'aria-label': attrs.ariaLabel } : {}),
      },
      ariaLabelledby: {
        default: null,
        parseHTML: el => el.getAttribute('aria-labelledby'),
        renderHTML: attrs => (attrs.ariaLabelledby ? { 'aria-labelledby': attrs.ariaLabelledby } : {}),
      },
    }
  },
  parseHTML() {
    // O vídeo tem nó próprio; o resto vira bloco.
    return TAGS_BLOCO.map(tag => ({ tag: tag === 'div' ? 'div:not([data-youtube-video])' : tag }))
  },
  renderHTML({ node, HTMLAttributes }) {
    return [node.attrs.tag as string, HTMLAttributes, 0]
  },
})

/** Legenda de figura. */
const Legenda = Node.create({
  name: 'legenda',
  group: 'block',
  content: 'inline*',
  addAttributes: () => ({ ...atributoStyle }),
  parseHTML: () => [{ tag: 'figcaption' }],
  renderHTML: ({ HTMLAttributes }) => ['figcaption', HTMLAttributes, 0],
})

const TAGS_INLINE = ['span', 'small', 'sup', 'sub', 'mark', 'abbr', 'cite', 'q', 'time'] as const

/** Marca genérica para trechos inline com tag própria (span com estilo, small, time…). */
const TrechoInline = Mark.create({
  name: 'trecho',
  excludes: '',
  addAttributes() {
    return {
      tag: { default: 'span', parseHTML: el => el.tagName.toLowerCase(), renderHTML: () => ({}) },
      ...atributoStyle,
      title: { default: null, parseHTML: el => el.getAttribute('title'), renderHTML: a => (a.title ? { title: a.title } : {}) },
      datetime: { default: null, parseHTML: el => el.getAttribute('datetime'), renderHTML: a => (a.datetime ? { datetime: a.datetime } : {}) },
    }
  },
  parseHTML: () => TAGS_INLINE.map(tag => ({ tag })),
  renderHTML({ mark, HTMLAttributes }) {
    return [mark.attrs.tag as string, mergeAttributes(HTMLAttributes), 0]
  },
})

export function extensoesDoEditor() {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: null, target: null } },
    }),
    EstiloGlobal,
    Bloco,
    Legenda,
    TrechoInline,
    Image.configure({ inline: false, allowBase64: false }),
    Youtube.configure({ nocookie: true, modestBranding: true, controls: true }),
    TableKit.configure({ table: { resizable: false } }),
  ]
}

const ID_YOUTUBE = /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^"'#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/

/** Prepara o HTML salvo para o editor: vídeos do YouTube (iframe ou marcador) viram o nó de vídeo. */
export function paraOEditor(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const embrulhar = (el: Element, id: string) => {
    const box = doc.createElement('div')
    box.setAttribute('data-youtube-video', '')
    const f = doc.createElement('iframe')
    f.setAttribute('src', `https://www.youtube-nocookie.com/embed/${id}`)
    box.appendChild(f)
    el.replaceWith(box)
  }
  doc.querySelectorAll('iframe').forEach((f) => {
    if (f.closest('[data-youtube-video]')) return
    const id = ID_YOUTUBE.exec(f.getAttribute('src') ?? '')?.[1]
    if (id) embrulhar(f, id)
  })
  doc.querySelectorAll('div[data-youtube]').forEach((d) => {
    const id = d.getAttribute('data-youtube') ?? ''
    if (/^[\w-]{11}$/.test(id)) embrulhar(d, id)
  })
  return doc.body.innerHTML
}

/** Texto corrido (parágrafos separados por linha em branco) para o campo `corpo`, usado na revisão. */
export function textoDoHtml(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const blocos = doc.body.querySelectorAll('p, h2, h3, h4, li, blockquote, figcaption, td, th, dt, dd, pre')
  const partes: string[] = []
  blocos.forEach((b) => {
    if (b.querySelector('p, li, blockquote')) return
    const t = (b.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (t) partes.push(t)
  })
  return partes.join('\n\n')
}

function assinatura(html: string) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  const conta = (sel: string) => doc.body.querySelectorAll(sel).length
  return {
    texto: (doc.body.textContent ?? '').replace(/\s+/g, ''),
    imagens: conta('img'),
    videos: conta('iframe, div[data-youtube]'),
    tabelas: conta('table'),
    links: conta('a[href]'),
  }
}

/** Diz o que o modo visual perderia ao reescrever este HTML (lista vazia = ida e volta segura). */
export function perdeConteudo(antes: string, depois: string): string[] {
  const a = assinatura(antes)
  const d = assinatura(depois)
  const perdas: string[] = []
  if (a.texto !== d.texto) perdas.push('parte do texto')
  if (d.imagens < a.imagens) perdas.push('imagens')
  if (d.videos < a.videos) perdas.push('vídeos')
  if (d.tabelas < a.tabelas) perdas.push('tabelas')
  if (d.links < a.links) perdas.push('links')
  return perdas
}
