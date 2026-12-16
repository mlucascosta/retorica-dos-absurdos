<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Sugestões da IA' })

interface Sugestao {
  id: number
  tipo: string
  titulo: string
  texto: string
  status: 'pendente' | 'aceita' | 'recusada'
  fonte_url: string | null
  modelo: string | null
  pauta_id: number | null
  materia_id: number | null
  criada_em: string
  motivo: string | null
}

const route = useRoute()
const sugestoes = ref<Sugestao[]>([])
const status = ref<Sugestao['status']>('pendente')
const tipo = ref(typeof route.query.tipo === 'string' ? route.query.tipo : '')
const carregando = ref(true)
const falha = ref<string | null>(null)
const TIPOS = ['pauta', 'angulo', 'manchete', 'rascunho', 'coerencia', 'resposta_leitor']

async function buscar() {
  let q = useSupabase().from('sugestoes_ia')
    .select('id, tipo, titulo, texto, status, fonte_url, modelo, pauta_id, materia_id, criada_em, motivo')
    .eq('status', status.value).order('criada_em', { ascending: false }).limit(200)
  if (tipo.value) q = q.eq('tipo', tipo.value as 'pauta')
  const { data, error } = await q
  if (error) throw error
  sugestoes.value = (data ?? []) as Sugestao[]
}

watch([status, tipo], async () => {
  carregando.value = true
  try {
    await buscar()
  }
  catch (e) {
    falha.value = mensagemDeErro(e)
  }
  finally {
    carregando.value = false
  }
}, { immediate: true })

async function decidir(s: Sugestao, aceitar: boolean) {
  let motivo: string | null = null
  if (!aceitar) {
    motivo = await pedirMotivo('Recusar sugestão', 'Por que não serve? O motivo vira instrução para a IA.', 'Recusar')
    if (motivo === null) return
  }
  const { error } = await useSupabase().rpc('decidir_sugestao', { p_id: s.id, p_aceitar: aceitar, p_motivo: motivo ?? undefined })
  if (error) return erro(error)
  if (aceitar && s.tipo === 'pauta') {
    // A pauta continua sendo criada por um humano, com o texto da sugestão como ponto de partida.
    await navigator.clipboard.writeText(`${s.titulo}\n\n${s.texto}${s.fonte_url ? `\n\nFonte: ${s.fonte_url}` : ''}`)
    await dialogo({ icon: 'success', title: 'Sugestão aceita', text: 'O texto foi copiado. Crie a pauta e cadastre a fonte original: a IA não substitui o garimpo nem o arquivamento.', confirmButtonText: 'Criar pauta' })
    return navigateTo('/admin/pautas?nova=1')
  }
  await avisar(aceitar ? 'Aceita' : 'Recusada', aceitar ? 'success' : 'info')
  await buscar()
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Sugestões da IA" :contagem="sugestoes.length" subtitulo="Regra 8: a IA auxilia, o humano responde. Nada daqui entra no site sem passar pelos 8 passos." />

    <div class="flex flex-wrap gap-2 mb-4">
      <div role="tablist" class="tabs tabs-box tabs-sm">
        <button v-for="s in ['pendente', 'aceita', 'recusada'] as const" :key="s" role="tab" class="tab" :class="{ 'tab-active': status === s }" @click="status = s">{{ s }}</button>
      </div>
      <select v-model="tipo" class="select select-sm w-auto" aria-label="Tipo">
        <option value="">Todos os tipos</option>
        <option v-for="t in TIPOS" :key="t" :value="t">{{ t.replace('_', ' ') }}</option>
      </select>
    </div>

    <AdminCarregando :carregando="carregando" :falha="falha">
      <p v-if="!sugestoes.length" class="text-base-content/70">Nenhuma sugestão aqui.</p>
      <div class="grid lg:grid-cols-2 gap-4">
        <article v-for="s in sugestoes" :key="s.id" class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
          <div class="flex flex-wrap items-center gap-2 text-xs">
            <span class="badge badge-sm badge-soft badge-secondary">{{ s.tipo.replace('_', ' ') }}</span>
            <span v-if="s.modelo" class="font-mono text-base-content/60">{{ s.modelo }}</span>
            <span class="text-base-content/60">{{ new Date(s.criada_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}</span>
            <NuxtLink v-if="s.pauta_id" :to="`/admin/pautas/${s.pauta_id}`">pauta #{{ s.pauta_id }}</NuxtLink>
            <NuxtLink v-if="s.materia_id" :to="`/admin/materias/${s.materia_id}`">matéria #{{ s.materia_id }}</NuxtLink>
          </div>
          <h2 class="font-serif font-extrabold text-lg m-0">{{ s.titulo }}</h2>
          <p class="text-sm whitespace-pre-line m-0">{{ s.texto }}</p>
          <a v-if="s.fonte_url" :href="s.fonte_url" target="_blank" rel="noopener noreferrer" class="text-xs break-all">{{ s.fonte_url }}</a>
          <p v-if="s.motivo" class="text-xs text-base-content/70 m-0">Motivo: {{ s.motivo }}</p>
          <div v-if="s.status === 'pendente'" class="flex justify-end gap-2">
            <button class="btn btn-sm btn-ghost" @click="decidir(s, false)">Recusar</button>
            <button class="btn btn-sm btn-primary" @click="decidir(s, true)">Aceitar</button>
          </div>
        </article>
      </div>
    </AdminCarregando>
  </div>
</template>
