<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Fluxo editorial' })

interface Cartao { chave: string, titulo: string, territorio: string, quem: string, para: string }
const { carregar: carregarTax, nomeTerritorio } = useTaxonomias()
const colunas = ref<{ n: number, nome: string, cartoes: Cartao[] }[]>(PASSOS.map(p => ({ ...p, cartoes: [] })))
const carregando = ref(true)
const falha = ref<string | null>(null)

function iniciais(nome?: string | null) {
  return (nome ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase() || '—'
}

onMounted(async () => {
  try {
    const sb = useSupabase()
    await carregarTax()
    const [p, m] = await Promise.all([
      sb.from('pautas').select('id, titulo, territorio, status, responsavel:profiles!pautas_responsavel_fkey(nome)').in('status', ['garimpo', 'verificada']).limit(300),
      sb.from('materias').select('id, manchete, territorio, status, autor:profiles!materias_autor_id_fkey(nome)').in('status', ['com_angulo', 'formatada', 'rascunho', 'em_revisao', 'aprovada', 'publicada', 'avaliada']).order('atualizado_em', { ascending: false }).limit(300),
    ])
    if (p.error) throw p.error
    if (m.error) throw m.error
    for (const x of p.data as unknown as { id: number, titulo: string, territorio: string, status: StatusPauta, responsavel: { nome: string } | null }[]) {
      const n = passoDaPauta(x.status)
      if (n) colunas.value[n - 1]!.cartoes.push({ chave: `p${x.id}`, titulo: x.titulo, territorio: x.territorio, quem: iniciais(x.responsavel?.nome), para: `/admin/pautas/${x.id}` })
    }
    for (const x of m.data as unknown as { id: number, manchete: string, territorio: string, status: StatusMateria, autor: { nome: string } | null }[]) {
      const n = passoDaMateria(x.status)
      if (n) colunas.value[n - 1]!.cartoes.push({ chave: `m${x.id}`, titulo: x.manchete, territorio: x.territorio, quem: iniciais(x.autor?.nome), para: n === 6 ? `/admin/materias/${x.id}/revisao` : `/admin/materias/${x.id}` })
    }
    // Arquivo: só as 10 avaliadas mais recentes, para o quadro não crescer para sempre.
    colunas.value[7]!.cartoes = colunas.value[7]!.cartoes.slice(0, 10)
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
    <AdminCabecalho titulo="Fluxo editorial" subtitulo="Os 8 passos da folha operacional. Cada cartão avança pelas regras do banco: prosseguir, reescrever ou descartar." />
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div class="grid grid-flow-col auto-cols-[minmax(200px,1fr)] gap-3 overflow-x-auto pb-4">
        <section v-for="c in colunas" :key="c.n" class="rounded-box bg-base-200/70 p-3 flex flex-col gap-2 min-h-60" :aria-label="`Passo ${c.n}: ${c.nome}`">
          <header class="flex items-center justify-between px-1">
            <span class="text-sm font-bold">{{ c.n }} · {{ c.nome }}</span>
            <span class="font-mono text-xs text-base-content/70">{{ c.cartoes.length }}</span>
          </header>
          <NuxtLink v-for="k in c.cartoes" :key="k.chave" :to="k.para" class="rounded-lg bg-base-100 border border-base-300 p-3 flex flex-col gap-2 no-underline text-base-content hover:border-primary">
            <span class="text-sm font-semibold leading-snug">{{ k.titulo }}</span>
            <span class="flex justify-between text-xs text-base-content/70"><span>{{ nomeTerritorio(k.territorio) }}</span><span class="font-mono">{{ k.quem }}</span></span>
          </NuxtLink>
        </section>
      </div>
    </AdminCarregando>
  </div>
</template>
