<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })
useSeoMeta({ title: 'Painel' })

interface Resumo {
  estoque_aprovado: number
  meta_estoque: number
  publicadas_semana: number
  meta_semana: number
  pautas_abertas: number
  pautas_quentes: number
  quentes_expirando: number
  em_revisao: number
  ultimas_publicadas: { territorio: string, manchete: string }[]
  cadencia: { dia: string, n: number }[]
}
interface ItemFila { passo: string, titulo: string, meta: string, para: string, acao: string }

const { perfil, ehAdmin } = useSessao()
const { carregar: carregarTax, nomeTerritorio } = useTaxonomias()
const resumo = ref<Resumo | null>(null)
const fila = ref<ItemFila[]>([])
const sugestoesPendentes = ref(0)
const carregando = ref(true)
const falha = ref<string | null>(null)

const saudacao = computed(() => {
  const h = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()))
  const s = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
  return `${s}, ${perfil.value?.nome.split(' ')[0] ?? ''}`
})

// Manual: ao menos 1 de cada 3 publicações fora de política.
const diversidade = computed(() => {
  const ultimas = resumo.value?.ultimas_publicadas ?? []
  if (ultimas.length < 3) return { ok: true, texto: 'Menos de três publicações ainda.' }
  const foraDePolitica = ultimas.filter(u => u.territorio !== 'politica-e-poder').length
  return foraDePolitica >= 1
    ? { ok: true, texto: 'Regra cumprida: ao menos 1 das 3 últimas fora de política.' }
    : { ok: false, texto: 'As 3 últimas foram de política. A próxima precisa ser de outro território.' }
})

