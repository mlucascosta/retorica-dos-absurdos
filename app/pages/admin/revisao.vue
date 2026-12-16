<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Minhas revisões' })

interface Linha { materia_id: number, atribuido_em: string, materias: { manchete: string, status: StatusMateria, versao: number } | null }
const { perfil } = useSessao()
const linhas = ref<Linha[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)

onMounted(async () => {
  try {
    const { data, error } = await useSupabase()
      .from('revisores_atribuidos')
      .select('materia_id, atribuido_em, materias(manchete, status, versao)')
      .eq('revisor_id', perfil.value?.id ?? '')
      .order('atribuido_em', { ascending: false })
    if (error) throw error
    linhas.value = (data ?? []) as unknown as Linha[]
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
    <AdminCabecalho titulo="Minhas revisões" subtitulo="Matérias que a direção editorial atribuiu a você. Você assina a versão que leu; se ela mudar, a assinatura não vale para a nova." />
    <AdminCarregando :carregando="carregando" :falha="falha">
      <p v-if="!linhas.length" class="text-base-content/70">Nenhuma matéria atribuída a você.</p>
      <ul class="flex flex-col gap-3 m-0 p-0 list-none">
        <li v-for="l in linhas" :key="l.materia_id" class="rounded-box bg-base-100 border border-base-300 p-4 flex items-center gap-4">
          <div class="flex-1 min-w-0">
            <NuxtLink :to="`/admin/materias/${l.materia_id}/revisao`" class="font-semibold text-base-content no-underline hover:underline">{{ l.materias?.manchete ?? `Matéria #${l.materia_id}` }}</NuxtLink>
            <div class="text-xs text-base-content/70">v{{ l.materias?.versao }} · atribuída em {{ new Date(l.atribuido_em).toLocaleDateString('pt-BR') }}</div>
          </div>
          <span class="badge badge-ghost badge-sm">{{ l.materias ? ROTULO_STATUS_MATERIA[l.materias.status] : '—' }}</span>
        </li>
      </ul>
    </AdminCarregando>
  </div>
</template>
