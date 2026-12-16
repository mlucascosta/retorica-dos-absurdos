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
})
