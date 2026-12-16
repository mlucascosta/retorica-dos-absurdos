<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', soAdmin: true })
useSeoMeta({ title: 'Configurações' })

const { perfil } = useSessao()
const cfg = reactive({ meta_estoque: 10, meta_semana: 3, advogado_consultor: '' as string | null, intervalo_publicacao_horas: 24, janela_inicio: 8, janela_fim: 20 })
const atualizado = ref<string | null>(null)
const carregando = ref(true)

onMounted(async () => {
  const { data } = await useSupabase().from('configuracao').select('meta_estoque, meta_semana, advogado_consultor, intervalo_publicacao_horas, janela_inicio, janela_fim, atualizado_em').single()
  if (data) {
    Object.assign(cfg, data)
    atualizado.value = data.atualizado_em
  }
  carregando.value = false
})

async function salvar() {
  const { error } = await useSupabase().from('configuracao')
    .update({ meta_estoque: cfg.meta_estoque, meta_semana: cfg.meta_semana, advogado_consultor: cfg.advogado_consultor?.trim() || null, intervalo_publicacao_horas: cfg.intervalo_publicacao_horas, janela_inicio: cfg.janela_inicio, janela_fim: cfg.janela_fim, atualizado_por: perfil.value?.id })
    .eq('id', true)
  if (error) return erro(error)
  await avisar('Configuração salva')
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Configurações" :subtitulo="atualizado ? `Última alteração: ${new Date(atualizado).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : undefined" />
    <AdminCarregando :carregando="carregando">
      <form class="rounded-box bg-base-100 border border-base-300 p-5 grid md:grid-cols-2 gap-4 max-w-2xl" @submit.prevent="salvar">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Meta de estoque aprovado</span>
          <input v-model.number="cfg.meta_estoque" type="number" min="1" max="100" class="input w-full">
          <span class="text-xs text-base-content/70">Matérias aprovadas e prontas para publicar.</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Meta de publicações por semana</span>
          <input v-model.number="cfg.meta_semana" type="number" min="1" max="21" class="input w-full">
          <span class="text-xs text-base-content/70">Regra 9: qualidade prevalece sobre frequência.</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Fila: intervalo entre publicações (horas)</span>
          <input v-model.number="cfg.intervalo_publicacao_horas" type="number" min="1" max="336" class="input w-full">
          <span class="text-xs text-base-content/70">“Colocar na fila” agenda a matéria aprovada para o próximo horário livre.</span>
        </label>
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Janela de publicação (horário de Brasília)</span>
          <div class="flex items-center gap-2">
            <input v-model.number="cfg.janela_inicio" type="number" min="0" max="23" class="input w-20" aria-label="Início da janela">
            <span>até</span>
            <input v-model.number="cfg.janela_fim" type="number" min="1" max="24" class="input w-20" aria-label="Fim da janela">
            <span class="text-sm">h</span>
          </div>
          <span class="text-xs text-base-content/70">Fora da janela, o horário passa para o início do dia seguinte.</span>
        </div>
        <label class="flex flex-col gap-1.5 md:col-span-2">
          <span class="text-sm font-semibold">Advogado consultor</span>
          <input v-model="cfg.advogado_consultor" class="input w-full" placeholder="A definir (Fase 0 jurídica)">
        </label>
        <div class="md:col-span-2 flex justify-end"><button class="btn btn-primary btn-sm">Salvar</button></div>
      </form>
    </AdminCarregando>
  </div>
</template>
