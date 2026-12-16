<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Banco de pautas' })

interface Linha {
  id: number
  titulo: string
  territorio: string
  classificacao: Classificacao
  status: StatusPauta
  prazo: string | null
  criado_em: string
  responsavel: { nome: string } | null
  fontes: { id: number, tipo: string, confirmada_por_independente: boolean }[]
}

const route = useRoute()
const { perfil } = useSessao()
const { territorios, carregar: carregarTax, nomeTerritorio } = useTaxonomias()
const pautas = ref<Linha[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)

const filtroClasse = ref<Classificacao | 'todas'>('todas')
const filtroTerritorio = ref('')
const filtroStatus = ref<'abertas' | StatusPauta>('abertas')

const visiveis = computed(() => pautas.value.filter(p =>
  (filtroClasse.value === 'todas' || p.classificacao === filtroClasse.value)
  && (!filtroTerritorio.value || p.territorio === filtroTerritorio.value)
  && (filtroStatus.value === 'abertas' ? ['garimpo', 'verificada'].includes(p.status) : p.status === filtroStatus.value),
))

function contar(c: Classificacao) {
  return pautas.value.filter(p => p.classificacao === c && ['garimpo', 'verificada'].includes(p.status)).length
}

const COR_CLASSE: Record<Classificacao, string> = { quente: 'badge-primary', recorrente: 'badge-accent', atemporal: 'badge-secondary', sazonal: 'badge-info' }

function quando(iso: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso))
}

async function buscar() {
  const { data, error } = await useSupabase()
    .from('pautas')
    .select('id, titulo, territorio, classificacao, status, prazo, criado_em, responsavel:profiles!pautas_responsavel_fkey(nome), fontes(id, tipo, confirmada_por_independente)')
    .order('criado_em', { ascending: false })
    .limit(500)
  if (error) throw error
  pautas.value = (data ?? []) as unknown as Linha[]
}

// Nova pauta ----------------------------------------------------------------------
const dialogo = ref<HTMLDialogElement | null>(null)
const nova = reactive({ titulo: '', territorio: '', classificacao: 'atemporal' as Classificacao })
const salvando = ref(false)

function abrirNova() {
  nova.titulo = ''
  nova.territorio = territorios.value[0]?.slug ?? ''
  nova.classificacao = 'atemporal'
  dialogo.value?.showModal()
}

async function criar() {
  salvando.value = true
  try {
    const { data, error } = await useSupabase()
      .from('pautas')
      .insert({ titulo: nova.titulo.trim(), territorio: nova.territorio, classificacao: nova.classificacao, responsavel: perfil.value?.id })
      .select('id')
      .single()
    if (error) throw error
    dialogo.value?.close()
    await navigateTo(`/admin/pautas/${data.id}`)
  }
  catch (e) {
    await erro(e)
  }
  finally {
    salvando.value = false
  }
}

onMounted(async () => {
  try {
    await Promise.all([carregarTax(), buscar()])
    if (route.query.nova) abrirNova()
  }
  catch (e) {
    falha.value = mensagemDeErro(e)
  }
  finally {
    carregando.value = false
  }
})
</script>

