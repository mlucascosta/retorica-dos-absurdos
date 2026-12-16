<script setup lang="ts">
const { perfil, sair, ehAdmin, ehRevisor } = useSessao()
const route = useRoute()

interface Item { rotulo: string, icone: string, para: string, soAdmin?: boolean }
interface Grupo { nome: string, itens: Item[] }

// Itens dos marcos seguintes (ocorrências, jurídico, correções, alvos, mensagens,
// newsletter) só entram no menu quando as telas existirem.
const grupos = computed<Grupo[]>(() => {
  if (ehRevisor.value) {
    return [{ nome: 'Revisão externa', itens: [{ rotulo: 'Minhas revisões', icone: 'ion:shield-checkmark-outline', para: '/admin/revisao' }] }]
  }
  const todos: Grupo[] = [
    { nome: 'Redação', itens: [
      { rotulo: 'Painel', icone: 'ion:grid-outline', para: '/admin' },
      { rotulo: 'Banco de pautas', icone: 'ion:file-tray-stacked-outline', para: '/admin/pautas' },
      { rotulo: 'Matérias', icone: 'ion:newspaper-outline', para: '/admin/materias' },
      { rotulo: 'Fluxo editorial', icone: 'ion:git-branch-outline', para: '/admin/fluxo' },
      { rotulo: 'Sugestões da IA', icone: 'ion:sparkles-outline', para: '/admin/sugestoes' },
    ] },
    { nome: 'Segurança editorial', itens: [
      { rotulo: 'Log editorial', icone: 'ion:list-outline', para: '/admin/log' },
    ] },
    { nome: 'Sistema', itens: [
      { rotulo: 'Taxonomias', icone: 'ion:pricetags-outline', para: '/admin/taxonomias', soAdmin: true },
      { rotulo: 'Usuários e papéis', icone: 'ion:people-outline', para: '/admin/usuarios', soAdmin: true },
      { rotulo: 'Configurações', icone: 'ion:settings-outline', para: '/admin/config', soAdmin: true },
    ] },
  ]
  return todos.map(g => ({ ...g, itens: g.itens.filter(i => !i.soAdmin || ehAdmin.value) })).filter(g => g.itens.length)
})

function ativo(para: string) {
  return para === '/admin' ? route.path === '/admin' : route.path === para || route.path.startsWith(`${para}/`)
}

const iniciais = computed(() => (perfil.value?.nome ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase())
const menuAberto = ref(false)
watch(() => route.path, () => { menuAberto.value = false })

useHead({ titleTemplate: t => (t ? `${t} · Redação` : 'Redação · Retórica dos Absurdos') })
</script>

<template>
  <div class="min-h-dvh flex bg-base-200/40 text-base-content">
    <a href="#conteudo" class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 btn btn-sm">Pular para o conteúdo</a>

    <aside
      class="w-[248px] shrink-0 bg-base-100 border-r border-base-300 flex-col fixed inset-y-0 left-0 z-40 lg:static lg:flex"
      :class="menuAberto ? 'flex' : 'hidden'"
    >
      <div class="px-5 pt-4 pb-3 flex flex-col gap-1">
        <NuxtLink to="/admin" class="font-serif font-extrabold text-[19px] leading-tight no-underline text-base-content">
          Retórica <span class="italic font-semibold text-primary">dos</span> Absurdos
        </NuxtLink>
        <span class="font-mono text-[10px] tracking-widest text-base-content/70">REDAÇÃO · /admin</span>
      </div>
      <nav class="flex-1 px-3 flex flex-col gap-3 overflow-y-auto" aria-label="Painel">
        <div v-for="g in grupos" :key="g.nome" class="flex flex-col gap-0.5">
          <span class="px-3 py-1 text-[10px] font-bold tracking-[.16em] uppercase text-base-content/60">{{ g.nome }}</span>
          <NuxtLink
            v-for="it in g.itens"
            :key="it.para"
            :to="it.para"
            class="flex items-center gap-3 px-3 py-[6px] rounded-lg text-sm no-underline"
            :class="ativo(it.para) ? 'bg-base-200 font-semibold text-base-content' : 'text-base-content/85 hover:bg-base-200/60'"
            :aria-current="ativo(it.para) ? 'page' : undefined"
          >
            <Icon :name="it.icone" class="text-lg shrink-0" />
            <span class="flex-1">{{ it.rotulo }}</span>
          </NuxtLink>
        </div>
      </nav>
      <div v-if="perfil" class="m-3 p-2.5 rounded-box bg-base-200 flex gap-3 items-center">
        <div class="avatar avatar-placeholder">
          <div class="bg-neutral text-neutral-content w-9 rounded-full">
            <span class="text-xs font-bold">{{ iniciais }}</span>
          </div>
        </div>
        <div class="flex flex-col flex-1 min-w-0">
          <span class="text-sm font-semibold truncate">{{ perfil.nome }}</span>
          <span class="font-mono text-[10px] tracking-wider text-base-content/70 uppercase">{{ ROTULO_PAPEL[perfil.papel] }}</span>
        </div>
        <button class="btn btn-ghost btn-sm btn-circle" aria-label="Sair" title="Sair" @click="sair">
          <Icon name="ion:log-out-outline" class="text-lg" />
        </button>
      </div>
    </aside>

    <div v-if="menuAberto" class="fixed inset-0 bg-black/30 z-30 lg:hidden" aria-hidden="true" @click="menuAberto = false" />

    <div class="flex-1 min-w-0 flex flex-col">
      <header class="lg:hidden flex items-center gap-3 px-4 py-3 bg-base-100 border-b border-base-300">
        <button class="btn btn-ghost btn-sm btn-circle" aria-label="Abrir menu" :aria-expanded="menuAberto" @click="menuAberto = !menuAberto">
          <Icon name="ion:menu-outline" class="text-xl" />
        </button>
        <span class="font-serif font-extrabold">Redação</span>
      </header>
      <main id="conteudo" class="flex-1 w-full max-w-[1280px] mx-auto px-4 md:px-8 py-6 md:py-8">
        <slot />
      </main>
    </div>
  </div>
</template>
