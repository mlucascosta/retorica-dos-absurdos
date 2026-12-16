<script setup lang="ts">
import type { Database } from '~/types/banco'

definePageMeta({ layout: 'admin', middleware: 'admin' })

type Materia = Database['public']['Tables']['materias']['Row']
const CAMPOS_EDITAVEIS = [
  'slug', 'manchete', 'subtitulo', 'mov_realidade', 'mov_contradicao', 'mov_extrapolacao', 'mov_escalada', 'mov_arremate',
  'corpo', 'formato', 'tecnica', 'tecnica_complementar', 'territorio', 'categoria', 'alvo_descricao', 'alvo_identificavel',
  'pessoa_identificavel', 'imagem_ia', 'anuncios_ativos', 'motivo_sem_ads', 'ponto_de_partida', 'especial', 'corpo_html',
] as const

const route = useRoute()
const id = Number(route.params.id)
const { territorios, formatos, tecnicas, carregar: carregarTax } = useTaxonomias()
const { ehAdmin } = useSessao()
const materia = ref<Materia | null>(null)
const original = ref('')
const versoes = ref<{ numero: number, criado_em: string, autor: { nome: string } | null }[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)
const salvando = ref(false)

useSeoMeta({ title: () => materia.value?.manchete ?? 'Matéria' })

const ESTADOS_LIVRES: StatusMateria[] = ['com_angulo', 'formatada', 'rascunho']
const editavel = computed(() => !!materia.value && [...ESTADOS_LIVRES, 'em_revisao', 'aprovada'].includes(materia.value.status))
const alterado = computed(() => !!materia.value && JSON.stringify(recorte(materia.value)) !== original.value)
const palavras = computed(() => {
  const html = materia.value?.corpo_html
  const texto = html ? html.replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ') : (materia.value?.corpo ?? '')
  return texto.trim().split(/\s+/).filter(Boolean).length
})
const movimentosCompletos = computed(() => MOVIMENTOS.every(m => (materia.value?.[m.campo] ?? '').trim().length > 0))
const formatoAtual = computed(() => formatos.value.find(f => f.numero === materia.value?.formato))

type Editavel = Pick<Materia, typeof CAMPOS_EDITAVEIS[number]>
function recorte(m: Materia): Editavel {
  return Object.fromEntries(CAMPOS_EDITAVEIS.map(c => [c, m[c]])) as Editavel
}

async function buscar() {
  const sb = useSupabase()
  const [m, v] = await Promise.all([
    sb.from('materias').select('*').eq('id', id).single(),
    sb.from('materia_versoes').select('numero, criado_em, autor:profiles!materia_versoes_autor_id_fkey(nome)').eq('materia_id', id).order('numero', { ascending: false }).limit(50),
  ])
  if (m.error) throw m.error
  materia.value = m.data
  original.value = JSON.stringify(recorte(m.data))
  versoes.value = (v.data ?? []) as unknown as typeof versoes.value
}

onMounted(async () => {
  try {
    await Promise.all([carregarTax(), buscar()])
  }
  catch (e) {
    falha.value = mensagemDeErro(e)
  }
  finally {
    carregando.value = false
  }
})

onBeforeRouteLeave(async () => {
  if (alterado.value && !await confirmar('Sair sem salvar?', 'As alterações desta versão serão perdidas.', 'Sair', true)) return false
})

async function salvar() {
  if (!materia.value) return
  if (['em_revisao', 'aprovada'].includes(materia.value.status)
    && !await confirmar('Editar a versão em controle?', 'Verificações e aprovação valem para uma versão. Salvar cria uma versão nova e devolve a matéria para rascunho.', 'Salvar mesmo assim', true)) return
  salvando.value = true
  try {
    const { error } = await useSupabase().from('materias').update(recorte(materia.value)).eq('id', id)
    if (error) throw error
    await buscar()
    await avisar(`Salvo · versão ${materia.value?.versao}`)
  }
  catch (e) {
    await erro(e)
  }
  finally {
    salvando.value = false
  }
}

async function marcar(status: 'com_angulo' | 'formatada' | 'rascunho') {
  if (alterado.value) await salvar()
  const { error } = await useSupabase().rpc('marcar_etapa', { p_materia_id: id, p_status: status })
  if (error) return erro(error)
  await buscar()
}

async function enviar() {
  if (alterado.value) await salvar()
  if (!await confirmar('Enviar para controle editorial?', 'A direção revisa as 4 verificações e a matriz de risco antes de publicar.', 'Enviar')) return
  const { error } = await useSupabase().rpc('enviar_para_revisao', { p_materia_id: id })
  if (error) return erro(error)
  await avisar('Enviada para controle editorial')
  await navigateTo(`/admin/materias/${id}/revisao`)
}

