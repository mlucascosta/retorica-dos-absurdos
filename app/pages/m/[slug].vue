<script setup lang="ts">
const route = useRoute()
const slug = String(route.params.slug)
const { siteUrl } = useRuntimeConfig().public

const { data } = await useFetch(`/api/publico/materias/${slug}`, { key: `materia-${slug}` })
if (!data.value) {
  throw createError({ statusCode: 404, statusMessage: 'Matéria não encontrada', fatal: true })
}

const materia = computed(() => data.value?.materia ?? null)
const retiradaEm = computed(() => data.value?.retiradaEm ?? null)
if (retiradaEm.value && import.meta.server) setResponseStatus(useRequestEvent()!, 410)

const formato = computed(() => formatos.find(f => f.numero === materia.value?.formato))
const territorio = computed(() => territorios.find(t => t.slug === materia.value?.territorio))
const paragrafos = computed(() => (materia.value?.corpo ?? '').split(/\n\s*\n/).map((p: string) => p.trim()).filter(Boolean))
const minutos = computed(() => minutosDeLeitura(materia.value?.corpo_html ? materia.value.corpo_html.replace(/<[^>]+>/g, ' ') : materia.value?.corpo))
const url = `${siteUrl}/m/${slug}`

const { data: relacionadas } = await useFetch('/api/publico/materias', {
  key: `relacionadas-${slug}`,
  query: { territorio: materia.value?.territorio, limite: 4 },
  immediate: !!materia.value,
  default: () => [],
})
const doMesmoTerritorio = computed(() => (relacionadas.value ?? []).filter(m => m.slug !== slug).slice(0, 3))

if (materia.value) {
  const m = materia.value
  useSeoMeta({
    title: m.manchete,
    description: `[Sátira] ${m.subtitulo ?? m.manchete}`,
    ogTitle: `[SÁTIRA] ${m.manchete}`,
    ogDescription: m.subtitulo ?? 'Conteúdo satírico do Retórica dos Absurdos.',
    ogType: 'article',
    ogUrl: url,
    articlePublishedTime: m.publicada_em,
    articleSection: territorio.value?.nome,
    twitterCard: 'summary',
  })
  // schema.org tem um tipo próprio para sátira: buscadores e agregadores podem rotular a matéria.
  useHead({
    link: [{ rel: 'canonical', href: url }],
    script: [{
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SatiricalArticle',
        'headline': m.manchete,
        'description': m.subtitulo ?? undefined,
        'datePublished': m.publicada_em,
        'inLanguage': 'pt-BR',
        'url': url,
        'articleSection': territorio.value?.nome,
        'author': { '@type': 'Organization', 'name': 'Redação do Retórica dos Absurdos' },
        'publisher': { '@type': 'Organization', 'name': 'Retórica dos Absurdos' },
      }),
    }],
  })
}
else {
  useSeoMeta({ title: 'Matéria retirada do ar', robots: 'noindex' })
}

const copiado = ref(false)
async function copiarLink() {
  await navigator.clipboard.writeText(url)
  copiado.value = true
  setTimeout(() => (copiado.value = false), 2000)
}

const NOMES_CORRECAO: Record<string, string> = { fato_de_origem: 'Fato de origem', identificacao: 'Identificação', atribuicao: 'Atribuição', outro: 'Outro' }
</script>

