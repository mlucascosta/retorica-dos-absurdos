import { describe, expect, it } from 'vitest'
import { sanitizarHtmlEspecial } from '../server/utils/html'

describe('sanitizarHtmlEspecial', () => {
  it('mantém estrutura e CSS inline permitido', () => {
    const r = sanitizarHtmlEspecial('<section style="padding: 16px; color: #111"><h2>Título</h2><p>Texto</p></section>')
    expect(r).toBe('<section style="padding:16px;color:#111"><h2>Título</h2><p>Texto</p></section>')
  })
  it('remove script, eventos, iframe e url() em CSS', () => {
    const r = sanitizarHtmlEspecial('<p onclick="x()" style="background: url(https://x.y/a.png); color: red">a</p><script>alert(1)</script><iframe src="https://x"></iframe>')
    expect(r).toBe('<p style="color:red">a</p>')
  })
  it('bloqueia javascript: e protege links externos', () => {
    expect(sanitizarHtmlEspecial('<a href="javascript:alert(1)">x</a>')).toBe('<a>x</a>')
    expect(sanitizarHtmlEspecial('<a href="https://g1.globo.com">g1</a>')).toBe('<a href="https://g1.globo.com" rel="noopener noreferrer nofollow" target="_blank">g1</a>')
  })
  it('vazio vira null', () => {
    expect(sanitizarHtmlEspecial('')).toBeNull()
  })

  describe('nenhum JavaScript vindo do banco', () => {
    const casos = [
      '<img src="x" onerror="alert(1)">',
      '<svg onload="alert(1)"><script>alert(1)</script></svg>',
      '<details open ontoggle="alert(1)">x</details>',
      '<a href="JaVaScRiPt:alert(1)">x</a>',
      '<a href="data:text/html,<script>alert(1)</script>">x</a>',
      '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
      '<object data="x"></object><embed src="x"><form action="https://x"><input></form>',
      '<style>body{background:url(javascript:alert(1))}</style>',
      '<p style="background-image: url(javascript:alert(1))">x</p>',
      '<meta http-equiv="refresh" content="0;url=javascript:alert(1)">',
      '<base href="https://x/">',
      '<div data-youtube="p5xl4hTeNc0" onclick="alert(1)">x</div>',
    ]
    it.each(casos)('neutraliza %s', (entrada) => {
      const r = sanitizarHtmlEspecial(entrada) ?? ''
      expect(r).not.toMatch(/<script|<svg|<style|<object|<embed|<form|<meta|<base|<img|srcdoc|javascript:|data:text|\son[a-z]+=/i)
    })
  })

  describe('vídeo do YouTube', () => {
    it('monta o iframe a partir do marcador com ID válido', () => {
      const r = sanitizarHtmlEspecial('<div data-youtube="p5xl4hTeNc0"></div>') ?? ''
      expect(r).toContain('<iframe src="https://www.youtube-nocookie.com/embed/p5xl4hTeNc0"')
      expect(r).toContain('sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"')
      expect(r.match(/<iframe/g)).toHaveLength(1)
    })
    it('descarta outros atributos do marcador e mantém a legenda', () => {
      const r = sanitizarHtmlEspecial('<div data-youtube="p5xl4hTeNc0" style="color:red" class="x"><p>Legenda</p></div>') ?? ''
      expect(r).toContain('youtube-nocookie.com/embed/p5xl4hTeNc0')
      expect(r).toContain('<p>Legenda</p>')
      expect(r).not.toContain('class="x"')
    })
    it('ignora ID inválido ou com tentativa de injeção', () => {
      for (const id of ['curto', 'p5xl4hTeNc0" onload="alert(1)', '../../evil00', 'p5xl4hTeNc0x']) {
        const r = sanitizarHtmlEspecial(`<div data-youtube='${id}'></div>`) ?? ''
        expect(r).not.toContain('<iframe')
        expect(r).not.toMatch(/onload/i)
      }
    })
    it.each([
      'https://www.youtube.com/watch?v=p5xl4hTeNc0',
      'https://youtu.be/p5xl4hTeNc0?t=30',
      'https://www.youtube.com/embed/p5xl4hTeNc0',
      'https://www.youtube.com/watch?feature=share&v=p5xl4hTeNc0',
    ])('iframe com link do YouTube (%s) vira o player seguro', (src) => {
      const r = sanitizarHtmlEspecial(`<iframe src="${src}" onload="alert(1)" srcdoc="<script>x</script>"></iframe>`) ?? ''
      expect(r).toContain('<iframe src="https://www.youtube-nocookie.com/embed/p5xl4hTeNc0"')
      expect(r.match(/<iframe/g)).toHaveLength(1)
      expect(r).not.toMatch(/onload|srcdoc|<script/)
    })
    it.each([
      'https://evil.example/embed/p5xl4hTeNc0',
      'https://www.youtube.com.evil.example/watch?v=p5xl4hTeNc0',
      'javascript:alert(1)',
      'http://www.youtube.com/watch?v=p5xl4hTeNc0',
    ])('qualquer outro iframe é removido (%s)', (src) => {
      expect(sanitizarHtmlEspecial(`<iframe src="${src}"></iframe>`)).toBe('')
    })
    it('marcador escrito como texto não vira iframe', () => {
      const r = sanitizarHtmlEspecial('<p>&lt;div data-youtube="p5xl4hTeNc0"&gt;</p>') ?? ''
      expect(r).not.toContain('<iframe')
    })
  })
})
