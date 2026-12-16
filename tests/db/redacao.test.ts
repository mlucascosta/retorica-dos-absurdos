import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas, USUARIOS } from './banco'

// M2: convites, perfis criados por convite, guarda de papel, configuração e painel.

let db: PGlite
const NOVA = '00000000-0000-4000-8000-0000000000c1'
const INTRUSO = '00000000-0000-4000-8000-0000000000c2'

beforeAll(async () => {
  db = await criarBanco()
}, 60_000)

describe('convites', () => {
  it('editor não convida', async () => {
    await expect(como(db, 'editor', () =>
      linhas(db, `select public.convidar('nova@exemplo.com', 'Nova Pessoa', 'editor')`),
    )).rejects.toThrow(/Só o admin convida/)
  })

  it('admin convida, normalizando o e-mail', async () => {
    await como(db, 'admin', () => linhas(db, `select public.convidar('  Nova@Exemplo.com ', 'Nova Pessoa', 'editor')`))
    const r = await como(db, 'admin', () => linhas(db, 'select email, papel, convidado_por from public.convites'))
    expect(r).toEqual([{ email: 'nova@exemplo.com', papel: 'editor', convidado_por: USUARIOS.admin }])
  })

  it('editor não lê convites', async () => {
    const r = await como(db, 'editor', () => linhas(db, 'select * from public.convites'))
    expect(r).toEqual([])
  })

  it('o hook recusa quem não foi convidado e aceita quem foi', async () => {
    const recusa = await linhas<{ r: { error?: { http_code: number } } }>(db,
      `select public.hook_antes_de_criar_usuario('{"user":{"email":"intruso@exemplo.com"}}'::jsonb) as r`)
    expect(recusa[0]!.r.error?.http_code).toBe(403)
    const aceita = await linhas<{ r: object }>(db,
      `select public.hook_antes_de_criar_usuario('{"user":{"email":"NOVA@exemplo.com"}}'::jsonb) as r`)
    expect(aceita[0]!.r).toEqual({})
  })

  it('ninguém chama o hook pela API', async () => {
    await expect(como(db, 'admin', () =>
      linhas(db, `select public.hook_antes_de_criar_usuario('{}'::jsonb)`),
    )).rejects.toThrow(/permission denied/)
  })

  it('o primeiro login do convidado cria o perfil com o papel do convite', async () => {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [NOVA, 'nova@exemplo.com'])
    const p = await linhas(db, 'select nome, papel, ativo from public.profiles where id = $1', [NOVA])
    expect(p).toEqual([{ nome: 'Nova Pessoa', papel: 'editor', ativo: true }])
    const c = await linhas(db, `select aceito_em is not null as aceito, perfil_id from public.convites where email = 'nova@exemplo.com'`)
    expect(c).toEqual([{ aceito: true, perfil_id: NOVA }])
  })

  it('conta sem convite não ganha perfil nem acesso', async () => {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [INTRUSO, 'intruso@exemplo.com'])
    const p = await linhas(db, 'select * from public.profiles where id = $1', [INTRUSO])
    expect(p).toEqual([])
  })

  it('não convida quem já tem acesso', async () => {
    await expect(como(db, 'admin', () =>
      linhas(db, `select public.convidar('nova@exemplo.com', 'De novo', 'admin')`),
    )).rejects.toThrow(/já tem acesso/)
  })

  it('cancela só convite pendente', async () => {
    await como(db, 'admin', () => linhas(db, `select public.convidar('outra@exemplo.com', 'Outra', 'revisor_externo')`))
    await como(db, 'admin', () => linhas(db, `select public.cancelar_convite('outra@exemplo.com')`))
    await expect(como(db, 'admin', () => linhas(db, `select public.cancelar_convite('nova@exemplo.com')`)))
      .rejects.toThrow(/não encontrado/)
  })

  it('convite rejeita e-mail inválido', async () => {
    await expect(como(db, 'admin', () =>
      linhas(db, `select public.convidar('sem-arroba', 'X', 'editor')`),
    )).rejects.toThrow(/check/)
  })
})

