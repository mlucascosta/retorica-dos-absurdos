<script setup lang="ts">
// Painel lateral do "Assistente" (A04/A05): sugestões da IA ligadas a uma pauta ou matéria.
// Regra 8: nada entra no texto sozinho. Aceitar só registra a decisão; quem escreve é a redação.
const props = defineProps<{ pautaId?: number, materiaId?: number }>()

interface Sugestao { id: number, tipo: string, titulo: string, texto: string, status: string, fonte_url: string | null, criada_em: string }
const itens = ref<Sugestao[]>([])
const aberto = ref<number | null>(null)

async function buscar() {
  let q = useSupabase().from('sugestoes_ia').select('id, tipo, titulo, texto, status, fonte_url, criada_em').order('criada_em', { ascending: false }).limit(30)
  if (props.materiaId) q = q.eq('materia_id', props.materiaId)
  else if (props.pautaId) q = q.eq('pauta_id', props.pautaId)
  const { data } = await q
  itens.value = data ?? []
}

async function decidir(s: Sugestao, aceitar: boolean) {
  let motivo: string | null = null
  if (!aceitar) {
    motivo = await pedirMotivo('Recusar sugestão', 'Por que não serve? A IA aprende com o motivo.', 'Recusar')
    if (motivo === null) return
  }
  const { error } = await useSupabase().rpc('decidir_sugestao', { p_id: s.id, p_aceitar: aceitar, p_motivo: motivo ?? undefined })
  if (error) return erro(error)
  await avisar(aceitar ? 'Sugestão aceita. Agora é com você.' : 'Sugestão recusada', aceitar ? 'success' : 'info')
  await buscar()
}

async function copiar(texto: string) {
  await navigator.clipboard.writeText(texto)
  await avisar('Copiado')
}

onMounted(buscar)
defineExpose({ buscar })
</script>

<template>
  <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <Icon name="ion:sparkles-outline" class="text-primary" />
      <h2 class="font-serif font-extrabold text-lg m-0 flex-1">Assistente</h2>
      <span class="badge badge-ghost badge-sm">rascunho</span>
    </div>
    <p class="text-xs text-base-content/70 m-0">Sugestões da IA. Precisam de confirmação humana e nunca entram direto no texto.</p>
    <p v-if="!itens.length" class="text-sm text-base-content/70 m-0">Nenhuma sugestão aqui ainda.</p>
    <ul class="flex flex-col gap-2 m-0 p-0 list-none">
      <li v-for="s in itens" :key="s.id" class="rounded-lg border border-base-300 p-3 flex flex-col gap-2" :class="{ 'opacity-60': s.status !== 'pendente' }">
        <button class="flex items-start gap-2 text-left" :aria-expanded="aberto === s.id" @click="aberto = aberto === s.id ? null : s.id">
          <span class="badge badge-sm badge-soft badge-secondary shrink-0">{{ s.tipo }}</span>
          <span class="text-sm font-semibold flex-1">{{ s.titulo }}</span>
        </button>
        <template v-if="aberto === s.id">
          <p class="text-sm whitespace-pre-line m-0">{{ s.texto }}</p>
          <a v-if="s.fonte_url" :href="s.fonte_url" target="_blank" rel="noopener noreferrer" class="text-xs break-all">{{ s.fonte_url }}</a>
          <div class="flex gap-2">
            <button class="btn btn-xs btn-ghost" @click="copiar(s.texto)">Copiar</button>
            <template v-if="s.status === 'pendente'">
              <button class="btn btn-xs btn-ghost" @click="decidir(s, false)">Recusar</button>
              <button class="btn btn-xs btn-primary" @click="decidir(s, true)">Aceitar</button>
            </template>
            <span v-else class="text-xs self-center">{{ s.status }}</span>
          </div>
        </template>
      </li>
    </ul>
  </section>
</template>
