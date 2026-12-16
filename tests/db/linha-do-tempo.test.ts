import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas } from './banco'

// Linha do tempo: fechada antes da publicação, pública depois, congelada no ar.

let db: PGlite
let materiaId: number
const EDITOR = '00000000-0000-4000-8000-00000000000e'

async function novaMateria() {
  const m = await como(db, 'editor', () => linhas<{ id: number }>(db, `
    insert into public.materias (slug, manchete, formato, territorio, categoria, autor_id, tecnica, alvo_descricao,
      mov_realidade, mov_contradicao, mov_extrapolacao, mov_escalada, mov_arremate, corpo)
    values ('picanha', 'Picanha para fora', 1, 'economia-e-consumo', 'B', $1,
      'eufemismo', 'Consumidor', 'a', 'b', 'c', 'd', 'e', 'Corpo.') returning id`, [EDITOR]))
  return m[0]!.id
}

async function publicar(id: number) {
  await como(db, 'editor', () => linhas(db, 'select public.enviar_para_revisao($1)', [id]))
  for (const tipo of ['factual', 'humoristica', 'responsabilidade', 'editorial']) {
    await como(db, 'editor', () => linhas(db,
      `insert into public.verificacoes (materia_id, versao, tipo, itens, ok, por) values ($1, 1, $2, '{}', true, $3)`, [id, tipo, EDITOR]))
  }
  await como(db, 'editor', () => linhas(db,
    `insert into public.matriz_risco (materia_id, versao, aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real, por)
     values ($1, 1, false, false, false, false, 'ficticia', $2)`, [id, EDITOR]))
  await como(db, 'admin', () => linhas(db, 'select public.aprovar_materia($1)', [id]))
  await como(db, 'admin', () => linhas(db, 'select public.publicar_materia($1)', [id]))
}

const marco = (fato: string, data = '2026-12-16') => como(db, 'editor', () => linhas(db,
  `insert into public.linha_do_tempo (materia_id, data, fato, fonte_nome, fonte_url) values ($1, $2, $3, 'Senado', 'https://www12.senado.leg.br/x')`,
  [materiaId, data, fato]))

beforeAll(async () => {
  db = await criarBanco()
  materiaId = await novaMateria()
}, 60_000)

describe('linha do tempo', () => {
  it('a redação inclui marcos numa matéria em produção', async () => {
    await marco('Lei 15.588 publicada')
    await marco('PL apresentado', '2026-12-07')
    const r = await como(db, 'editor', () => linhas(db, 'select fato, criado_por from public.linha_do_tempo order by data'))
    expect(r).toEqual([{ fato: 'PL apresentado', criado_por: EDITOR }, { fato: 'Lei 15.588 publicada', criado_por: EDITOR }])
  })

  it('o leitor não vê marcos de matéria que ainda não foi ao ar', async () => {
    expect(await como(db, 'anon', () => linhas(db, 'select fato from public.linha_do_tempo'))).toEqual([])
  })

  it('revisor lê, mas não escreve', async () => {
    expect(await como(db, 'revisor', () => linhas(db, 'select count(*)::int as n from public.linha_do_tempo'))).toEqual([{ n: 2 }])
    await expect(como(db, 'revisor', () => linhas(db,
      `insert into public.linha_do_tempo (materia_id, data, fato) values ($1, '2026-01-01', 'xyz')`, [materiaId]))).rejects.toThrow()
  })

  it('assistente de IA não vê nada', async () => {
    expect(await como(db, 'ia', () => linhas(db, 'select fato from public.linha_do_tempo'))).toEqual([])
  })

  it('recusa fonte sem https', async () => {
    await expect(como(db, 'editor', () => linhas(db,
      `insert into public.linha_do_tempo (materia_id, data, fato, fonte_url) values ($1, '2026-01-01', 'Fato', 'javascript:alert(1)')`, [materiaId]))).rejects.toThrow()
  })

  it('depois de publicada, o leitor vê os marcos sem saber quem os criou', async () => {
    await publicar(materiaId)
    const r = await como(db, 'anon', () => linhas(db, 'select fato from public.linha_do_tempo order by data'))
    expect(r).toEqual([{ fato: 'PL apresentado' }, { fato: 'Lei 15.588 publicada' }])
    await expect(como(db, 'anon', () => linhas(db, 'select criado_por from public.linha_do_tempo'))).rejects.toThrow(/permission denied/)
  })

  it('congela no ar: nem a redação altera ou apaga', async () => {
    await expect(marco('Depois do ar')).rejects.toThrow(/congelada/)
    await expect(como(db, 'editor', () => linhas(db, `update public.linha_do_tempo set fato = 'outro'`))).rejects.toThrow(/congelada/)
    await expect(como(db, 'editor', () => linhas(db, 'delete from public.linha_do_tempo'))).rejects.toThrow(/congelada/)
  })
})
