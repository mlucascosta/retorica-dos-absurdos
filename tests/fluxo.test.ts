import { describe, expect, it } from 'vitest'
import { passoDaMateria, passoDaPauta, slugificar, VERIFICACOES, verificacaoOk } from '../app/utils/fluxo'

describe('fluxo editorial', () => {
  it('mapeia status para os 8 passos', () => {
    expect(passoDaPauta('garimpo')).toBe(1)
    expect(passoDaPauta('verificada')).toBe(2)
    expect(passoDaPauta('descartada')).toBeNull()
    expect(passoDaMateria('com_angulo')).toBe(3)
    expect(passoDaMateria('em_revisao')).toBe(6)
    expect(passoDaMateria('aprovada')).toBe(6)
    expect(passoDaMateria('publicada')).toBe(7)
    expect(passoDaMateria('avaliada')).toBe(8)
    expect(passoDaMateria('retirada')).toBeNull()
  })

  it('verificação só passa com todos os itens marcados', () => {
    const tudo = Object.fromEntries(VERIFICACOES.factual.itens.map(i => [i, true]))
    expect(verificacaoOk(tudo, 'factual')).toBe(true)
    expect(verificacaoOk({ ...tudo, [VERIFICACOES.factual.itens[0]!]: false }, 'factual')).toBe(false)
    expect(verificacaoOk({}, 'editorial')).toBe(false)
  })

  it('gera slug no formato aceito pelo banco', () => {
    const s = slugificar('Banco descreve cobrança indevida como "ajuste técnico"!')
    expect(s).toBe('banco-descreve-cobranca-indevida-como-ajuste-tecnico')
    expect(s).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(slugificar('  ---  ')).toBe('')
  })
})
