<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Matérias' })

interface Linha {
  id: number
  manchete: string
  status: StatusMateria
  categoria: 'A' | 'B' | 'C'
  formato: number
  territorio: string
  versao: number
  atualizado_em: string
  autor: { nome: string } | null
}

const { perfil } = useSessao()
const { territorios, formatos, carregar: carregarTax, nomeTerritorio, nomeFormato } = useTaxonomias()
const materias = ref<Linha[]>([])
const filtro = ref<'andamento' | 'publicadas' | 'encerradas' | 'todas'>('andamento')
const carregando = ref(true)
const falha = ref<string | null>(null)

const GRUPOS: Record<typeof filtro.value, StatusMateria[] | null> = {
  andamento: ['com_angulo', 'formatada', 'rascunho', 'em_revisao', 'aprovada'],
  publicadas: ['publicada', 'avaliada'],
  encerradas: ['descartada', 'arquivada', 'retirada'],
  todas: null,
}
const visiveis = computed(() => {
  const g = GRUPOS[filtro.value]
  return g ? materias.value.filter(m => g.includes(m.status)) : materias.value
})

onMounted(async () => {
  try {
    await carregarTax()
    const { data, error } = await useSupabase()
      .from('materias')
      .select('id, manchete, status, categoria, formato, territorio, versao, atualizado_em, autor:profiles!materias_autor_id_fkey(nome)')
      .order('atualizado_em', { ascending: false })
      .limit(500)
    if (error) throw error
    materias.value = (data ?? []) as unknown as Linha[]
  }
  catch (e) {
    falha.value = mensagemDeErro(e)
  }
  finally {
    carregando.value = false
  }
})

// Matéria sem pauta: categorias B (ficção) e C (observação). A categoria A nasce de pauta verificada.
const dialogo = ref<HTMLDialogElement | null>(null)
const nova = reactive({ manchete: '', formato: 1, territorio: '', categoria: 'B' as 'B' | 'C' })

function abrir() {
  nova.manchete = ''
  nova.formato = formatos.value[0]?.numero ?? 1
  nova.territorio = territorios.value[0]?.slug ?? ''
  nova.categoria = 'B'
  dialogo.value?.showModal()
}

async function criar() {
  if (!perfil.value) return
  const { data, error } = await useSupabase().from('materias').insert({
    slug: `${slugificar(nova.manchete)}-${Date.now().toString(36)}`,
    manchete: nova.manchete.trim(),
    formato: nova.formato,
    territorio: nova.territorio,
    categoria: nova.categoria,
    autor_id: perfil.value.id,
    status: 'com_angulo',
  }).select('id').single()
  if (error) return erro(error)
  dialogo.value?.close()
  await navigateTo(`/admin/materias/${data.id}`)
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Matérias" :contagem="visiveis.length">
      <button class="btn btn-sm btn-primary" @click="abrir">Nova matéria sem pauta</button>
    </AdminCabecalho>

    <div role="tablist" class="tabs tabs-box tabs-sm mb-4 w-fit">
      <button v-for="(r, f) in { andamento: 'Em andamento', publicadas: 'Publicadas', encerradas: 'Encerradas', todas: 'Todas' }" :key="f" role="tab" class="tab" :class="{ 'tab-active': filtro === f }" @click="filtro = f">
        {{ r }}
      </button>
    </div>

    <AdminCarregando :carregando="carregando" :falha="falha">
      <div class="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table class="table">
          <thead>
            <tr><th>Manchete</th><th>Status</th><th>Cat.</th><th>Formato</th><th>Território</th><th>Autor</th></tr>
          </thead>
          <tbody>
            <tr v-if="!visiveis.length"><td colspan="6" class="text-base-content/70">Nada aqui.</td></tr>
            <tr v-for="m in visiveis" :key="m.id">
              <td>
                <NuxtLink :to="m.status === 'em_revisao' || m.status === 'aprovada' ? `/admin/materias/${m.id}/revisao` : `/admin/materias/${m.id}`" class="font-semibold text-base-content no-underline hover:underline">{{ m.manchete }}</NuxtLink>
                <div class="text-xs text-base-content/70">#{{ m.id }} · v{{ m.versao }}</div>
              </td>
              <td><span class="badge badge-sm badge-ghost">{{ ROTULO_STATUS_MATERIA[m.status] }}</span></td>
              <td class="font-mono">{{ m.categoria }}</td>
              <td class="text-sm">{{ nomeFormato(m.formato) }}</td>
              <td class="text-sm">{{ nomeTerritorio(m.territorio) }}</td>
              <td class="text-sm">{{ m.autor?.nome ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </AdminCarregando>

    <dialog ref="dialogo" class="modal" aria-labelledby="titulo-nova-materia">
      <form class="modal-box flex flex-col gap-4" @submit.prevent="criar">
        <h2 id="titulo-nova-materia" class="font-serif font-extrabold text-2xl m-0">Nova matéria sem pauta</h2>
        <p class="text-sm text-base-content/75 m-0">Para ficção (B) ou observação (C). Matéria que parte de fato real (A) nasce de uma pauta verificada.</p>
        <label class="flex flex-col gap-1.5"><span class="text-sm font-semibold">Manchete provisória</span><input v-model="nova.manchete" required class="input w-full"></label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Formato</span>
          <select v-model.number="nova.formato" class="select w-full"><option v-for="f in formatos" :key="f.numero" :value="f.numero">{{ String(f.numero).padStart(2, '0') }} · {{ f.nome }}</option></select>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Território</span>
          <select v-model="nova.territorio" class="select w-full"><option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option></select>
        </label>
        <div class="flex gap-4 text-sm">
          <label class="flex items-center gap-2"><input v-model="nova.categoria" type="radio" class="radio radio-sm" value="B"> B · ficção</label>
          <label class="flex items-center gap-2"><input v-model="nova.categoria" type="radio" class="radio radio-sm" value="C"> C · observação</label>
        </div>
        <div class="modal-action">
          <button type="button" class="btn btn-ghost" @click="dialogo?.close()">Cancelar</button>
          <button class="btn btn-primary">Criar e abrir editor</button>
        </div>
      </form>
      <form method="dialog" class="modal-backdrop"><button>fechar</button></form>
    </dialog>
  </div>
</template>
