<script setup lang="ts">
const route = useRoute()
const slug = String(route.params.territorio)
const territorio = territorioPorSlug(slug)
if (!territorio) {
  throw createError({ statusCode: 404, statusMessage: 'Território não encontrado', fatal: true })
}
const indice = territorios.findIndex(t => t.slug === slug) + 1
const outros = territorios.filter(t => t.slug !== slug)

useSeoMeta({ title: territorio.nome, description: territorio.descricao })

const pagina = computed(() => Math.max(1, Number(route.query.pagina) || 1))
const { data: materias } = await useFetch('/api/publico/materias', {
  key: `territorio-${slug}`,
  query: { territorio: slug, limite: 12, pagina },
  default: () => [],
})
</script>

<template>
  <div v-if="territorio" class="flex flex-col gap-10">
    <header class="flex flex-col gap-3 max-w-3xl">
      <RotuloSecao>Território {{ indice }} de {{ territorios.length }}</RotuloSecao>
      <h1 class="font-serif font-extrabold text-4xl md:text-5xl tracking-tight m-0">{{ territorio.nome }}</h1>
      <p class="font-serif text-lg text-base-content/80 m-0">{{ territorio.descricao }}</p>
    </header>

    <section v-if="materias?.length" class="flex flex-col gap-5" aria-label="Matérias">
      <ul class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 m-0 p-0 list-none">
        <li v-for="m in materias" :key="m.slug"><CartaoMateria :materia="m" /></li>
      </ul>
      <nav class="flex gap-2" aria-label="Paginação">
        <NuxtLink v-if="pagina > 1" :to="{ query: { pagina: pagina - 1 } }" class="btn btn-sm btn-ghost border-base-300">Mais recentes</NuxtLink>
        <NuxtLink v-if="materias.length === 12" :to="{ query: { pagina: pagina + 1 } }" class="btn btn-sm btn-ghost border-base-300">Mais antigas</NuxtLink>
      </nav>
    </section>

    <section v-else class="rounded-box border border-dashed border-base-300 p-8 text-center flex flex-col gap-2 items-center">
      <Icon name="ion:file-tray-outline" class="text-3xl text-base-content/70" />
      <p class="font-serif text-lg m-0">Nenhuma matéria publicada neste território ainda.</p>
      <p class="text-sm text-base-content/70 m-0 max-w-md">Regra 9: a qualidade prevalece sobre a frequência. Quando não houver absurdo bom, não publicamos.</p>
    </section>

    <nav class="flex flex-col gap-3" aria-label="Outros territórios">
      <RotuloSecao>Outros territórios</RotuloSecao>
      <ul class="flex flex-wrap gap-2">
        <li v-for="t in outros" :key="t.slug">
          <NuxtLink :to="`/t/${t.slug}`" class="btn btn-sm rounded-full btn-ghost border-base-300">{{ t.nome }}</NuxtLink>
        </li>
      </ul>
    </nav>
  </div>
</template>