<template>
  <div v-if="retiradaEm" class="max-w-2xl flex flex-col gap-4">
    <RotuloSecao>Matéria retirada</RotuloSecao>
    <h1 class="font-serif font-extrabold text-4xl tracking-tight m-0">Esta matéria foi retirada do ar</h1>
    <p class="font-serif text-lg text-base-content/80 m-0">
      Retirada em {{ dataPublicacao(retiradaEm, true) }}, conforme a nossa política de correções: quando não é possível
      corrigir uma publicação adequadamente, ela sai do ar e o endereço continua informando a data.
    </p>
    <NuxtLink to="/correcoes" class="font-semibold self-start">Política de correções</NuxtLink>
  </div>

  <div v-else-if="materia" class="grid gap-10" :class="materia.especial ? 'grid-cols-1' : 'lg:grid-cols-[minmax(0,1fr)_300px]'">
    <article class="flex flex-col gap-6 min-w-0" :class="materia.especial ? 'max-w-4xl mx-auto w-full' : 'max-w-3xl'">
      <nav aria-label="Trilha" class="text-sm text-base-content/70 flex gap-2 flex-wrap">
        <NuxtLink to="/">Início</NuxtLink><span aria-hidden="true">›</span>
        <NuxtLink :to="`/t/${materia.territorio}`">{{ territorio?.nome }}</NuxtLink><span aria-hidden="true">›</span>
        <NuxtLink :to="`/f/${formato?.slug}`">{{ formato?.nome }}</NuxtLink>
      </nav>

      <TarjaFormato v-if="formato?.tarja" :texto="formato.tarja" />

      <header class="flex flex-col gap-4">
        <div class="flex items-center gap-2 flex-wrap">
          <SeloSatira />
          <span v-if="materia.especial" class="font-mono text-[11px] font-bold tracking-widest uppercase bg-base-content text-base-100 px-2 py-0.5 rounded-sm">Especial</span>
          <RotuloSecao>{{ territorio?.nome }} · {{ formato?.nome }}</RotuloSecao>
          <span class="font-mono text-[11px] tracking-wider text-base-content/70">{{ ROTULO_CATEGORIA[materia.categoria] }}</span>
        </div>
        <h1 class="font-serif font-extrabold text-3xl md:text-[44px] leading-[1.08] tracking-tight m-0">{{ materia.manchete }}</h1>
        <p v-if="materia.subtitulo" class="font-serif italic text-xl text-base-content/80 m-0">{{ materia.subtitulo }}</p>
        <p v-if="materia.por_ia" class="text-sm m-0 px-3 py-2 rounded-box bg-base-200 border border-base-300">
          <strong>{{ materia.assinatura ?? 'Assinatura de IA' }}</strong> é a assinatura da inteligência artificial da redação. Esta matéria foi escrita e publicada automaticamente, sem revisão humana prévia; a direção pode corrigi-la ou retirá-la a qualquer momento. Achou um erro? Veja <NuxtLink to="/correcoes">como pedir correção</NuxtLink>.
        </p>
        <div class="flex items-center gap-3 flex-wrap text-sm text-base-content/75 border-y border-base-300 py-3">
          <span>{{ materia.assinatura ?? 'Redação' }} · <time :datetime="materia.publicada_em">{{ dataPublicacao(materia.publicada_em, true) }}</time> · {{ minutos }} min</span>
          <ClientOnly>
            <button class="btn btn-xs btn-ghost border-base-300 ml-auto" @click="copiarLink">
              <Icon name="ion:link-outline" /> {{ copiado ? 'Link copiado' : 'Copiar link' }}
            </button>
          </ClientOnly>
        </div>
      </header>

      <p v-if="materia.imagem_ia" class="text-xs text-base-content/70 m-0">Ilustração gerada por IA, identificada conforme o manual.</p>

      <!-- eslint-disable-next-line vue/no-v-html -- HTML da redação, sanitizado no servidor (server/utils/html.ts) -->
      <div v-if="materia.corpo_html" class="materia-especial" v-html="materia.corpo_html" />
      <div v-else class="prosa">
        <p v-for="(p, i) in paragrafos" :key="i">{{ p }}</p>
      </div>

      <section v-if="data?.linhaDoTempo.length" class="flex flex-col gap-4" aria-labelledby="titulo-linha-do-tempo">
        <h2 id="titulo-linha-do-tempo" class="font-serif font-extrabold text-xl m-0">Linha do tempo</h2>
        <LinhaDoTempo :marcos="data.linhaDoTempo" />
      </section>

      <section v-if="materia.categoria === 'A' && (materia.ponto_de_partida || data?.fontes.length)" class="rounded-box bg-base-200 p-5 flex flex-col gap-3" aria-labelledby="titulo-ponto-de-partida">
        <h2 id="titulo-ponto-de-partida" class="font-serif font-extrabold text-xl m-0">Ponto de partida real</h2>
        <p v-if="materia.ponto_de_partida" class="m-0 text-base-content/85">{{ materia.ponto_de_partida }}</p>
        <ul class="flex flex-col gap-2 m-0 p-0 list-none text-sm">
          <li v-for="f in data?.fontes" :key="f.url" class="flex flex-col gap-0.5">
            <span><span class="font-mono text-xs uppercase tracking-wider text-base-content/70">fonte</span> <a :href="f.url" rel="noopener noreferrer nofollow" target="_blank">{{ f.nome }}</a> · coletado {{ dataPublicacao(f.coletado_em, true) }}</span>
            <span v-if="f.wayback_url"><span class="font-mono text-xs uppercase tracking-wider text-base-content/70">arquivo</span> <a :href="f.wayback_url" rel="noopener noreferrer nofollow" target="_blank">cópia no Wayback Machine</a></span>
          </li>
        </ul>
      </section>

      <aside v-if="data?.dispensa" class="rounded-box bg-base-200 p-5 flex flex-col gap-1 text-sm" aria-label="Revisão externa">
        <span class="font-mono text-xs uppercase tracking-wider text-base-content/70">Revisão externa dispensada pela direção · {{ dataPublicacao(data.dispensa.em) }}</span>
        <p class="m-0 text-base-content/85">{{ data.dispensa.justificativa }}</p>
      </aside>

      <aside class="rounded-box border border-base-300 p-5 flex flex-col gap-2" aria-label="Aviso de sátira">
        <SeloSatira class="self-start" />
        <p class="text-sm text-base-content/80 m-0">{{ avisoEditorialPadrao }}</p>
      </aside>

      <section v-if="data?.correcoes.length" class="flex flex-col gap-3" aria-labelledby="titulo-correcoes">
        <h2 id="titulo-correcoes" class="font-serif font-extrabold text-xl m-0">Correções</h2>
        <div v-for="c in data.correcoes" :key="c.id" class="rounded-box border border-base-300 p-4 text-sm flex flex-col gap-1">
          <span class="font-semibold">{{ dataPublicacao(c.publicada_em) }} · {{ NOMES_CORRECAO[c.tipo] ?? c.tipo }}</span>
          <span><s>{{ c.antes }}</s> → {{ c.depois }}</span>
          <span v-if="c.nota_publica" class="text-base-content/75">{{ c.nota_publica }}</span>
        </div>
      </section>

      <NuxtLink to="/correcoes" class="text-sm self-start">Viu um erro? Veja como corrigimos</NuxtLink>
    </article>

    <aside v-if="doMesmoTerritorio.length" class="flex flex-col gap-4" :class="{ 'max-w-4xl mx-auto w-full': materia.especial }" aria-labelledby="titulo-mesmo-territorio">
      <h2 id="titulo-mesmo-territorio" class="font-serif font-extrabold text-xl m-0">Do mesmo território</h2>
      <CartaoMateria v-for="m in doMesmoTerritorio" :key="m.slug" :materia="m" />
    </aside>
  </div>
</template>
