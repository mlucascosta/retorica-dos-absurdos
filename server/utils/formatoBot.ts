import { sanitizarHtmlEspecial } from './html'

/** Confere se o HTML entregue pelo bot passa inteiro pelo filtro do site; devolve os problemas encontrados. */
const textoPuro = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, '').replace(/\s+/g, '')
const conta = (h: string, re: RegExp) => (h.match(re) ?? []).length

export function conferirFormato(html: string): string[] {
  const limpo = sanitizarHtmlEspecial(html) ?? ''
  const problemas: string[] = []
  if (/<h1[\s>]/i.test(html)) problemas.push('Não use <h1>: o título da página é a manchete.')
  if (textoPuro(limpo) !== textoPuro(html)) problemas.push('O filtro removeria parte do texto (tag ou atributo fora da lista, script, style, svg ou evento on*).')
  if (conta(limpo, /<img/gi) < conta(html, /<img/gi)) problemas.push('Imagem fora do Wikimedia Commons (upload.wikimedia.org) seria removida.')
  if (conta(limpo, /<iframe/gi) < conta(html, /<iframe/gi)) problemas.push('Iframe que não é do YouTube seria removido.')
  return problemas
}

