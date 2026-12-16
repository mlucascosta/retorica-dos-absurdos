import type { Papel } from '~/utils/fluxo'

export interface Perfil {
  id: string
  nome: string
  papel: Papel
  ativo: boolean
}

/** Sessão e perfil de quem está no painel. Estado compartilhado entre as páginas. */
export function useSessao() {
  const perfil = useState<Perfil | null>('sessao-perfil', () => null)
  const email = useState<string | null>('sessao-email', () => null)
  const carregado = useState<boolean>('sessao-carregada', () => false)

  async function carregar(forcar = false) {
    if (carregado.value && !forcar) return perfil.value
    const sb = useSupabase()
    const { data } = await sb.auth.getSession()
    const usuario = data.session?.user ?? null
    email.value = usuario?.email ?? null
    if (!usuario) {
      perfil.value = null
    }
    else {
      const { data: p } = await sb.from('profiles').select('id, nome, papel, ativo').eq('id', usuario.id).maybeSingle()
      perfil.value = p && p.ativo ? p : null
    }
    carregado.value = true
    return perfil.value
  }

  async function sair() {
    await useSupabase().auth.signOut()
    perfil.value = null
    email.value = null
    carregado.value = false
    await navigateTo('/admin/login')
  }

  const ehAdmin = computed(() => perfil.value?.papel === 'admin')
  const ehRedacao = computed(() => perfil.value?.papel === 'admin' || perfil.value?.papel === 'editor')
  const ehRevisor = computed(() => perfil.value?.papel === 'revisor_externo')

  return { perfil, email, carregado, carregar, sair, ehAdmin, ehRedacao, ehRevisor }
}
