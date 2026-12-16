<script setup lang="ts">
useSeoMeta({
  title: undefined,
  ogTitle: 'Retórica dos Absurdos',
  description: lema,
})

const { recursos, canais } = useAppConfig()

// Home em formato de jornal (tela P01): manchete principal, coluna "Mais recentes",
// faixa do Formato 8 e grade "Por território".
const { data: materias } = await useFetch('/api/publico/materias', { key: 'home-materias', query: { limite: 24 }, default: () => [] })
const { data: posts } = await useAsyncData('diario-home', () =>
  queryCollection('diario').order('data', 'DESC').limit(5).all(),
)

const lider = computed(() => materias.value?.[0] ?? null)
const recentes = computed(() => materias.value?.slice(1, 6) ?? [])

const territorioAtivo = ref<string>('')
const grade = computed(() => {
  const resto = materias.value?.slice(1) ?? []
  const filtradas = territorioAtivo.value ? resto.filter(m => m.territorio === territorioAtivo.value) : resto
  return filtradas.slice(0, 9)
})

function chapeu(m: { territorio: string, formato: number }) {
  const t = territorios.find(x => x.slug === m.territorio)
  const f = formatos.find(x => x.numero === m.formato)
  return [t?.menu ?? t?.nome, f?.curto ?? f?.nome].filter(Boolean).join(' · ')
}
</script>

