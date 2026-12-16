/**
 * Leitura de marcos colados no painel: uma linha por marco, "data | fato | fonte | https://url".
 * Datas: 2026-12-16, 16/12/2026, 2026-12, 12/2026 ou 2026; a precisão sai do formato.
 */
export type Precisao = 'dia' | 'mes' | 'ano'
export interface LinhaColada { data: string, precisao: Precisao, fato: string, fonte_nome: string | null, fonte_url: string | null }

export function lerData(t: string): { data: string, precisao: Precisao } | null {
  const s = t.trim()
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/) ?? null
  if (m) return { data: `${m[1]}-${m[2]}-${m[3]}`, precisao: 'dia' }
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return { data: `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`, precisao: 'dia' }
  m = s.match(/^(\d{4})-(\d{2})$/)
  if (m) return { data: `${m[1]}-${m[2]}-01`, precisao: 'mes' }
  m = s.match(/^(\d{1,2})\/(\d{4})$/)
  if (m) return { data: `${m[2]}-${m[1]!.padStart(2, '0')}-01`, precisao: 'mes' }
  m = s.match(/^(\d{4})$/)
  if (m) return { data: `${m[1]}-01-01`, precisao: 'ano' }
  return null
}

export function lerColagem(texto: string): { linhas: LinhaColada[], erros: string[] } {
  const linhas: LinhaColada[] = []
  const erros: string[] = []
  texto.split('\n').map(l => l.trim()).filter(Boolean).forEach((l, i) => {
    const [d = '', fato = '', fonte = '', url = ''] = l.split('|').map(p => p.trim())
    const data = lerData(d)
    if (!data) return erros.push(`Linha ${i + 1}: data "${d}" não reconhecida`)
    if (fato.length < 3) return erros.push(`Linha ${i + 1}: fato vazio`)
    if (url && !url.startsWith('https://')) return erros.push(`Linha ${i + 1}: a fonte precisa de https://`)
    linhas.push({ ...data, fato, fonte_nome: fonte || null, fonte_url: url || null })
  })
  return { linhas, erros }
}

