import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { como, criarBanco, linhas, USUARIOS } from './banco'

// Bot publicador: token próprio (hash), chave liga/desliga, limite diário e travas da matriz de risco.

let db: PGlite
let token: string
const HTML = `<p>${'Texto da matéria com fonte. '.repeat(20)}</p>`
const dados = (extra: Record<string, unknown> = {}) => ({
  slug: `bot-${Math.random().toString(36).slice(2, 8)}`,
  manchete: 'Manchete de teste do bot publicador',
  subtitulo: 'Subtítulo',
  corpo: 'Texto corrido.',
  corpo_html: HTML,
  formato: 8,
  territorio: 'economia-e-consumo',
  categoria: 'A',
  alvo_identificavel: true,
  pessoa_identificavel: true,
  matriz: { pessoa_privada: false, vitimas_identificaveis: false, menores_ou_familiares: false, aparencia_fisica: false, instituicao_real: 'nomeada' },
  fontes: [
    { url: 'https://www.planalto.gov.br/lei', nome: 'Lei no Planalto', tipo: 'primaria' },
    { url: 'https://g1.globo.com/x', nome: 'g1', tipo: 'secundaria' },
  ],
  ...extra,
})
const publicar = (d: unknown, t = token) => como(db, 'anon', () => linhas<{ r: { id: number, slug: string } }>(db,
  'select public.bot_publicar($1, $2) as r', [t, JSON.stringify(d)]))

beforeAll(async () => {
  db = await criarBanco()
  const r = await como(db, 'admin', () => linhas<{ t: string }>(db, 'select public.gerar_token_bot() as t'))
  token = r[0]!.t
}, 60_000)

describe('bot publicador', () => {
  it('só o admin gera token; o hash não é legível', async () => {
    expect(token).toMatch(/^rda_[0-9a-f]{64}$/)
    await expect(como(db, 'editor', () => linhas(db, 'select public.gerar_token_bot()'))).rejects.toThrow(/Só o admin/)
    await expect(como(db, 'admin', () => linhas(db, 'select * from public.bot_credenciais'))).rejects.toThrow(/permission denied/)
    await expect(como(db, 'anon', () => linhas(db, 'select * from public.bot_credenciais'))).rejects.toThrow(/permission denied/)
  })

  it('desligado por padrão', async () => {
    await expect(publicar(dados())).rejects.toThrow(/desligada/)
  })

  it('publica com assinatura, marca de IA, pauta, fontes e log', async () => {
    await como(db, 'admin', () => linhas(db, `update public.configuracao set bot_publica = true, bot_limite_diario = 2, atualizado_por = '${USUARIOS.admin}'`))
    const r = (await publicar(dados()))[0]!.r
    const m = await linhas<{ status: string, assinatura: string, por_ia: boolean, autor_id: string, pauta_id: number, publicada_em: string }>(db,
      'select status, assinatura, por_ia, autor_id, pauta_id, publicada_em from public.materias where id = $1', [r.id])
    expect(m[0]).toMatchObject({ status: 'publicada', assinatura: 'Benjamin A. Rolla', por_ia: true, autor_id: USUARIOS.admin })
    expect(m[0]!.publicada_em).toBeTruthy()
    expect((await linhas(db, 'select 1 from public.fontes where pauta_id = $1', [m[0]!.pauta_id])).length).toBe(2)
    const log = await linhas<{ acao: string, por: string | null }>(db, `select acao, por from public.log_editorial where ref = $1 order by numero`, [String(r.id)])
    expect(log.map(l => l.acao)).toContain('publicada_pelo_bot')
    expect(await linhas(db, 'select public.verificar_log() as quebra')).toEqual([{ quebra: null }])
  })

  it('token errado ou revogado não publica', async () => {
    await expect(publicar(dados(), 'rda_' + '0'.repeat(64))).rejects.toThrow(/Token do bot inválido/)
  })

  it.each([
    ['pessoa_privada', /Pessoa privada/],
    ['vitimas_identificaveis', /Vítimas/],
    ['menores_ou_familiares', /Menores/],
    ['aparencia_fisica', /aparência/],
  ])('trava da matriz: %s', async (campo, erro) => {
    const d = dados()
    ;(d.matriz as Record<string, unknown>)[campo] = true
    await expect(publicar(d)).rejects.toThrow(erro)
  })

  it('exige duas fontes e não aceita só rede social', async () => {
    await expect(publicar(dados({ fontes: [{ url: 'https://x.com/a', nome: 'post', tipo: 'rede_social' }] }))).rejects.toThrow(/de 2 a 40 fontes/)
    await expect(publicar(dados({ fontes: [
      { url: 'https://x.com/a', nome: 'post', tipo: 'rede_social' }, { url: 'https://x.com/b', nome: 'post 2', tipo: 'rede_social' },
    ] }))).rejects.toThrow(/única prova/)
    await expect(publicar(dados({ fontes: [
      { url: 'http://inseguro.com', nome: 'a', tipo: 'primaria' }, { url: 'https://b.com', nome: 'b', tipo: 'primaria' },
    ] }))).rejects.toThrow(/https/)
  })

  it('respeita o limite diário', async () => {
    await publicar(dados())
    await expect(publicar(dados())).rejects.toThrow(/Limite diário do bot atingido \(2 de 2\)/)
  })

  it('revogar invalida o token na hora', async () => {
    await como(db, 'admin', () => linhas(db, `update public.configuracao set bot_limite_diario = 10, atualizado_por = '${USUARIOS.admin}'`))
    await como(db, 'admin', () => linhas(db, 'select public.revogar_token_bot()'))
    await expect(publicar(dados())).rejects.toThrow(/Token do bot inválido/)
  })
})

describe('pareamento do bot', () => {
  it('bot pede com o hash, admin aprova conferindo a impressão, e o token passa a valer', async () => {
    await como(db, 'admin', () => linhas(db, `update public.configuracao set bot_publica = true, bot_limite_diario = 10, atualizado_por = '${USUARIOS.admin}'`))
    const segredo = 'rda_' + 'ab'.repeat(32)
    const hash = (await linhas<{ h: string }>(db, `select encode(sha256(convert_to($1, 'UTF8')), 'hex') as h`, [segredo]))[0]!.h
    const imp = (await como(db, 'anon', () => linhas<{ i: string }>(db, 'select public.bot_solicitar_pareamento($1) as i', [hash])))[0]!.i
    expect(imp).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/)
    await expect(como(db, 'anon', () => linhas(db, 'select * from public.bot_pedidos'))).rejects.toThrow(/permission denied/)
    const ped = (await como(db, 'admin', () => linhas<{ p: { id: number, impressao: string } }>(db, 'select public.bot_pedido_pendente() as p')))[0]!.p
    expect(ped.impressao).toBe(imp)
    await expect(como(db, 'editor', () => linhas(db, 'select public.aprovar_pareamento_bot($1, $2)', [ped.id, imp]))).rejects.toThrow(/Só o admin/)
    await expect(como(db, 'admin', () => linhas(db, 'select public.aprovar_pareamento_bot($1, $2)', [ped.id, '0000-0000']))).rejects.toThrow(/não confere/)
    await como(db, 'admin', () => linhas(db, 'select public.aprovar_pareamento_bot($1, $2)', [ped.id, imp.toLowerCase()]))
    const r = (await publicar(dados(), segredo))[0]!.r
    expect(r.slug).toMatch(/^bot-/)
  })

  it('hash inválido é recusado', async () => {
    await expect(como(db, 'anon', () => linhas(db, 'select public.bot_solicitar_pareamento($1)', ['xyz']))).rejects.toThrow(/SHA-256/)
  })
})