<template>
  <div>
    <AdminCabecalho titulo="Banco de pautas" :contagem="visiveis.length">
      <NuxtLink to="/admin/sugestoes?tipo=pauta" class="btn btn-sm btn-ghost">Sugestões da IA</NuxtLink>
      <button class="btn btn-sm btn-primary" @click="abrirNova">Nova pauta</button>
    </AdminCabecalho>

    <div class="flex flex-wrap gap-2 items-center mb-4">
      <div role="tablist" class="tabs tabs-box tabs-sm">
        <button role="tab" class="tab" :class="{ 'tab-active': filtroClasse === 'todas' }" @click="filtroClasse = 'todas'">Todas</button>
        <button
          v-for="(rotulo, c) in ROTULO_CLASSIFICACAO"
          :key="c"
          role="tab"
          class="tab"
          :class="{ 'tab-active': filtroClasse === c }"
          @click="filtroClasse = c"
        >
          {{ rotulo }} · {{ contar(c) }}
        </button>
      </div>
      <select v-model="filtroTerritorio" class="select select-sm w-auto" aria-label="Território">
        <option value="">Todos os territórios</option>
        <option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
      </select>
      <select v-model="filtroStatus" class="select select-sm w-auto" aria-label="Status">
        <option value="abertas">Abertas (garimpo e verificada)</option>
        <option v-for="(rotulo, s) in ROTULO_STATUS_PAUTA" :key="s" :value="s">{{ rotulo }}</option>
      </select>
    </div>

    <AdminCarregando :carregando="carregando" :falha="falha">
      <div class="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table class="table">
          <thead>
            <tr>
              <th>Pauta</th>
              <th>Território</th>
              <th>Validade</th>
              <th>Fontes</th>
              <th>Passo</th>
              <th>Resp.</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!visiveis.length">
              <td colspan="6" class="text-base-content/70">Nenhuma pauta com esses filtros.</td>
            </tr>
            <tr v-for="p in visiveis" :key="p.id" class="hover:bg-base-200/50">
              <td>
                <NuxtLink :to="`/admin/pautas/${p.id}`" class="font-semibold text-base-content no-underline hover:underline">{{ p.titulo }}</NuxtLink>
                <div class="text-xs text-base-content/70">#{{ p.id }} · {{ quando(p.criado_em) }}</div>
              </td>
              <td class="text-sm">{{ nomeTerritorio(p.territorio) }}</td>
              <td>
                <span class="badge badge-sm badge-soft" :class="COR_CLASSE[p.classificacao]">{{ ROTULO_CLASSIFICACAO[p.classificacao] }}</span>
              </td>
              <td class="font-mono text-sm">
                {{ p.fontes.length }}<span v-if="p.fontes.some(f => f.confirmada_por_independente)" title="Confirmada por fonte independente"> ✓</span>
              </td>
              <td class="text-sm">
                <template v-if="passoDaPauta(p.status)">{{ passoDaPauta(p.status) }} · {{ ROTULO_STATUS_PAUTA[p.status] }}</template>
                <template v-else>{{ ROTULO_STATUS_PAUTA[p.status] }}</template>
              </td>
              <td class="text-sm">{{ p.responsavel?.nome ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </AdminCarregando>

    <dialog ref="dialogo" class="modal" aria-labelledby="titulo-nova-pauta">
      <form class="modal-box flex flex-col gap-4" @submit.prevent="criar">
        <h2 id="titulo-nova-pauta" class="font-serif font-extrabold text-2xl m-0">Nova pauta</h2>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Título</span>
          <input v-model="nova.titulo" required maxlength="300" class="input w-full" placeholder="O que aconteceu, em uma linha">
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Território</span>
          <select v-model="nova.territorio" required class="select w-full">
            <option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
          </select>
        </label>
        <fieldset class="flex flex-col gap-1.5">
          <legend class="text-sm font-semibold mb-1">Validade</legend>
          <div class="flex flex-wrap gap-3">
            <label v-for="(rotulo, c) in ROTULO_CLASSIFICACAO" :key="c" class="flex items-center gap-2 text-sm">
              <input v-model="nova.classificacao" type="radio" class="radio radio-sm" :value="c"> {{ rotulo }}
            </label>
          </div>
          <span v-if="nova.classificacao === 'quente'" class="text-xs text-base-content/70">Pauta quente expira em 48h se não for verificada.</span>
        </fieldset>
        <div class="modal-action">
          <button type="button" class="btn btn-ghost" @click="dialogo?.close()">Cancelar</button>
          <button class="btn btn-primary" :disabled="salvando">Criar e abrir ficha</button>
        </div>
      </form>
      <form method="dialog" class="modal-backdrop"><button>fechar</button></form>
    </dialog>
  </div>
</template>
