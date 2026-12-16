<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', soAdmin: true })
useSeoMeta({ title: 'Usuários e papéis' })

interface Perfil { id: string, nome: string, papel: Papel, ativo: boolean, criado_em: string }
interface Convite { email: string, nome: string, papel: Papel, convidado_em: string, aceito_em: string | null }

const { perfil: eu } = useSessao()
const perfis = ref<Perfil[]>([])
const convites = ref<Convite[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)
const papeis = Object.keys(ROTULO_PAPEL) as Papel[]

async function buscar() {
  const sb = useSupabase()
  const [p, c] = await Promise.all([
    sb.from('profiles').select('id, nome, papel, ativo, criado_em').order('nome'),
    sb.from('convites').select('email, nome, papel, convidado_em, aceito_em').is('aceito_em', null).order('convidado_em', { ascending: false }),
  ])
  if (p.error) throw p.error
  perfis.value = p.data ?? []
  convites.value = c.data ?? []
}

onMounted(async () => {
  try {
    await buscar()
  }
  catch (e) {
    falha.value = mensagemDeErro(e)
  }
  finally {
    carregando.value = false
  }
})

const novo = reactive({ email: '', nome: '', papel: 'editor' as Papel })
async function convidar() {
  const sb = useSupabase()
  const { error } = await sb.rpc('convidar', { p_email: novo.email, p_nome: novo.nome, p_papel: novo.papel })
  if (error) return erro(error)
  // Dispara o link mágico para a pessoa convidada. Sem service_role: é o mesmo pedido da tela de login.
  const envio = await sb.auth.signInWithOtp({
    email: novo.email.trim().toLowerCase(),
    options: { emailRedirectTo: `${window.location.origin}/admin/login`, shouldCreateUser: true },
  })
  if (envio.error) {
    await dialogo({ icon: 'info', title: 'Convite registrado', text: `O e-mail não saiu agora (${envio.error.message}). Peça para a pessoa abrir ${window.location.origin}/admin/login e pedir o link.` })
  }
  else {
    await avisar('Convite enviado por e-mail')
  }
  Object.assign(novo, { email: '', nome: '', papel: 'editor' })
  await buscar()
}

async function cancelar(c: Convite) {
  if (!await confirmar('Cancelar convite?', c.email, 'Cancelar convite', true)) return
  const { error } = await useSupabase().rpc('cancelar_convite', { p_email: c.email })
  if (error) return erro(error)
  await buscar()
}

async function mudar(p: Perfil, campos: Partial<Pick<Perfil, 'papel' | 'ativo'>>) {
  const texto = campos.papel ? `${p.nome} passa a ser ${ROTULO_PAPEL[campos.papel]}.` : campos.ativo ? `${p.nome} volta a acessar a redação.` : `${p.nome} perde o acesso imediatamente.`
  if (!await confirmar('Confirmar mudança?', texto, 'Confirmar', campos.ativo === false)) {
    await buscar()
    return
  }
  const { error } = await useSupabase().from('profiles').update(campos).eq('id', p.id)
  if (error) await erro(error)
  await buscar()
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Usuários e papéis" subtitulo="Sem cadastro público: só entra quem a direção convida. A IA assistente tem papel próprio e só grava sugestões." />
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div class="grid xl:grid-cols-[1fr_360px] gap-6">
        <div class="overflow-x-auto rounded-box border border-base-300 bg-base-100">
          <table class="table">
            <thead><tr><th>Nome</th><th>Papel</th><th>Acesso</th></tr></thead>
            <tbody>
              <tr v-for="p in perfis" :key="p.id">
                <td>{{ p.nome }} <span v-if="p.id === eu?.id" class="badge badge-ghost badge-xs">você</span></td>
                <td>
                  <select :value="p.papel" class="select select-sm" :disabled="p.id === eu?.id" :aria-label="`Papel de ${p.nome}`" @change="mudar(p, { papel: ($event.target as HTMLSelectElement).value as Papel })">
                    <option v-for="r in papeis" :key="r" :value="r">{{ ROTULO_PAPEL[r] }}</option>
                  </select>
                </td>
                <td>
                  <input type="checkbox" class="toggle toggle-sm toggle-success" :checked="p.ativo" :disabled="p.id === eu?.id" :aria-label="`Acesso de ${p.nome}`" @change="mudar(p, { ativo: ($event.target as HTMLInputElement).checked })">
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="flex flex-col gap-6">
          <form class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-3" @submit.prevent="convidar">
            <h2 class="font-serif font-extrabold text-lg m-0">Convidar para a redação</h2>
            <input v-model="novo.nome" required class="input input-sm w-full" placeholder="Nome" aria-label="Nome">
            <input v-model="novo.email" required type="email" class="input input-sm w-full" placeholder="email@exemplo.com" aria-label="E-mail">
            <select v-model="novo.papel" class="select select-sm w-full" aria-label="Papel">
              <option v-for="r in papeis" :key="r" :value="r">{{ ROTULO_PAPEL[r] }}</option>
            </select>
            <button class="btn btn-sm btn-primary">Enviar convite</button>
          </form>

          <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
            <h2 class="font-serif font-extrabold text-lg m-0">Convites pendentes</h2>
            <p v-if="!convites.length" class="text-sm text-base-content/70 m-0">Nenhum.</p>
            <div v-for="c in convites" :key="c.email" class="flex items-center gap-2 text-sm">
              <div class="flex-1 min-w-0">
                <div class="truncate">{{ c.nome }} · {{ ROTULO_PAPEL[c.papel] }}</div>
                <div class="text-xs text-base-content/70 truncate">{{ c.email }}</div>
              </div>
              <button class="btn btn-xs btn-ghost" @click="cancelar(c)">Cancelar</button>
            </div>
          </section>
        </div>
      </div>
    </AdminCarregando>
  </div>
</template>
