<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', soAdmin: true })
useSeoMeta({ title: 'Taxonomias' })

const { territorios, formatos, tecnicas, carregar } = useTaxonomias()
const carregando = ref(true)

onMounted(async () => {
  await carregar(true)
  carregando.value = false
})

async function renomear(tabela: 'territorios' | 'formatos' | 'tecnicas', chave: string | number, nome: string) {
  const sb = useSupabase()
  const r = tabela === 'formatos'
    ? await sb.from('formatos').update({ nome }).eq('numero', Number(chave))
    : await sb.from(tabela).update({ nome }).eq('slug', String(chave))
  if (r.error) return erro(r.error)
  await carregar(true)
  await avisar('Nome atualizado')
}

async function novaTecnica() {
  const r = await dialogo({ title: 'Nova técnica', input: 'text', inputPlaceholder: 'Nome da técnica', showCancelButton: true, confirmButtonText: 'Adicionar', inputValidator: v => (v?.trim() ? undefined : 'Escreva o nome.') })
  if (!r.isConfirmed) return
  const nome = String(r.value).trim()
  const { error } = await useSupabase().from('tecnicas').insert({ slug: slugificar(nome), nome })
  if (error) return erro(error)
  await carregar(true)
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Taxonomias" subtitulo="Territórios, formatos e técnicas do manual. Os endereços (slugs) não mudam, para não quebrar links públicos; só os nomes." />
    <AdminCarregando :carregando="carregando">
      <div class="grid lg:grid-cols-3 gap-6">
        <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
          <h2 class="font-serif font-extrabold text-lg m-0">Territórios</h2>
          <input v-for="t in territorios" :key="t.slug" :value="t.nome" class="input input-sm w-full" :aria-label="`Nome de ${t.slug}`" @change="renomear('territorios', t.slug, ($event.target as HTMLInputElement).value)">
        </section>
        <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
          <h2 class="font-serif font-extrabold text-lg m-0">Formatos</h2>
          <label v-for="f in formatos" :key="f.numero" class="flex items-center gap-2">
            <span class="font-mono text-xs w-6">{{ String(f.numero).padStart(2, '0') }}</span>
            <input :value="f.nome" class="input input-sm w-full" @change="renomear('formatos', f.numero, ($event.target as HTMLInputElement).value)">
          </label>
        </section>
        <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
          <div class="flex items-center justify-between"><h2 class="font-serif font-extrabold text-lg m-0">Técnicas</h2><button class="btn btn-xs" @click="novaTecnica">Adicionar</button></div>
          <input v-for="t in tecnicas" :key="t.slug" :value="t.nome" class="input input-sm w-full" :aria-label="`Nome de ${t.slug}`" @change="renomear('tecnicas', t.slug, ($event.target as HTMLInputElement).value)">
        </section>
      </div>
    </AdminCarregando>
  </div>
</template>
