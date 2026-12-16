<script setup lang="ts">
defineProps<{ carregando: boolean, falha?: string | null }>()
</script>

<template>
  <div v-if="carregando" class="flex items-center gap-3 text-base-content/70 py-10" role="status">
    <span class="loading loading-spinner loading-sm" /> Carregando…
  </div>
  <div v-else-if="falha" role="alert" class="alert alert-error">
    <span>{{ falha }}</span>
  </div>
  <slot v-else />
</template>