function diaCurto(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Intl.DateTimeFormat('pt-BR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(a!, m! - 1, d!))).replace('.', '')
}

onMounted(async () => {
  try {
    const sb = useSupabase()
    await carregarTax()
    const [r, revisao, quentes, sug] = await Promise.all([
      sb.rpc('painel_resumo'),
      sb.from('materias').select('id, manchete, versao').eq('status', 'em_revisao').order('atualizado_em').limit(5),
      sb.from('pautas').select('id, titulo, prazo').eq('classificacao', 'quente').in('status', ['garimpo', 'verificada']).order('prazo').limit(5),
      sb.from('sugestoes_ia').select('id', { count: 'exact', head: true }).eq('status', 'pendente'),
    ])
    if (r.error) throw r.error
    resumo.value = r.data as unknown as Resumo
    sugestoesPendentes.value = sug.count ?? 0
    fila.value = [
      ...(revisao.data ?? []).map(m => ({ passo: '6', titulo: m.manchete, meta: `Controle editorial · versão ${m.versao}`, para: `/admin/materias/${m.id}/revisao`, acao: ehAdmin.value ? 'Revisar' : 'Abrir' })),
      ...(quentes.data ?? []).map(p => ({
        passo: '2',
        titulo: p.titulo,
        meta: p.prazo ? `Pauta quente · expira ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(p.prazo))}` : 'Pauta quente',
        para: `/admin/pautas/${p.id}`,
        acao: 'Abrir',
      })),
    ]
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
    <AdminCabecalho :titulo="saudacao">
      <NuxtLink to="/admin/pautas?nova=1" class="btn btn-primary btn-sm">
        Nova pauta
      </NuxtLink>
    </AdminCabecalho>

    <AdminCarregando :carregando="carregando" :falha="falha">
      <div v-if="resumo" class="flex flex-col gap-6">
        <div class="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-1">
            <span class="text-sm text-base-content/75">Estoque aprovado</span>
            <span class="font-serif font-extrabold text-4xl">{{ resumo.estoque_aprovado }}<span class="text-xl text-base-content/60">/{{ resumo.meta_estoque }}</span></span>
            <progress class="progress progress-primary w-full" :value="resumo.estoque_aprovado" :max="resumo.meta_estoque" />
          </div>
          <div class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-1">
            <span class="text-sm text-base-content/75">Publicações na semana</span>
            <span class="font-serif font-extrabold text-4xl">{{ resumo.publicadas_semana }}<span class="text-xl text-base-content/60">/{{ resumo.meta_semana }}</span></span>
            <span class="text-xs text-base-content/70">Regra 9: qualidade antes de frequência.</span>
          </div>
          <div class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-1">
            <span class="text-sm text-base-content/75">Banco de pautas</span>
            <span class="font-serif font-extrabold text-4xl">{{ resumo.pautas_abertas }}</span>
            <span class="text-xs" :class="resumo.quentes_expirando ? 'text-error font-semibold' : 'text-base-content/70'">
              {{ resumo.pautas_quentes }} quentes · {{ resumo.quentes_expirando }} expiram em 24h
            </span>
          </div>
          <NuxtLink to="/admin/sugestoes" class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-1 no-underline text-base-content hover:border-primary">
            <span class="text-sm text-base-content/75">Sugestões da IA</span>
            <span class="font-serif font-extrabold text-4xl">{{ sugestoesPendentes }}</span>
            <span class="text-xs text-base-content/70">pendentes de decisão humana</span>
          </NuxtLink>
        </div>

        <div class="grid xl:grid-cols-[1.4fr_1fr] gap-6">
          <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-3">
            <h2 class="font-serif font-extrabold text-xl m-0">
              Aguardando ação <span class="font-mono text-sm text-base-content/60">{{ fila.length }}</span>
            </h2>
            <p v-if="!fila.length" class="text-sm text-base-content/70 m-0">Nada parado. Bom sinal, ou pouca pauta.</p>
            <ul class="flex flex-col divide-y divide-base-300 m-0 p-0 list-none">
              <li v-for="item in fila" :key="item.para" class="flex items-center gap-3 py-3">
                <span class="badge font-mono" :class="item.passo === '6' ? 'badge-primary' : 'badge-ghost'">{{ item.passo }}</span>
                <div class="flex flex-col flex-1 min-w-0">
                  <span class="font-semibold truncate">{{ item.titulo }}</span>
                  <span class="text-xs text-base-content/70">{{ item.meta }}</span>
                </div>
                <NuxtLink :to="item.para" class="btn btn-sm btn-ghost">{{ item.acao }}</NuxtLink>
              </li>
            </ul>
          </section>

          <div class="flex flex-col gap-6">
            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-3">
              <h2 class="font-serif font-extrabold text-xl m-0">Diversidade temática</h2>
              <p class="text-xs text-base-content/70 m-0">Regra: ao menos 1 de 3 publicações fora de política.</p>
              <ul class="flex flex-wrap gap-2 m-0 p-0 list-none">
                <li v-for="(u, i) in resumo.ultimas_publicadas" :key="i" class="badge badge-soft" :class="u.territorio === 'politica-e-poder' ? 'badge-primary' : 'badge-secondary'">
                  {{ nomeTerritorio(u.territorio) }}
                </li>
              </ul>
              <span class="text-sm font-semibold" :class="diversidade.ok ? 'text-success' : 'text-error'">{{ diversidade.texto }}</span>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-3">
              <h2 class="font-serif font-extrabold text-xl m-0">Cadência · 7 dias</h2>
              <ol class="grid grid-cols-7 gap-1.5 text-center m-0 p-0 list-none">
                <li v-for="d in resumo.cadencia" :key="d.dia" class="flex flex-col gap-1">
                  <span class="text-[11px] text-base-content/70 capitalize">{{ diaCurto(d.dia) }}</span>
                  <span class="rounded-lg py-2 font-semibold" :class="d.n ? 'bg-primary text-primary-content' : 'bg-base-200'">{{ d.n || '–' }}</span>
                </li>
              </ol>
            </section>
          </div>
        </div>
      </div>
    </AdminCarregando>
  </div>
</template>
