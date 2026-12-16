import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas } from './banco'

// M3: o que o leitor anônimo vê. Monta uma matéria publicada passando por todo o fluxo.

let db: PGlite
let materiaId: number

async function publicarMateria() {
  const p = await como(db, 'editor', () => linhas<{ id: number }>(db,
    `insert into public.pautas (titulo, territorio, classificacao) values ('Banco fictício', 'economia-e-consumo', 'atemporal') returning id`))
  const pautaId = p[0]!.id
  const f = await como(db, 'editor', () => linhas<{ id: number }>(db,
    `insert into public.fontes (pauta_id, url, nome, tipo, confirmada_por_independente) values ($1, 'https://exemplo.gov.br/comunicado', 'Comunicado oficial', 'primaria', true) returning id`, [pautaId]))
  await como(db, 'editor', () => linhas(db,
    `insert into public.fontes (pauta_id, url, nome, tipo, confirmada_por_independente) values ($1, 'https://exemplo.com/rascunho', 'Fonte não confirmada', 'secundaria', false)`, [pautaId]))
  await como(db, 'editor', () => linhas(db,
    `insert into public.arquivos_fonte (fonte_id, captura_path, captura_sha256, backup_ok, wayback_url) values ($1, 'x.png', repeat('a', 64), true, 'https://web.archive.org/web/1/https://exemplo.gov.br/comunicado')`, [f[0]!.id]))
  await como(db, 'editor', () => linhas(db, 'select public.verificar_pauta($1)', [pautaId]))
  const m = await como(db, 'editor', () => linhas<{ id: number }>(db, `
    insert into public.materias (pauta_id, slug, manchete, formato, territorio, categoria, autor_id, tecnica, alvo_descricao,
      mov_realidade, mov_contradicao, mov_extrapolacao, mov_escalada, mov_arremate, corpo, ponto_de_partida)
    values ($1, 'banco-ficticio', 'Banco fictício chama erro de ajuste', 1, 'economia-e-consumo', 'B', '00000000-0000-4000-8000-00000000000e',
      'eufemismo', 'Banco fictício', 'a', 'b', 'c', 'd', 'e', 'Corpo.', 'Fato: o comunicado. Sátira: o resto.') returning id`, [pautaId]))
  materiaId = m[0]!.id
  await como(db, 'editor', () => linhas(db, 'select public.enviar_para_revisao($1)', [materiaId]))
  for (const tipo of ['factual', 'humoristica', 'responsabilidade', 'editorial']) {
    await como(db, 'editor', () => linhas(db,
      `insert into public.verificacoes (materia_id, versao, tipo, itens, ok, por) values ($1, 1, $2, '{}', true, '00000000-0000-4000-8000-00000000000e')`, [materiaId, tipo]))
  }
  await como(db, 'editor', () => linhas(db,
    `insert into public.matriz_risco (materia_id, versao, aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real, por)
     values ($1, 1, false, false, false, false, 'ficticia', '00000000-0000-4000-8000-00000000000e')`, [materiaId]))
  await como(db, 'admin', () => linhas(db, 'select public.aprovar_materia($1)', [materiaId]))
  await como(db, 'admin', () => linhas(db, 'select public.publicar_materia($1)', [materiaId]))
}

beforeAll(async () => {
  db = await criarBanco()
  await publicarMateria()
}, 60_000)

describe('leitor anônimo', () => {
  it('vê o ponto de partida da matéria publicada', async () => {
    const r = await como(db, 'anon', () => linhas(db, 'select slug, ponto_de_partida from public.materias'))
    expect(r).toEqual([{ slug: 'banco-ficticio', ponto_de_partida: 'Fato: o comunicado. Sátira: o resto.' }])
  })

  it('não vê fontes de matéria Categoria B', async () => {
    const r = await como(db, 'anon', () => linhas(db, 'select * from public.fontes_publicas($1)', [materiaId]))
    expect(r).toEqual([])
  })

  it('continua vendo a matéria depois da avaliação (passo 8)', async () => {
    await como(db, 'editor', () => linhas(db, `select public.avaliar_materia($1, 'Leitura boa, ninguém confundiu.')`, [materiaId]))
    const r = await como(db, 'anon', () => linhas(db, 'select status from public.materias'))
    expect(r).toEqual([{ status: 'avaliada' }])
  })

  it('não vê quem fez a correção', async () => {
    await expect(como(db, 'anon', () => linhas(db, 'select por from public.correcoes'))).rejects.toThrow(/permission denied/)
    const r = await como(db, 'anon', () => linhas(db, 'select id, tipo, antes, depois from public.correcoes'))
    expect(r).toEqual([])
  })

  it('não vê matéria retirada', async () => {
    await como(db, 'admin', () => linhas(db, `select public.retirar_materia($1, 'teste')`, [materiaId]))
    const r = await como(db, 'anon', () => linhas(db, 'select slug from public.materias'))
    expect(r).toEqual([])
  })
})

describe('fontes públicas de Categoria A', () => {
  it('mostra só fontes confirmadas de matéria A no ar', async () => {
    const p = await como(db, 'editor', () => linhas<{ id: number }>(db, 'select pauta_id as id from public.materias where id = $1', [materiaId]))
    const m = await como(db, 'editor', () => linhas<{ id: number }>(db, `
      insert into public.materias (pauta_id, slug, manchete, formato, territorio, categoria, autor_id, tecnica, alvo_descricao,
        mov_realidade, mov_contradicao, mov_extrapolacao, mov_escalada, mov_arremate)
      values ($1, 'banco-a', 'Banco A', 1, 'economia-e-consumo', 'A', '00000000-0000-4000-8000-00000000000e', 'eufemismo', 'Banco', 'a', 'b', 'c', 'd', 'e') returning id`, [p[0]!.id]))
    const id = m[0]!.id
    // Ainda não publicada: nada.
    expect(await como(db, 'anon', () => linhas(db, 'select * from public.fontes_publicas($1)', [id]))).toEqual([])
    await db.exec(`select public.abrir_transicao(); update public.materias set status = 'publicada', publicada_em = now() where id = ${id}; select public.fechar_transicao();`)
    const r = await como(db, 'anon', () => linhas<{ nome: string, wayback_url: string }>(db, 'select nome, wayback_url from public.fontes_publicas($1)', [id]))
    expect(r).toEqual([{ nome: 'Comunicado oficial', wayback_url: 'https://web.archive.org/web/1/https://exemplo.gov.br/comunicado' }])
  })

  it('ponto de partida editado gera versão nova', async () => {
    const antes = await linhas<{ versao: number }>(db, `select versao from public.materias where slug = 'banco-a'`)
    await db.exec(`select public.abrir_transicao(); update public.materias set status = 'rascunho' where slug = 'banco-a'; select public.fechar_transicao();`)
    await como(db, 'editor', () => linhas(db, `update public.materias set ponto_de_partida = 'Novo' where slug = 'banco-a'`))
    const depois = await linhas<{ versao: number }>(db, `select versao from public.materias where slug = 'banco-a'`)
    expect(depois[0]!.versao).toBe(antes[0]!.versao + 1)
  })
})

describe('matéria retirada', () => {
  it('o endereço informa a data, sem devolver a manchete', async () => {
    const r = await como(db, 'anon', () => linhas<{ em: string | null }>(db, `select public.retirada_publica('banco-ficticio') as em`))
    expect(r[0]!.em).not.toBeNull()
    const nada = await como(db, 'anon', () => linhas<{ em: string | null }>(db, `select public.retirada_publica('nao-existe') as em`))
    expect(nada[0]!.em).toBeNull()
  })
})