async function descartar() {
  const motivo = await pedirMotivo('Descartar matéria')
  if (!motivo) return
  const { error } = await useSupabase().rpc('descartar_materia', { p_materia_id: id, p_motivo: motivo })
  if (error) return erro(error)
  await buscar()
}

async function avaliar() {
  const nota = await pedirMotivo('Avaliar matéria (passo 8)', 'O que funcionou, o que não funcionou, como o público leu.', 'Registrar avaliação')
  if (!nota) return
  const { error } = await useSupabase().rpc('avaliar_materia', { p_materia_id: id, p_nota: nota })
  if (error) return erro(error)
  await buscar()
}
</script>

<template>
  <div class="-mt-2">
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div v-if="materia" class="flex flex-col gap-6">
        <!-- Barra fixa: onde estou, estado e ações -->
        <div class="sticky top-0 z-20 -mx-4 lg:-mx-8 px-4 lg:px-8 py-2.5 bg-base-100/90 backdrop-blur border-b border-base-300 flex flex-wrap items-center gap-x-4 gap-y-2">
          <NuxtLink :to="materia.pauta_id ? `/admin/pautas/${materia.pauta_id}` : '/admin/materias'" class="btn btn-ghost btn-sm btn-square" :aria-label="materia.pauta_id ? `Voltar à pauta #${materia.pauta_id}` : 'Voltar às matérias'">
            <Icon name="ion:arrow-back-outline" class="text-lg" />
          </NuxtLink>
          <div class="flex items-center gap-2 min-w-0 text-sm">
            <span class="badge badge-sm" :class="materia.status === 'publicada' ? 'badge-success' : materia.status === 'em_revisao' || materia.status === 'aprovada' ? 'badge-warning' : 'badge-ghost'">{{ ROTULO_STATUS_MATERIA[materia.status] }}</span>
            <span class="font-mono text-xs text-base-content/60">v{{ materia.versao }}</span>
            <span v-if="alterado" class="flex items-center gap-1.5 text-xs text-warning-content/90"><span class="size-2 rounded-full bg-warning" aria-hidden="true" />Não salvo</span>
            <span v-else class="flex items-center gap-1.5 text-xs text-base-content/60"><Icon name="ion:cloud-done-outline" />Salvo</span>
          </div>
          <div class="ml-auto flex flex-wrap items-center gap-2">
            <NuxtLink v-if="['publicada', 'avaliada'].includes(materia.status)" :to="`/m/${materia.slug}`" target="_blank" class="btn btn-ghost btn-sm"><Icon name="ion:open-outline" />Ver no site</NuxtLink>
            <button v-if="ehAdmin && ESTADOS_LIVRES.includes(materia.status)" class="btn btn-ghost btn-sm text-error" @click="descartar"><Icon name="ion:trash-outline" />Descartar</button>
            <NuxtLink v-if="['em_revisao', 'aprovada', 'publicada', 'avaliada'].includes(materia.status)" :to="`/admin/materias/${id}/revisao`" class="btn btn-sm"><Icon name="ion:shield-checkmark-outline" />Controle editorial</NuxtLink>
            <button v-if="materia.status === 'publicada'" class="btn btn-sm" @click="avaliar">Avaliar</button>
            <template v-if="editavel">
              <button class="btn btn-sm" :disabled="!alterado || salvando" @click="salvar">
                <span v-if="salvando" class="loading loading-spinner loading-xs" />Salvar
              </button>
              <button v-if="ESTADOS_LIVRES.includes(materia.status)" class="btn btn-sm btn-primary" :disabled="!movimentosCompletos" :title="movimentosCompletos ? '' : 'Preencha o roteiro da piada (cinco movimentos)'" @click="enviar">
                <Icon name="ion:paper-plane" />Enviar para controle
              </button>
            </template>
          </div>
        </div>

        <div class="grid xl:grid-cols-[minmax(0,1fr)_320px] gap-8 items-start">
          <!-- Coluna de escrita -->
          <main class="flex flex-col gap-6 min-w-0 max-w-[860px] w-full mx-auto">
            <TarjaFormato v-if="formatoAtual?.tarja" :texto="formatoAtual.tarja" />
            <div class="flex flex-col gap-2">
              <textarea
                v-model="materia.manchete" rows="1" class="w-full resize-none bg-transparent border-0 outline-none font-serif font-extrabold text-3xl md:text-[40px] leading-[1.1] tracking-tight placeholder:text-base-content/30 field-sizing-content"
                placeholder="Manchete" aria-label="Manchete" :disabled="!editavel"
              />
              <textarea
                v-model="materia.subtitulo" rows="1" class="w-full resize-none bg-transparent border-0 outline-none font-serif italic text-xl text-base-content/80 placeholder:text-base-content/30 field-sizing-content"
                placeholder="Subtítulo (opcional)" aria-label="Subtítulo" :disabled="!editavel"
              />
            </div>

            <ClientOnly>
              <EditorMateria v-model="materia.corpo_html" :editavel="editavel" :texto-inicial="materia.corpo" @texto="materia.corpo = $event" />
              <template #fallback>
                <AdminCarregando :carregando="true" />
              </template>
            </ClientOnly>

            <details class="collapse collapse-arrow bg-base-100 border border-base-300" :open="!movimentosCompletos">
              <summary class="collapse-title font-semibold flex items-center gap-2">
                Roteiro da piada · cinco movimentos
                <span class="badge badge-sm" :class="movimentosCompletos ? 'badge-success' : 'badge-ghost'">{{ MOVIMENTOS.filter(m => (materia?.[m.campo] ?? '').trim()).length }}/5</span>
              </summary>
              <div class="collapse-content flex flex-col gap-4">
                <label v-for="(m, i) in MOVIMENTOS" :key="m.campo" class="flex flex-col gap-1.5">
                  <span class="text-sm font-semibold">{{ i + 1 }} · {{ m.nome }} <span class="font-normal text-base-content/60">— {{ m.pergunta }}</span></span>
                  <textarea v-model="materia[m.campo]" class="textarea w-full field-sizing-content min-h-16" :disabled="!editavel" />
                </label>
              </div>
            </details>

            <details v-if="materia.categoria === 'A'" class="collapse collapse-arrow bg-base-100 border border-base-300" open>
              <summary class="collapse-title font-semibold">Ponto de partida real</summary>
              <div class="collapse-content flex flex-col gap-2">
                <textarea v-model="materia.ponto_de_partida" class="textarea w-full field-sizing-content min-h-20" maxlength="1500" :disabled="!editavel" aria-label="Ponto de partida real" placeholder="O que é fato: … O que é sátira: …" />
                <span class="text-xs text-base-content/70">Aparece no fim da matéria, com as fontes confirmadas da pauta. O leitor precisa saber o que é real.</span>
              </div>
            </details>

            <LinhaDoTempoEditor :materia-id="id" :editavel="ESTADOS_LIVRES.includes(materia.status)" />
          </main>

          <!-- Painel de configurações -->
          <aside class="flex flex-col gap-3 xl:sticky xl:top-16">
            <details class="collapse collapse-arrow bg-base-100 border border-base-300" open>
              <summary class="collapse-title text-sm font-bold uppercase tracking-wider">Publicação</summary>
              <div class="collapse-content flex flex-col gap-3 text-sm">
                <div v-if="ESTADOS_LIVRES.includes(materia.status)" class="flex flex-col gap-1.5">
                  <span class="text-xs font-semibold text-base-content/70">Etapa</span>
                  <ul class="steps steps-horizontal w-full text-xs">
                    <li
                      v-for="(r, s) in { com_angulo: 'Piada', formatada: 'Formato', rascunho: 'Redação' }" :key="s"
                      class="step cursor-pointer" :class="{ 'step-primary': ESTADOS_LIVRES.indexOf(materia.status) >= ESTADOS_LIVRES.indexOf(s) }"
                      role="button" tabindex="0" @click="marcar(s)" @keydown.enter="marcar(s)"
                    >
                      {{ r }}
                    </li>
                  </ul>
                </div>
                <label class="flex flex-col gap-1">
                  <span class="text-xs font-semibold text-base-content/70">Endereço</span>
                  <div class="join w-full">
                    <span class="join-item px-2 flex items-center bg-base-200 border border-base-300 font-mono text-xs text-base-content/60">/m/</span>
                    <input v-model="materia.slug" class="input input-sm join-item w-full font-mono" pattern="[a-z0-9]+(-[a-z0-9]+)*" :disabled="!editavel">
                  </div>
                </label>
                <label class="flex items-center justify-between gap-2">
                  <span>Reportagem especial <span class="text-xs text-base-content/60">(página larga)</span></span>
                  <input v-model="materia.especial" type="checkbox" class="toggle toggle-sm toggle-primary" :disabled="!editavel">
                </label>
                <div class="flex justify-between text-xs text-base-content/70 border-t border-base-300 pt-2">
                  <span>{{ palavras }} palavras</span>
                  <span>~{{ Math.max(1, Math.round(palavras / 200)) }} min de leitura</span>
                </div>
              </div>
            </details>

            <details class="collapse collapse-arrow bg-base-100 border border-base-300" open>
              <summary class="collapse-title text-sm font-bold uppercase tracking-wider">Classificação</summary>
              <div class="collapse-content flex flex-col gap-3">
                <label class="flex flex-col gap-1">
                  <span class="text-xs font-semibold text-base-content/70">Formato</span>
                  <select v-model.number="materia.formato" class="select select-sm w-full" :disabled="!editavel">
                    <option v-for="f in formatos" :key="f.numero" :value="f.numero">{{ String(f.numero).padStart(2, '0') }} · {{ f.nome }}</option>
                  </select>
                </label>
                <label class="flex flex-col gap-1">
                  <span class="text-xs font-semibold text-base-content/70">Território</span>
                  <select v-model="materia.territorio" class="select select-sm w-full" :disabled="!editavel">
                    <option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                  </select>
                </label>
                <div class="grid grid-cols-2 gap-2">
                  <label class="flex flex-col gap-1">
                    <span class="text-xs font-semibold text-base-content/70">Técnica</span>
                    <select v-model="materia.tecnica" class="select select-sm w-full" :disabled="!editavel">
                      <option :value="null">—</option>
                      <option v-for="t in tecnicas" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                    </select>
                  </label>
                  <label class="flex flex-col gap-1">
                    <span class="text-xs font-semibold text-base-content/70">Complementar</span>
                    <select v-model="materia.tecnica_complementar" class="select select-sm w-full" :disabled="!editavel">
                      <option :value="null">—</option>
                      <option v-for="t in tecnicas" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                    </select>
                  </label>
                </div>
                <fieldset class="flex flex-col gap-1">
                  <legend class="text-xs font-semibold text-base-content/70 mb-1">Categoria</legend>
                  <div class="join w-full">
                    <input v-for="c in ['A', 'B', 'C'] as const" :key="c" v-model="materia.categoria" type="radio" name="categoria" class="join-item btn btn-sm flex-1" :value="c" :aria-label="c" :disabled="!editavel || (c === 'A' && !materia.pauta_id)">
                  </div>
                  <span class="text-[11px] text-base-content/60">A: alvo real nomeado · B: tema real sem alvo · C: ficção</span>
                </fieldset>
                <label class="flex flex-col gap-1">
                  <span class="text-xs font-semibold text-base-content/70">Alvo (regra 2)</span>
                  <input v-model="materia.alvo_descricao" class="input input-sm w-full" placeholder="Ex.: Empresa · instituição financeira" :disabled="!editavel">
                </label>
                <div class="flex flex-col gap-2 text-sm">
                  <label class="flex items-center justify-between gap-2">Alvo identificável <input v-model="materia.alvo_identificavel" type="checkbox" class="toggle toggle-sm" :disabled="!editavel"></label>
                  <label class="flex items-center justify-between gap-2">Pessoa real identificável <input v-model="materia.pessoa_identificavel" type="checkbox" class="toggle toggle-sm" :disabled="!editavel"></label>
                  <label class="flex items-center justify-between gap-2">Imagem gerada por IA <input v-model="materia.imagem_ia" type="checkbox" class="toggle toggle-sm" :disabled="!editavel"></label>
                  <label class="flex items-center justify-between gap-2">Exibir anúncios <input v-model="materia.anuncios_ativos" type="checkbox" class="toggle toggle-sm" :disabled="!editavel"></label>
                  <input v-if="!materia.anuncios_ativos" v-model="materia.motivo_sem_ads" class="input input-xs w-full" placeholder="Motivo sem anúncios (opcional)" :disabled="!editavel" aria-label="Motivo sem anúncios">
                </div>
              </div>
            </details>

            <SugestoesIa :materia-id="id" />

            <details class="collapse collapse-arrow bg-base-100 border border-base-300">
              <summary class="collapse-title text-sm font-bold uppercase tracking-wider">Versões <span class="font-mono font-normal normal-case text-base-content/60">({{ versoes.length }})</span></summary>
              <div class="collapse-content">
                <ul class="text-sm flex flex-col gap-1 m-0 p-0 list-none max-h-60 overflow-y-auto">
                  <li v-for="v in versoes" :key="v.numero" class="flex justify-between gap-2">
                    <span class="font-mono">v{{ v.numero }}</span>
                    <span class="text-base-content/70 truncate">{{ v.autor?.nome ?? 'Sistema' }} · {{ new Date(v.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}</span>
                  </li>
                </ul>
              </div>
            </details>
          </aside>
        </div>
      </div>
    </AdminCarregando>
  </div>
</template>
