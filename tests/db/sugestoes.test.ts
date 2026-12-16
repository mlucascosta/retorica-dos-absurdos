import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas, USUARIOS } from './banco'

// Regra 8: a IA sugere, a redação decide. A assistente não toca no fluxo.

let db: PGlite
let pautaId: number

beforeAll(async () => {
  db = await criarBanco()
  const p = await como(db, 'editor', () => linhas<{ id: number }>(db,
    `insert into public.pautas (titulo, territorio, classificacao) values ('Pauta fictícia', 'economia-e-consumo', 'atemporal') returning id`))
  pautaId = p[0]!.id
}, 60_000)

describe('assistente de IA', () => {
  it('não é redação', async () => {
    const r = await como(db, 'ia', () => linhas<{ r: boolean }>(db, 'select public.eh_redacao() as r'))
    expect(r[0]!.r).toBe(false)
  })

  it('lê pautas, mas não cria nem edita', async () => {
    const r = await como(db, 'ia', () => linhas(db, 'select id from public.pautas'))
    expect(r).toHaveLength(1)
    await expect(como(db, 'ia', () => linhas(db,
      `insert into public.pautas (titulo, territorio, classificacao) values ('X', 'economia-e-consumo', 'quente')`))).rejects.toThrow(/row-level security/)
    const nada = await como(db, 'ia', () => linhas(db, `update public.pautas set titulo = 'Y' returning id`))
    expect(nada).toEqual([])
  })

  it('não lê log, convites nem configuração', async () => {
    expect(await como(db, 'ia', () => linhas(db, 'select * from public.log_editorial'))).toEqual([])
    expect(await como(db, 'ia', () => linhas(db, 'select * from public.convites'))).toEqual([])
    expect(await como(db, 'ia', () => linhas(db, 'select * from public.configuracao'))).toEqual([])
  })

  it('não chama funções de transição', async () => {
    await expect(como(db, 'ia', () => linhas(db, 'select public.verificar_pauta($1)', [pautaId]))).rejects.toThrow(/Só a redação/)
    await expect(como(db, 'ia', () => linhas(db, 'select public.painel_resumo()'))).rejects.toThrow(/Só a redação/)
  })

  it('cria sugestão pendente assinada por ela, mesmo tentando forjar', async () => {
    await como(db, 'ia', () => linhas(db,
      `insert into public.sugestoes_ia (tipo, pauta_id, titulo, texto, modelo) values ('angulo', $1, 'Eufemismo', 'Tratar o erro com linguagem tranquilizadora crescente.', 'grok')`, [pautaId]))
    await expect(como(db, 'ia', () => linhas(db,
      `insert into public.sugestoes_ia (tipo, titulo, texto, status) values ('pauta', 'X', 'Y', 'aceita')`))).rejects.toThrow(/permission denied/)
    const r = await como(db, 'ia', () => linhas(db, 'select status, criada_por from public.sugestoes_ia'))
    expect(r).toEqual([{ status: 'pendente', criada_por: USUARIOS.ia }])
  })

  it('não decide a própria sugestão', async () => {
    await expect(como(db, 'ia', () => linhas(db, 'select public.decidir_sugestao(1, true)'))).rejects.toThrow(/Só a redação/)
  })

  it('editor não cria sugestão em nome da IA', async () => {
    await expect(como(db, 'editor', () => linhas(db,
      `insert into public.sugestoes_ia (tipo, titulo, texto) values ('pauta', 'X', 'Y')`))).rejects.toThrow(/row-level security/)
  })
})

describe('decisão da redação', () => {
  it('recusar exige motivo', async () => {
    await expect(como(db, 'editor', () => linhas(db, 'select public.decidir_sugestao(1, false)'))).rejects.toThrow(/diga por quê/)
  })

  it('aceita, registra no log e não decide de novo', async () => {
    await como(db, 'editor', () => linhas(db, 'select public.decidir_sugestao(1, true)'))
    const s = await como(db, 'editor', () => linhas(db, 'select status, decidida_por from public.sugestoes_ia where id = 1'))
    expect(s).toEqual([{ status: 'aceita', decidida_por: USUARIOS.editor }])
    const log = await linhas(db, `select acao from public.log_editorial where entidade = 'sugestao_ia'`)
    expect(log).toEqual([{ acao: 'sugestao_aceita' }])
    await expect(como(db, 'editor', () => linhas(db, 'select public.decidir_sugestao(1, true)'))).rejects.toThrow(/já decidida/)
  })

  it('revisor externo não vê sugestões', async () => {
    expect(await como(db, 'revisor', () => linhas(db, 'select * from public.sugestoes_ia'))).toEqual([])
  })
})
