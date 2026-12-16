import { describe, expect, it } from 'vitest'
import { dataDoMarco } from '../app/utils/editorial'
import { lerColagem, lerData } from '../app/utils/linhaDoTempo'

describe('lerData', () => {
  it('entende os cinco formatos e tira a precisão deles', () => {
    expect(lerData('2026-12-16')).toEqual({ data: '2026-12-16', precisao: 'dia' })
    expect(lerData('7/12/2026')).toEqual({ data: '2026-12-07', precisao: 'dia' })
    expect(lerData('2026-06')).toEqual({ data: '2026-06-01', precisao: 'mes' })
    expect(lerData('6/2026')).toEqual({ data: '2026-06-01', precisao: 'mes' })
    expect(lerData('2019')).toEqual({ data: '2019-01-01', precisao: 'ano' })
  })
  it('recusa o resto', () => {
    expect(lerData('ontem')).toBeNull()
    expect(lerData('dez/2026')).toBeNull()
  })
})

describe('lerColagem', () => {
  it('lê linhas com e sem fonte', () => {
    const r = lerColagem('2026-12-16 | Lei publicada | Senado | https://senado.leg.br/x\n\n2019 | Meme nasce')
    expect(r.erros).toEqual([])
    expect(r.linhas).toEqual([
      { data: '2026-12-16', precisao: 'dia', fato: 'Lei publicada', fonte_nome: 'Senado', fonte_url: 'https://senado.leg.br/x' },
      { data: '2019-01-01', precisao: 'ano', fato: 'Meme nasce', fonte_nome: null, fonte_url: null },
    ])
  })
  it('aponta a linha com problema', () => {
    const r = lerColagem('2026-12-16 | Fato certo\nontem | Fato\n2026 | Fato | X | http://inseguro')
    expect(r.erros).toEqual(['Linha 2: data "ontem" não reconhecida', 'Linha 3: a fonte precisa de https://'])
  })
})

describe('dataDoMarco', () => {
  it('mostra só a precisão garantida, sem fuso', () => {
    expect(dataDoMarco('2026-12-01', 'dia')).toBe('1 dez 2026')
    expect(dataDoMarco('2026-06-01', 'mes')).toBe('jun 2026')
    expect(dataDoMarco('2019-01-01', 'ano')).toBe('2019')
  })
})
