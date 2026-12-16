<script setup lang="ts">
defineProps<{ titulo: string, subtitulo?: string, contagem?: number | string }>()
</script>

<template>
  <header class="flex flex-wrap items-end justify-between gap-4 mb-6">
    <div class="flex flex-col gap-1 min-w-0">
      <slot name="antes" />
      <h1 class="font-serif font-extrabold text-3xl tracking-tight m-0 flex items-baseline gap-3">
        {{ titulo }}
        <span v-if="contagem !== undefined" class="font-mono text-base font-semibold text-base-content/60">{{ contagem }}</span>
      </h1>
      <p v-if="subtitulo" class="text-sm text-base-content/75 m-0">{{ subtitulo }}</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <slot />
    </div>
  </header>
</template>
