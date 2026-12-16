<script setup lang="ts">
interface Resumo {
  slug: string
  manchete: string
  subtitulo: string | null
  formato: number
  territorio: string
  publicada_em: string
}
const props = withDefaults(defineProps<{ materia: Resumo, destaque?: boolean }>(), { destaque: false })
const formato = computed(() => formatos.find(f => f.numero === props.materia.formato))
const territorio = computed(() => territorios.find(t => t.slug === props.materia.territorio))
</script>

<template>
  <article class="h-full rounded-box border border-base-300 bg-base-100 flex flex-col gap-3 hover:bg-base-200/60 transition-colors" :class="destaque ? 'p-6 md:p-10' : 'p-5'">
    <div class="flex items-center gap-2 flex-wrap">
      <SeloSatira />
      <RotuloSecao>{{ territorio?.nome }} · {{ formato?.nome }}</RotuloSecao>
    </div>
    <NuxtLink :to="`/m/${materia.slug}`" class="no-underline text-base-content">
      <component :is="destaque ? 'h2' : 'h3'" class="font-serif font-extrabold tracking-tight m-0 hover:underline" :class="destaque ? 'text-3xl md:text-[44px] leading-[1.08]' : 'text-xl leading-snug'">
        {{ materia.manchete }}
      </component>
    </NuxtLink>
    <p v-if="materia.subtitulo" class="font-serif italic text-base-content/80 m-0" :class="destaque ? 'text-lg' : 'text-sm'">{{ materia.subtitulo }}</p>
    <span class="text-xs text-base-content/70 mt-auto">{{ dataPublicacao(materia.publicada_em) }}</span>
  </article>
</template>
