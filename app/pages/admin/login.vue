<script setup lang="ts">
definePageMeta({ layout: false })
useSeoMeta({ title: 'Entrar na redação', robots: 'noindex, nofollow' })

const route = useRoute()
const { carregar } = useSessao()
const email = ref('')
const estado = ref<'pronto' | 'enviando' | 'enviado' | 'entrando'>('entrando')
const falha = ref('')

const voltar = computed(() => {
  const v = route.query.voltar
  return typeof v === 'string' && v.startsWith('/admin') ? v : '/admin'
})

async function seguir() {
  const perfil = await carregar(true)
  if (perfil) return navigateTo(perfil.papel === 'revisor_externo' ? '/admin/revisao' : voltar.value)
  const { data } = await useSupabase().auth.getSession()
  if (data.session) {
    falha.value = 'Sua conta não tem acesso à redação, ou o acesso foi desativado. Fale com a direção editorial.'
    await useSupabase().auth.signOut()
  }
  estado.value = 'pronto'
}

onMounted(async () => {
  // O cliente lê o token do link mágico na URL ao iniciar; depois disso, a sessão existe.
  const sb = useSupabase()
  const hash = new URLSearchParams(window.location.hash.slice(1))
  if (hash.get('error_description')) falha.value = 'O link expirou ou já foi usado. Peça outro.'
  sb.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_IN') seguir()
  })
  await seguir()
})

async function enviar() {
  falha.value = ''
  estado.value = 'enviando'
  const { error } = await useSupabase().auth.signInWithOtp({
    email: email.value.trim().toLowerCase(),
    options: { emailRedirectTo: `${window.location.origin}/admin/login` },
  })
  if (error) {
    // Não revela se o e-mail tem convite: mesma mensagem para tudo que não é limite de envio.
    falha.value = /rate|limit/i.test(error.message)
      ? 'Muitos pedidos seguidos. Espere alguns minutos e tente de novo.'
      : 'Não foi possível enviar o link. Confira o e-mail ou fale com a direção editorial.'
    estado.value = 'pronto'
    return
  }
  estado.value = 'enviado'
}
</script>

<template>
  <div class="min-h-dvh grid lg:grid-cols-2 bg-base-100 text-base-content" data-theme="retorica">
    <section class="hidden lg:flex flex-col justify-between bg-neutral text-neutral-content p-12">
      <span class="font-serif font-extrabold text-[28px] leading-none">Retórica <span class="italic font-semibold text-primary">dos</span> Absurdos</span>
      <div class="flex flex-col gap-3">
        <p class="font-serif font-extrabold text-5xl leading-tight m-0">A IA rascunha.<br>O humano decide.</p>
        <p class="font-mono text-xs tracking-widest text-neutral-content/70 m-0">REGRA 8 DO MANUAL EDITORIAL</p>
      </div>
      <span class="text-sm text-neutral-content/70">Acesso restrito à redação</span>
    </section>

    <section class="flex items-center justify-center p-6">
      <div class="w-full max-w-sm flex flex-col gap-6">
        <div class="flex flex-col gap-2">
          <h1 class="font-serif font-extrabold text-3xl m-0">Entrar na redação</h1>
          <p class="text-base-content/75 m-0">Enviamos um link de acesso para o seu e-mail cadastrado. Sem senha.</p>
        </div>

        <div v-if="estado === 'entrando'" class="flex items-center gap-3 text-base-content/75">
          <span class="loading loading-spinner loading-sm" /> Conferindo acesso…
        </div>

        <div v-else-if="estado === 'enviado'" role="status" class="alert alert-success">
          <span>Se o e-mail tiver convite, o link chega em instantes. Abra-o neste ou em outro aparelho.</span>
        </div>

        <form v-else class="flex flex-col gap-4" @submit.prevent="enviar">
          <label class="flex flex-col gap-1.5">
            <span class="text-sm font-semibold">E-mail</span>
            <input v-model="email" type="email" required autocomplete="email" class="input w-full" placeholder="voce@exemplo.com">
          </label>
          <button class="btn btn-primary" :disabled="estado === 'enviando'">
            <span v-if="estado === 'enviando'" class="loading loading-spinner loading-xs" />
            Enviar link de acesso
          </button>
        </form>

        <p v-if="falha" role="alert" class="text-sm text-error m-0">{{ falha }}</p>
        <p class="text-xs text-base-content/70 m-0">Sem cadastro público. Novos membros entram por convite da direção editorial.</p>
      </div>
    </section>
  </div>
</template>
