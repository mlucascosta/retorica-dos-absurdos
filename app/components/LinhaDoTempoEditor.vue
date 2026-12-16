<script setup lang="ts">
import type { Database } from '~/types/banco'

/**
 * Marcos da linha do tempo de uma matéria. Edita só nas etapas 3 a 5; o banco congela depois (gatilho).
 * "Colar vários" aceita uma linha por marco: data | fato | fonte | https://url
 * Datas: 2026-12-16, 16/12/2026, 2026-12, 12/2026 ou 2026 (a precisão sai do formato).
 */
type Marco = Database['public']['Tables']['linha_do_tempo']['Row']

const props = defineProps<{ materiaId: number, editavel: boolean }>()

const marcos = ref<Marco[]>([])
const novo = reactive({ data: '', precisao: 'dia' as Precisao, fato: '', fonte_nome: '', fonte_url: '' })
const colagem = ref('')
const ocupado = ref(false)

async function buscar() {
  const { data, error } = await useSupabase().from('linha_do_tempo').select('*').eq('materia_id', props.materiaId).order('data').order('id')
  if (error) return erro(error)
  marcos.value = data ?? []
}
onMounted(buscar)

async function incluir(lista: LinhaColada[]) {
  ocupado.value = true
  try {
    const { error } = await useSupabase().from('linha_do_tempo').insert(lista.map(l => ({ ...l, materia_id: props.materiaId })))
    if (error) throw error
    await buscar()
    return true
  }
  catch (e) {
    await erro(e)
    return false
  }
  finally {
    ocupado.value = false
  }
}

async function adicionar() {
  const data = novo.precisao === 'dia' ? novo.data : novo.precisao === 'mes' ? `${novo.data.slice(0, 7)}-01` : `${novo.data.slice(0, 4)}-01-01`
  if (!data || novo.fato.trim().length < 3) return avisar('Preencha data e fato')
  const ok = await incluir([{ data, precisao: novo.precisao, fato: novo.fato.trim(), fonte_nome: novo.fonte_nome.trim() || null, fonte_url: novo.fonte_url.trim() || null }])
  if (ok) Object.assign(novo, { data: '', fato: '', fonte_nome: '', fonte_url: '' })
}

async function colar() {
  const { linhas, erros } = lerColagem(colagem.value)
  if (erros.length) return erro(new Error(erros.slice(0, 5).join('\n')))
  if (!linhas.length) return
  if (!await confirmar(`Incluir ${linhas.length} marcos?`, 'Confira datas e fontes antes: depois da publicação a linha do tempo congela.', 'Incluir')) return
  if (await incluir(linhas)) colagem.value = ''
}

async function remover(m: Marco) {
  if (!await confirmar('Remover este marco?', m.fato, 'Remover', true)) return
  const { error } = await useSupabase().from('linha_do_tempo').delete().eq('id', m.id)
  if (error) return erro(error)
  await buscar()
}
</script>

<template>
  <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-4">
    <div class="flex items-baseline justify-between gap-2">
      <h2 class="font-serif font-extrabold text-xl m-0">Linha do tempo</h2>
      <span class="font-mono text-xs text-base-content/70">{{ marcos.length }} marcos</span>
    </div>
    <p class="text-xs text-base-content/70 m-0">
      Só fatos, cada um com fonte. Aparece na matéria e em /linha-do-tempo quando ela for ao ar, e congela a partir daí.
    </p>

    <ul v-if="marcos.length" class="m-0 p-0 list-none flex flex-col divide-y divide-base-300 text-sm">
      <li v-for="m in marcos" :key="m.id" class="py-2 flex gap-3 items-start">
        <span class="font-mono text-xs w-24 shrink-0 pt-0.5">{{ dataDoMarco(m.data, m.precisao) }}</span>
        <span class="flex-1 min-w-0">
          {{ m.fato }}
          <span v-if="m.fonte_nome || m.fonte_url" class="block text-xs text-base-content/70 truncate">
            {{ m.fonte_nome }}<template v-if="m.fonte_url"> · <a :href="m.fonte_url" target="_blank" rel="noopener noreferrer">{{ m.fonte_url }}</a></template>
          </span>
          <span v-else class="block text-xs text-warning">sem fonte</span>
        </span>
        <button v-if="editavel" class="btn btn-xs btn-ghost" :aria-label="`Remover marco ${m.fato}`" @click="remover(m)">
          <Icon name="ion:trash-outline" />
        </button>
      </li>
    </ul>

    <form v-if="editavel" class="grid sm:grid-cols-[140px_110px_1fr] gap-2" @submit.prevent="adicionar">
      <input v-model="novo.data" type="date" class="input input-sm" aria-label="Data" required>
      <select v-model="novo.precisao" class="select select-sm" aria-label="Precisão da data">
        <option value="dia">dia</option>
        <option value="mes">só mês</option>
        <option value="ano">só ano</option>
      </select>
      <input v-model="novo.fato" class="input input-sm" maxlength="280" placeholder="Fato (até 280 caracteres)" aria-label="Fato" required>
      <input v-model="novo.fonte_nome" class="input input-sm sm:col-span-2" maxlength="120" placeholder="Nome da fonte" aria-label="Nome da fonte">
      <div class="flex gap-2">
        <input v-model="novo.fonte_url" type="url" pattern="https://.*" class="input input-sm flex-1" placeholder="https://…" aria-label="Endereço da fonte">
        <button class="btn btn-sm btn-primary" :disabled="ocupado">Adicionar</button>
      </div>
    </form>

    <details v-if="editavel" class="text-sm">
      <summary class="cursor-pointer font-semibold">Colar vários marcos</summary>
      <div class="flex flex-col gap-2 mt-2">
        <textarea v-model="colagem" class="textarea w-full font-mono text-xs" rows="6" aria-label="Marcos colados" placeholder="2026-12-16 | Lei 15.588 publicada | Senado Notícias | https://www12.senado.leg.br/…&#10;06/2026 | Picanha a R$ 72,38/kg no atacado | CNN Brasil | https://…&#10;2019 | Surge o meme “eat the bugs” | NPR | https://…" />
        <span class="text-xs text-base-content/70">Uma linha por marco: data | fato | fonte | https://url. Datas: 2026-12-16, 16/12/2026, 2026-12, 12/2026 ou 2026.</span>
        <button class="btn btn-sm self-start" :disabled="ocupado || !colagem.trim()" @click="colar">Incluir</button>
      </div>
    </details>
  </section>
</template>
