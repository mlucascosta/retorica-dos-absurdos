<script setup lang="ts">
/**
 * Linha do tempo vertical. Lista ordenada (<ol>) com <time>: leitores de tela anunciam a ordem e a data.
 * Cada marco traz a fonte; marco sem fonte aparece sem link, nunca com fonte inventada.
 */
interface Marco {
  id: number
  data: string
  precisao: 'dia' | 'mes' | 'ano'
  fato: string
  fonte_nome: string | null
  fonte_url: string | null
  materia?: { slug: string, manchete: string } | null
}

defineProps<{ marcos: Marco[], mostrarMateria?: boolean }>()

function dominio(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  }
  catch {
    return url
  }
}
</script>

<template>
  <ol class="relative m-0 p-0 list-none border-l-2 border-base-300 ml-2 flex flex-col gap-6">
    <li v-for="m in marcos" :key="m.id" class="relative pl-6">
      <span class="absolute -left-[7px] top-1.5 size-3 rounded-full bg-primary ring-4 ring-base-100" aria-hidden="true" />
      <time :datetime="m.data" class="font-mono text-xs uppercase tracking-wider text-base-content/70">{{ dataDoMarco(m.data, m.precisao) }}</time>
      <p class="m-0 mt-1 font-serif text-[17px] leading-snug">{{ m.fato }}</p>
      <p v-if="m.fonte_nome || m.fonte_url || (mostrarMateria && m.materia)" class="m-0 mt-1 text-sm text-base-content/75 flex flex-wrap gap-x-3">
        <span v-if="m.fonte_url">
          <span class="font-mono text-xs uppercase tracking-wider">fonte</span>
          <a :href="m.fonte_url" rel="noopener noreferrer nofollow" target="_blank">{{ m.fonte_nome || dominio(m.fonte_url) }}</a>
        </span>
        <span v-else-if="m.fonte_nome"><span class="font-mono text-xs uppercase tracking-wider">fonte</span> {{ m.fonte_nome }}</span>
        <NuxtLink v-if="mostrarMateria && m.materia" :to="`/m/${m.materia.slug}`">na matéria “{{ m.materia.manchete }}”</NuxtLink>
      </p>
    </li>
  </ol>
</template>
