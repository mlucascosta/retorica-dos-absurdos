import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas } from './banco'

// Dispensa do revisor externo: pessoa pública com prova arquivada, decisão do admin, registro público.

let db: PGlite
let materiaId: number
const EDITOR = '00000000-0000-4000-8000-00000000000e'
const JUSTIFICATIVA = 'Pessoas públicas (presidente e parlamentares) citadas só por falas registradas em vídeo e na imprensa, com fonte primária arquivada na pauta.'

async function preparar(pessoaPrivada = false) {
  const p = await como(db, 'editor', () => linhas<{ id: number }>(db,
    `insert into public.pautas (titulo, territorio, classificacao) values ('Lei nova', 'economia-e-consumo', 'atemporal') returning id`))
  const f = await como(db, 'editor', () => linhas<{ id: number }>(db,
    `insert into public.fontes (pauta_id, url, nome, tipo, confirmada_por_independente) values ($1, 'https://www.planalto.gov.br/lei', 'Lei', 'primaria', true) returning id`, [p[0]!.id]))
  await como(db, 'editor', () => linhas(db,
    `insert into public.arquivos_fonte (fonte_id, captura_path, captura_sha256, backup_ok, wayback_url) values ($1, 'x.png', repeat('a', 64), true, 'https://web.archive.org/web/1/https://www.planalto.gov.br/lei')`, [f[0]!.id]))
  await como(db, 'editor', () => linhas(db, 'select public.verificar_pauta($1)', [p[0]!.id]))
  const m = await como(db, 'editor', () => linhas<{ id: number }>(db, `
    insert into public.materias (pauta_id, slug, manchete, formato, territorio, categoria, autor_id, tecnica, alvo_descricao, alvo_identificavel, pessoa_identificavel,
      mov_realidade, mov_contradicao, mov_extrapolacao, mov_escalada, mov_arremate, corpo)
    values ($1, $2, 'Manchete', 8, 'economia-e-consumo', 'A', $3, 'contraste', 'Executivo', true, true, 'a', 'b', 'c', 'd', 'e', 'Corpo.') returning id`,
  [p[0]!.id, `lei-${pessoaPrivada ? 'b' : 'a'}`, EDITOR]))
  const id = m[0]!.id
  await como(db, 'editor', () => linhas(db, 'select public.enviar_para_revisao($1)', [id]))
  for (const tipo of ['factual', 'humoristica', 'responsabilidade', 'editorial']) {
    await como(db, 'editor', () => linhas(db,
      `insert into public.verificacoes (materia_id, versao, tipo, itens, ok, por) values ($1, 1, $2, '{}', true, $3)`, [id, tipo, EDITOR]))
  }
  await como(db, 'editor', () => linhas(db,
    `insert into public.matriz_risco (materia_id, versao, aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real, por)
     values ($1, 1, false, false, false, $2, 'nomeada', $3)`, [id, pessoaPrivada, EDITOR]))
  return id
}

beforeAll(async () => {
  db = await criarBanco()
  materiaId = await preparar()
}, 60_000)

describe('dispensa do revisor externo', () => {
  it('sem revisor nem dispensa, a aprovação é recusada', async () => {
    await expect(como(db, 'admin', () => linhas(db, 'select public.aprovar_materia($1)', [materiaId]))).rejects.toThrow(/Revisor externo obrigatório/)
  })

  it('editor não dispensa', async () => {
    await expect(como(db, 'editor', () => linhas(db, 'select public.dispensar_revisor($1, $2)', [materiaId, JUSTIFICATIVA]))).rejects.toThrow(/Só o admin/)
  })

  it('justificativa curta é recusada', async () => {
    await expect(como(db, 'admin', () => linhas(db, `select public.dispensar_revisor($1, 'é político')`, [materiaId]))).rejects.toThrow(/80 caracteres/)
  })

  it('não vale para pessoa privada', async () => {
    const outra = await preparar(true)
    await expect(como(db, 'admin', () => linhas(db, 'select public.dispensar_revisor($1, $2)', [outra, JUSTIFICATIVA]))).rejects.toThrow(/pessoas públicas/)
  })

  it('admin dispensa, aprova, publica, e o leitor vê a justificativa', async () => {
    await como(db, 'admin', () => linhas(db, 'select public.dispensar_revisor($1, $2)', [materiaId, JUSTIFICATIVA]))
    await como(db, 'admin', () => linhas(db, 'select public.aprovar_materia($1)', [materiaId]))
    expect(await como(db, 'anon', () => linhas(db, 'select justificativa from public.dispensa_publica($1)', [materiaId]))).toEqual([])
    await como(db, 'admin', () => linhas(db, 'select public.publicar_materia($1)', [materiaId]))
    const r = await como(db, 'anon', () => linhas(db, 'select justificativa from public.dispensa_publica($1)', [materiaId]))
    expect(r).toEqual([{ justificativa: JUSTIFICATIVA }])
    const log = await como(db, 'admin', () => linhas(db, `select acao from public.log_editorial where acao = 'revisor_dispensado'`))
    expect(log.length).toBe(1)
  })
})

describe('publicação agendada', () => {
  it('agenda, recusa quem não é admin e publica quando vence', async () => {
    const id = await como(db, 'editor', () => linhas<{ id: number }>(db, `
      insert into public.materias (slug, manchete, formato, territorio, categoria, autor_id, tecnica, alvo_descricao,
        mov_realidade, mov_contradicao, mov_extrapolacao, mov_escalada, mov_arremate, corpo)
      values ('agendada', 'Agendada', 1, 'economia-e-consumo', 'B', $1, 'eufemismo', 'X', 'a', 'b', 'c', 'd', 'e', 'Corpo.') returning id`, [EDITOR]))
      .then(r => r[0]!.id)
    await expect(como(db, 'admin', () => linhas(db, `select public.agendar_publicacao($1, now() + interval '1 hour')`, [id]))).rejects.toThrow(/aprovada/)
    await como(db, 'editor', () => linhas(db, 'select public.enviar_para_revisao($1)', [id]))
    for (const tipo of ['factual', 'humoristica', 'responsabilidade', 'editorial']) {
      await como(db, 'editor', () => linhas(db,
        `insert into public.verificacoes (materia_id, versao, tipo, itens, ok, por) values ($1, 1, $2, '{}', true, $3)`, [id, tipo, EDITOR]))
    }
    await como(db, 'editor', () => linhas(db,
      `insert into public.matriz_risco (materia_id, versao, aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real, por)
       values ($1, 1, false, false, false, false, 'ficticia', $2)`, [id, EDITOR]))
    await como(db, 'admin', () => linhas(db, 'select public.aprovar_materia($1)', [id]))
    await expect(como(db, 'editor', () => linhas(db, `select public.agendar_publicacao($1, now() + interval '1 hour')`, [id]))).rejects.toThrow(/Só o admin/)
    const q = await como(db, 'admin', () => linhas<{ q: string }>(db, 'select public.colocar_na_fila($1) as q', [id]))
    expect(new Date(q[0]!.q).getTime()).toBeGreaterThan(Date.now() - 60_000)
    expect(await linhas(db, 'select public.publicar_agendadas() as n')).toEqual([{ n: 0 }])
    await linhas(db, `update public.materias set agendada_para = now() - interval '1 minute' where id = $1`, [id])
    expect(await linhas(db, 'select public.publicar_agendadas() as n')).toEqual([{ n: 1 }])
    expect(await linhas(db, 'select status, agendada_para from public.materias where id = $1', [id])).toEqual([{ status: 'publicada', agendada_para: null }])
  })
})
