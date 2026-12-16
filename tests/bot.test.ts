import { describe, expect, it } from 'vitest'
import { conferirFormato } from '../server/utils/formatoBot'

describe('conferência de formato do bot', () => {
  it('aceita o HTML do guia', () => {
    expect(conferirFormato('<section style="margin: 0 0 56px 0;"><h2 id="cap1">Título</h2><p>Texto <strong>forte</strong>.</p><figure><img src="https://upload.wikimedia.org/wikipedia/commons/5/5f/Picanha.jpg" alt="x"><figcaption>Legenda</figcaption></figure><iframe src="https://www.youtube.com/watch?v=p5xl4hTeNc0"></iframe></section>')).toEqual([])
  })
  it('recusa h1, script, imagem de fora e iframe de fora', () => {
    const p = conferirFormato('<h1>T</h1><p>a</p><script>alert(1)</script><img src="https://x.com/a.jpg"><iframe src="https://vimeo.com/1"></iframe>')
    expect(p.join(' ')).toMatch(/h1/)
    expect(p.join(' ')).toMatch(/removeria parte do texto/)
    expect(p.join(' ')).toMatch(/Wikimedia/)
    expect(p.join(' ')).toMatch(/YouTube/)
  })
})