<template>
  <div class="flex flex-col gap-10">
    <!-- Primeira dobra: manchete principal + mais recentes -->
    <section class="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-8 lg:gap-10" aria-label="Destaques">
      <article v-if="lider" class="flex flex-col gap-4 lg:border-r lg:border-base-300 lg:pr-10">
        <div class="flex gap-2 items-center flex-wrap">
          <SeloSatira />
          <RotuloSecao>{{ chapeu(lider) }}</RotuloSecao>
        </div>
        <NuxtLink :to="`/m/${lider.slug}`" class="no-underline text-base-content hover:underline decoration-2">
          <h1 class="m-0 font-serif font-extrabold text-4xl md:text-[50px] leading-[1.03] tracking-tight text-pretty">{{ lider.manchete }}</h1>
        </NuxtLink>
        <p v-if="lider.subtitulo" class="m-0 font-serif italic text-xl md:text-[21px] leading-snug max-w-3xl text-base-content/85">{{ lider.subtitulo }}</p>
        <span class="flex items-center gap-2 text-[13px] text-base-content/70">
          <Icon name="ion:time-outline" />Redação · {{ dataPublicacao(lider.publicada_em, true) }}
        </span>
      </article>

      <!-- Sem matéria publicada ainda: o comunicado da redação ocupa a manchete. -->
      <article v-else class="flex flex-col gap-4 lg:border-r lg:border-base-300 lg:pr-10">
        <div class="flex gap-2 items-center flex-wrap">
          <SeloSatira />
          <RotuloSecao>Comunicado da redação</RotuloSecao>
        </div>
        <h1 class="m-0 font-serif font-extrabold text-4xl md:text-[50px] leading-[1.03] tracking-tight text-pretty">
          Redação anuncia que publicará absurdos assim que terminar de construir o lugar onde vai publicá-los
        </h1>
        <p class="m-0 font-serif italic text-xl md:text-[21px] leading-snug max-w-3xl text-base-content/85">
          Prazo foi descrito como "breve, de natureza não vinculante e sujeito à qualidade das pautas".
        </p>
        <span class="flex items-center gap-2 text-[13px] text-base-content/70"><Icon name="ion:time-outline" />Redação · fase de fundação</span>
      </article>

      <aside class="flex flex-col" aria-labelledby="titulo-recentes">
        <div class="flex items-center justify-between pb-3 border-b-2 border-base-content">
          <h2 id="titulo-recentes" class="m-0 text-xs font-bold tracking-widest uppercase">{{ recentes.length ? 'Mais recentes' : 'Diário de construção' }}</h2>
          <Icon name="ion:flash-outline" class="text-primary" />
        </div>
        <template v-if="recentes.length">
          <NuxtLink v-for="m in recentes" :key="m.slug" :to="`/m/${m.slug}`" class="py-3.5 border-b border-base-300 flex flex-col gap-1.5 no-underline text-base-content group">
            <span class="text-[11px] font-bold tracking-widest uppercase text-base-content/70">{{ chapeu(m) }}</span>
            <span class="font-serif font-bold text-lg leading-snug text-pretty group-hover:underline">{{ m.manchete }}</span>
          </NuxtLink>
        </template>
        <template v-else>
          <NuxtLink v-for="p in posts" :key="p.path" :to="p.path" class="py-3.5 border-b border-base-300 flex flex-col gap-1.5 no-underline text-base-content group">
            <span class="text-[11px] font-bold tracking-widest uppercase text-base-content/70">{{ p.data }}{{ p.marco ? ` · ${p.marco}` : '' }}</span>
            <span class="font-serif font-bold text-lg leading-snug text-pretty group-hover:underline">{{ p.title }}</span>
          </NuxtLink>
          <NuxtLink to="/diario" class="pt-3 text-sm font-semibold">Ler o diário</NuxtLink>
        </template>
      </aside>
    </section>

    <!-- Faixa do Formato 8 -->
    <section class="rounded-box bg-neutral text-neutral-content px-6 md:px-9 py-7 md:py-8 grid md:grid-cols-[220px_minmax(0,1fr)_auto] gap-6 md:gap-10 items-center" aria-label="A realidade supera a sátira">
      <div class="flex flex-col gap-1.5">
        <span class="text-[11px] font-bold tracking-[.16em] uppercase text-primary-content/90"><span class="bg-primary text-primary-content px-1.5 py-0.5 rounded">Formato 8</span></span>
        <span class="font-serif font-extrabold text-[28px] leading-tight">A realidade supera a sátira</span>
      </div>
      <div class="flex flex-col gap-2 border-l-4 border-primary pl-5">
        <span class="font-serif font-semibold text-xl md:text-[22px] leading-snug">Fatos reais, documentados e arquivados, publicados sem nenhuma alteração. Nenhuma piada foi necessária.</span>
        <span class="font-mono text-[13px] text-neutral-content/75">fonte primária · link original · captura arquivada</span>
      </div>
      <NuxtLink to="/f/a-realidade-supera-a-satira" class="btn btn-outline rounded-full text-neutral-content border-neutral-content/60 hover:bg-neutral-content hover:text-neutral">
        Ver a seção <Icon name="ion:arrow-forward-outline" />
      </NuxtLink>
    </section>

    <!-- Por território + coluna lateral -->
    <section class="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-8 lg:gap-10">
      <div class="flex flex-col gap-5">
        <div class="flex flex-wrap justify-between items-end gap-3 border-b-2 border-base-content pb-3">
          <h2 class="m-0 font-serif font-extrabold text-[26px]">Por território</h2>
          <div class="flex flex-wrap gap-2" role="group" aria-label="Filtrar por território">
            <button class="badge cursor-pointer" :class="territorioAtivo === '' ? 'badge-neutral' : 'badge-outline'" :aria-pressed="territorioAtivo === ''" @click="territorioAtivo = ''">Todos</button>
            <button
              v-for="t in territorios"
              :key="t.slug"
              class="badge cursor-pointer"
              :class="territorioAtivo === t.slug ? 'badge-neutral' : 'badge-outline'"
              :aria-pressed="territorioAtivo === t.slug"
              @click="territorioAtivo = t.slug"
            >
              {{ t.menu }}
            </button>
          </div>
        </div>

        <ul v-if="grade.length" class="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-7 m-0 p-0 list-none">
          <li v-for="m in grade" :key="m.slug" class="flex flex-col gap-2 border-t border-base-300 pt-3">
            <span class="text-[11px] font-bold tracking-widest uppercase text-base-content/70">{{ chapeu(m) }}</span>
            <NuxtLink :to="`/m/${m.slug}`" class="no-underline text-base-content hover:underline">
              <h3 class="m-0 font-serif font-bold text-[19px] leading-snug text-pretty">{{ m.manchete }}</h3>
            </NuxtLink>
            <span class="text-xs text-base-content/60">{{ dataPublicacao(m.publicada_em) }}</span>
          </li>
        </ul>
        <ul v-else class="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-7 m-0 p-0 list-none">
          <li v-for="t in (territorioAtivo ? territorios.filter(x => x.slug === territorioAtivo) : territorios)" :key="t.slug" class="flex flex-col gap-2 border-t border-base-300 pt-3">
            <span class="text-[11px] font-bold tracking-widest uppercase text-base-content/70">Território</span>
            <NuxtLink :to="`/t/${t.slug}`" class="no-underline text-base-content hover:underline">
              <h3 class="m-0 font-serif font-bold text-[19px] leading-snug">{{ t.nome }}</h3>
            </NuxtLink>
            <span class="text-sm text-base-content/70 leading-snug">{{ t.descricao }}</span>
          </li>
        </ul>
      </div>

      <aside class="flex flex-col gap-6">
        <div v-if="canais.telegram" class="card bg-base-200">
          <div class="card-body p-5 gap-2.5">
            <span class="flex items-center gap-2 text-[11px] font-bold tracking-widest uppercase text-secondary"><Icon name="ion:paper-plane" />Telegram</span>
            <span class="font-serif font-bold text-xl leading-tight">O absurdo chega antes no canal.</span>
            <span class="text-sm text-base-content/80">Avisos de novas matérias e conteúdos selecionados.</span>
            <a :href="canais.telegram" rel="noopener" class="btn btn-secondary btn-sm rounded-full self-start">Entrar no canal</a>
          </div>
        </div>

        <nav class="flex flex-col" aria-labelledby="titulo-formatos">
          <h2 id="titulo-formatos" class="m-0 text-xs font-bold tracking-widest uppercase pb-2.5 border-b-2 border-base-content">Formatos</h2>
          <NuxtLink v-for="f in formatos" :key="f.slug" :to="`/f/${f.slug}`" class="flex justify-between items-center py-2 border-b border-base-300 text-[15px] no-underline text-base-content hover:underline">
            <span>{{ f.nome }}</span>
            <span class="font-mono text-xs text-base-content/70">{{ String(f.numero).padStart(2, '0') }}</span>
          </NuxtLink>
        </nav>

        <div class="rounded-box border border-base-300 p-5 flex flex-col gap-2">
          <SeloSatira class="self-start" />
          <p class="m-0 text-sm text-base-content/80">Tudo aqui é sátira. Quando há um fato real como ponto de partida, a origem é identificada e arquivada.</p>
          <NuxtLink to="/aviso-de-satira" class="text-sm font-semibold">Como reconhecer</NuxtLink>
        </div>
      </aside>
    </section>

    <section v-if="recursos.newsletter" class="rounded-box border border-base-300 px-6 md:px-8 py-7 flex flex-col gap-1.5">
      <span class="font-serif font-extrabold text-[28px] leading-tight">Compilado semanal por e-mail.</span>
      <span class="text-base text-base-content/80">As melhores publicações da semana, com o fato de origem de cada uma.</span>
      <NuxtLink to="/newsletter" class="btn btn-primary rounded-full self-start mt-2">Assinar</NuxtLink>
    </section>
  </div>
</template>
