<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Log editorial' })

interface Entrada { numero: number, entidade: string, ref: string, acao: string, motivo: string | null, em: string, hash: string, por: { nome: string } | null }
const entradas = ref<Entrada[]>([])
const integro = ref<boolean | null>(null)
const primeiraQuebra = ref<number | null>(null)
const filtro = ref('')
const carregando = ref(true)
const falha = ref<string | null>(null)
const pagina = ref(0)
const POR_PAGINA = 100

const visiveis = computed(() => {
  const f = filtro.value.trim().toLowerCase()
  return f ? entradas.value.filter(e => `${e.entidade} ${e.ref} ${e.acao} ${e.motivo ?? ''} ${e.por?.nome ?? ''}`.toLowerCase().includes(f)) : entradas.value
})

async function buscar() {
  const sb = useSupabase()
  const de = pagina.value * POR_PAGINA
  const [l, v] = await Promise.all([
    sb.from('log_editorial').select('numero, entidade, ref, acao, motivo, em, hash, por:profiles!log_editorial_por_fkey(nome)').order('numero', { ascending: false }).range(de, de + POR_PAGINA - 1),
    sb.rpc('verificar_log'),
  ])
  if (l.error) throw l.error
  entradas.value = (l.data ?? []) as unknown as Entrada[]
  // verificar_log() devolve o número da primeira linha adulterada, ou null se a cadeia está íntegra.
  integro.value = v.error ? null : v.data === null
  primeiraQuebra.value = v.error ? null : (v.data as number | null)
}

function linkDe(e: Entrada) {
  if (e.entidade === 'materia') return `/admin/materias/${e.ref}`
  if (e.entidade === 'pauta') return `/admin/pautas/${e.ref}`
  return null
}

function csv() {
  const esc = (s: unknown) => `"${String(s ?? '').replaceAll('"', '""')}"`
  const linhas = [['numero', 'em', 'entidade', 'ref', 'acao', 'motivo', 'por', 'hash'].join(',')]
  for (const e of visiveis.value) linhas.push([e.numero, e.em, e.entidade, e.ref, e.acao, e.motivo, e.por?.nome, e.hash].map(esc).join(','))
  const url = URL.createObjectURL(new Blob([`\uFEFF${linhas.join('\n')}`], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `log-editorial-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

async function mudarPagina(delta: number) {
  pagina.value = Math.max(0, pagina.value + delta)
  carregando.value = true
  try {
    await buscar()
  }
  finally {
    carregando.value = false
  }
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
</script>

<template>
  <div>
    <AdminCabecalho titulo="Log editorial" subtitulo="A defesa mais forte em qualquer processo: prova que há critério. Só inserção, com cadeia de hash.">
      <input v-model="filtro" class="input input-sm w-56" placeholder="Filtrar…" aria-label="Filtrar log">
      <button class="btn btn-sm" @click="csv">Exportar CSV</button>
    </AdminCabecalho>

    <div v-if="integro !== null" role="status" class="alert mb-4" :class="integro ? 'alert-success' : 'alert-error'">
      <span>{{ integro ? 'Cadeia de hash íntegra: nenhuma linha foi alterada ou apagada.' : `A cadeia de hash está quebrada a partir da linha ${primeiraQuebra}. Alguém alterou o log fora das funções do banco. Avise a direção.` }}</span>
    </div>

    <AdminCarregando :carregando="carregando" :falha="falha">
      <div class="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table class="table table-sm">
          <thead><tr><th>#</th><th>Quando</th><th>O quê</th><th>Ref.</th><th>Motivo</th><th>Por</th></tr></thead>
          <tbody>
            <tr v-for="e in visiveis" :key="e.numero">
              <td class="font-mono text-xs">{{ e.numero }}</td>
              <td class="text-xs whitespace-nowrap">{{ new Date(e.em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}</td>
              <td class="text-sm"><span class="font-semibold">{{ e.acao.replaceAll('_', ' ') }}</span></td>
              <td class="text-sm">
                <NuxtLink v-if="linkDe(e)" :to="linkDe(e)!">{{ e.entidade }} #{{ e.ref }}</NuxtLink>
                <span v-else>{{ e.entidade }} {{ e.entidade === 'convite' ? e.ref : `#${e.ref.slice(0, 8)}` }}</span>
              </td>
              <td class="text-sm max-w-md">{{ e.motivo }}</td>
              <td class="text-sm">{{ e.por?.nome ?? 'sistema' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="flex justify-end gap-2 mt-3">
        <button class="btn btn-sm" :disabled="pagina === 0" @click="mudarPagina(-1)">Mais recentes</button>
        <button class="btn btn-sm" :disabled="entradas.length < POR_PAGINA" @click="mudarPagina(1)">Mais antigos</button>
      </div>
    </AdminCarregando>
  </div>
</template>
