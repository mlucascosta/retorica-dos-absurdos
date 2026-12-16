<script setup lang="ts">
useSeoMeta({
  title: 'Linha do tempo',
  description: 'Os fatos por trás das matérias do Retórica dos Absurdos, em ordem, com data e fonte.',
})

const { data: marcos } = await useFetch('/api/publico/linha-do-tempo', { key: 'linha-do-tempo', default: () => [] })
const porAno = computed(() => {
  const grupos = new Map<string, typeof marcos.value>()
  for (const m of marcos.value ?? []) {
    const ano = m.data.slice(0, 4)
    grupos.set(ano, [...(grupos.get(ano) ?? []), m])
  }
  return [...grupos.entries()]
})
</script>

<template>
  <div class="flex flex-col gap-10 max-w-3xl">
    <header class="flex flex-col gap-3">
      <RotuloSecao>Fatos, não piadas</RotuloSecao>
      <h1 class="font-serif font-extrabold text-4xl md:text-5xl tracking-tight m-0">Linha do tempo</h1>
      <p class="font-serif text-lg text-base-content/80 m-0">
        A sátira vive do contraste com a realidade. Aqui fica só a realidade: os marcos que sustentam cada matéria,
        com data e fonte. A ironia fica nas matérias.
      </p>
    </header>

    <p v-if="!porAno.length" class="text-base-content/70 border-y border-base-300 py-8 text-center m-0">
      A primeira linha do tempo entra no ar com a primeira grande matéria.
    </p>

    <section v-for="[ano, lista] in porAno" :key="ano" class="flex flex-col gap-4" :aria-labelledby="`ano-${ano}`">
      <h2 :id="`ano-${ano}`" class="font-serif font-extrabold text-3xl m-0">{{ ano }}</h2>
      <LinhaDoTempo :marcos="lista ?? []" mostrar-materia />
    </section>
  </div>
</template>
