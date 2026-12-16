export interface TaxTerritorio { slug: string, nome: string }
export interface TaxFormato { numero: number, slug: string, nome: string, tarja: string | null }
export interface TaxTecnica { slug: string, nome: string }

/** Territórios, formatos e técnicas do banco (editáveis pelo admin em Taxonomias). */
export function useTaxonomias() {
  const territorios = useState<TaxTerritorio[]>('tax-territorios', () => [])
  const formatos = useState<TaxFormato[]>('tax-formatos', () => [])
  const tecnicas = useState<TaxTecnica[]>('tax-tecnicas', () => [])

  async function carregar(forcar = false) {
    if (territorios.value.length && !forcar) return
    const sb = useSupabase()
    const [t, f, c] = await Promise.all([
      sb.from('territorios').select('slug, nome').order('ordem'),
      sb.from('formatos').select('numero, slug, nome, tarja').order('numero'),
      sb.from('tecnicas').select('slug, nome').order('nome'),
    ])
    territorios.value = t.data ?? []
    formatos.value = f.data ?? []
    tecnicas.value = c.data ?? []
  }

  const nomeTerritorio = (slug: string | null | undefined) => territorios.value.find(t => t.slug === slug)?.nome ?? slug ?? ''
  const nomeFormato = (n: number | null | undefined) => formatos.value.find(f => f.numero === n)?.nome ?? ''
  const nomeTecnica = (slug: string | null | undefined) => tecnicas.value.find(t => t.slug === slug)?.nome ?? ''

  return { territorios, formatos, tecnicas, carregar, nomeTerritorio, nomeFormato, nomeTecnica }
}