describe('papéis', () => {
  it('admin muda o papel de outra pessoa e o log registra', async () => {
    await como(db, 'admin', () => linhas(db, `update public.profiles set papel = 'admin' where id = $1`, [USUARIOS.editora2]))
    const log = await linhas(db, `select acao, motivo from public.log_editorial where entidade = 'perfil' and ref = $1`, [USUARIOS.editora2])
    expect(log).toEqual([{ acao: 'papel_alterado', motivo: 'editor → admin' }])
    await como(db, 'admin', () => linhas(db, `update public.profiles set papel = 'editor' where id = $1`, [USUARIOS.editora2]))
  })

  it('admin não se rebaixa nem se desativa', async () => {
    await expect(como(db, 'admin', () =>
      linhas(db, `update public.profiles set papel = 'editor' where id = $1`, [USUARIOS.admin]),
    )).rejects.toThrow(/próprio papel/)
    await expect(como(db, 'admin', () =>
      linhas(db, `update public.profiles set ativo = false where id = $1`, [USUARIOS.admin]),
    )).rejects.toThrow(/próprio papel/)
  })

  it('editor não muda papel de ninguém', async () => {
    const r = await como(db, 'editor', () =>
      linhas(db, `update public.profiles set papel = 'admin' where id = $1 returning id`, [USUARIOS.editor]))
    expect(r).toEqual([])
  })
})

describe('configuração', () => {
  it('redação lê; só admin altera, assinando', async () => {
    const r = await como(db, 'editor', () => linhas(db, 'select meta_estoque, meta_semana from public.configuracao'))
    expect(r).toEqual([{ meta_estoque: 10, meta_semana: 3 }])
    const nada = await como(db, 'editor', () => linhas(db, 'update public.configuracao set meta_semana = 5 returning id'))
    expect(nada).toEqual([])
    await expect(como(db, 'admin', () => linhas(db, 'update public.configuracao set meta_semana = 4'))).rejects.toThrow(/row-level security/)
    await como(db, 'admin', () => linhas(db, 'update public.configuracao set meta_semana = 4, atualizado_por = $1', [USUARIOS.admin]))
    const depois = await linhas(db, 'select meta_semana from public.configuracao')
    expect(depois).toEqual([{ meta_semana: 4 }])
  })

  it('revisor externo não lê', async () => {
    const r = await como(db, 'revisor', () => linhas(db, 'select * from public.configuracao'))
    expect(r).toEqual([])
  })
})

describe('painel', () => {
  it('resume a redação para quem é da redação', async () => {
    const r = await como(db, 'editor', () => linhas<{ r: Record<string, unknown> }>(db, 'select public.painel_resumo() as r'))
    const resumo = r[0]!.r
    expect(resumo).toMatchObject({ estoque_aprovado: 0, meta_estoque: 10, meta_semana: 4, em_revisao: 0 })
    expect(resumo.cadencia).toHaveLength(7)
  })

  it('fechado para revisor externo e anônimo', async () => {
    await expect(como(db, 'revisor', () => linhas(db, 'select public.painel_resumo()'))).rejects.toThrow(/Só a redação/)
    await expect(como(db, 'anon', () => linhas(db, 'select public.painel_resumo()'))).rejects.toThrow(/permission denied/)
  })
})

describe('passo 8: avaliação', () => {
  it('exige nota e matéria publicada', async () => {
    await expect(como(db, 'editor', () => linhas(db, `select public.avaliar_materia(999, '')`))).rejects.toThrow(/Registre o que funcionou/)
    await expect(como(db, 'editor', () => linhas(db, `select public.avaliar_materia(999, 'ok')`))).rejects.toThrow(/não encontrada/)
    await expect(como(db, 'revisor', () => linhas(db, `select public.avaliar_materia(999, 'ok')`))).rejects.toThrow(/Só a redação/)
  })
})

describe('anônimo', () => {
  it('não executa as funções do M2', async () => {
    for (const sql of [
      `select public.convidar('a@b.co', 'A', 'admin')`,
      `select public.cancelar_convite('a@b.co')`,
      `select public.avaliar_materia(1, 'x')`,
      `select public.painel_resumo()`,
    ]) {
      await expect(como(db, 'anon', () => linhas(db, sql))).rejects.toThrow(/permission denied/)
    }
  })
})
