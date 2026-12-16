// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { Editor } from '@tiptap/core'
import { extensoesDoEditor, paraOEditor, perdeConteudo, textoDoHtml } from '../app/utils/editorExtensoes'

function idaEVolta(html: string) {
  const e = new Editor({ extensions: extensoesDoEditor(), content: paraOEditor(html) })
  const out = e.getHTML()
  e.destroy()
  return out
}

const ESPECIAL = `
<section style="margin: 0 0 48px 0;" aria-labelledby="cap1">
<p style="color: #e31c5f;">Capítulo 1</p>
<h2 id="cap1" style="font-size: 34px;">A lei de nove dias</h2>
<figure style="margin: 0 0 24px 0;"><img src="https://upload.wikimedia.org/wikipedia/commons/5/5f/Picanha.jpg" alt="Picanha" style="width: 100%;"><figcaption style="font-size: 13px;">Legenda. <span style="color: #8a8a90;">Foto: X / <a href="https://commons.wikimedia.org/wiki/File:Picanha.jpg">Wikimedia Commons</a></span></figcaption></figure>
<p style="margin: 0 0 20px 0;">Texto com <strong style="color: #fff;">negrito</strong>, <em>itálico</em>, <small>pequeno</small> e <time datetime="2026-12-16">16/12</time>.</p>
<aside style="padding: 24px;" aria-label="Resumo"><ul style="margin: 0;"><li>Item um</li><li>Item dois</li></ul></aside>
<table style="width: 100%;"><tr><th>Indicador</th><th>2026</th></tr><tr><td>Produção</td><td>11,84</td></tr></table>
<iframe src="https://www.youtube.com/watch?v=p5xl4hTeNc0"></iframe>
<blockquote style="border-left: 3px solid red;"><p>Citação.</p></blockquote>
</section>`

describe('editor de matérias', () => {
  it('ida e volta preserva texto, imagens, vídeo, tabela, links e estilos', () => {
    const out = idaEVolta(ESPECIAL)
    expect(perdeConteudo(ESPECIAL, out)).toEqual([])
    // O navegador pode normalizar o CSS (0 → 0px); o que importa é a tag, o estilo e os atributos sobreviverem.
    expect(out).toMatch(/<section style="margin: 0(px)? 0(px)? 48px( 0)?;" aria-labelledby="cap1">/)
    expect(out).toContain('<aside style="padding: 24px;" aria-label="Resumo">')
    expect(out).toContain('<figcaption style="font-size: 13px;">')
    expect(out).toMatch(/<h2 (style="font-size: 34px;" id="cap1"|id="cap1" style="font-size: 34px;")>/)
    expect(out).toContain('youtube-nocookie.com/embed/p5xl4hTeNc0')
    expect(out).toMatch(/<time[^>]*datetime="2026-12-16"/)
    expect(out).toMatch(/<strong style="color: #fff;?">negrito<\/strong>/)
  })

  it('detecta o que o modo visual perderia', () => {
    expect(perdeConteudo('<p>a</p><img src="x">', '<p>a</p>')).toEqual(['imagens'])
    expect(perdeConteudo('<p>abc</p>', '<p>ab</p>')).toEqual(['parte do texto'])
  })

  it('gera texto corrido para a revisão', () => {
    expect(textoDoHtml('<h2>Título</h2><p>Um  dois</p><ul><li>três</li></ul>')).toBe('Título\n\nUm dois\n\ntrês')
  })
})
