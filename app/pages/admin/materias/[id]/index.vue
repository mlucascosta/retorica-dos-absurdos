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
const palavras = computed(() => (materia.value?.corpo ?? '').trim().split(/\s+/).filter(Boolean).length)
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
  <div>
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div v-if="materia">
        <AdminCabecalho :titulo="materia.manchete" :subtitulo="`${ROTULO_STATUS_MATERIA[materia.status]} · v${materia.versao}${alterado ? ' · alterações não salvas' : ''}`">
          <template #antes>
            <NuxtLink :to="materia.pauta_id ? `/admin/pautas/${materia.pauta_id}` : '/admin/materias'" class="text-sm no-underline">
              ← {{ materia.pauta_id ? `Pauta #${materia.pauta_id}` : 'Matérias' }}
            </NuxtLink>
          </template>
          <template v-if="editavel">
            <button class="btn btn-sm" :disabled="!alterado || salvando" @click="salvar">Salvar</button>
            <button v-if="ESTADOS_LIVRES.includes(materia.status)" class="btn btn-sm btn-primary" :disabled="!movimentosCompletos" :title="movimentosCompletos ? '' : 'Preencha os cinco movimentos'" @click="enviar">
              Enviar para controle editorial
            </button>
          </template>
          <NuxtLink v-if="['em_revisao', 'aprovada', 'publicada', 'avaliada'].includes(materia.status)" :to="`/admin/materias/${id}/revisao`" class="btn btn-sm">Controle editorial</NuxtLink>
          <button v-if="materia.status === 'publicada'" class="btn btn-sm btn-primary" @click="avaliar">Avaliar</button>
          <button v-if="ehAdmin && ESTADOS_LIVRES.includes(materia.status)" class="btn btn-sm btn-ghost" @click="descartar">Descartar</button>
        </AdminCabecalho>

        <div v-if="ESTADOS_LIVRES.includes(materia.status)" class="flex flex-wrap items-center gap-2 mb-6 text-sm">
          <span class="text-base-content/75">Etapa:</span>
          <div class="join">
            <button v-for="(r, s) in { com_angulo: '3 · Piada', formatada: '4 · Formato', rascunho: '5 · Redação' }" :key="s" class="btn btn-xs join-item" :class="{ 'btn-active btn-neutral': materia.status === s }" @click="marcar(s)">
              {{ r }}
            </button>
          </div>
        </div>

        <div class="grid xl:grid-cols-[1fr_340px] gap-6">
          <div class="flex flex-col gap-6">
            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-4">
              <TarjaFormato v-if="formatoAtual?.tarja" :texto="formatoAtual.tarja" />
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Manchete</span>
                <input v-model="materia.manchete" class="input w-full font-serif text-lg font-bold" :disabled="!editavel">
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Subtítulo</span>
                <input v-model="materia.subtitulo" class="input w-full" :disabled="!editavel">
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Endereço (slug)</span>
                <input v-model="materia.slug" class="input input-sm w-full font-mono" pattern="[a-z0-9]+(-[a-z0-9]+)*" :disabled="!editavel">
              </label>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-4">
              <h2 class="font-serif font-extrabold text-xl m-0">Cinco movimentos</h2>
              <label v-for="(m, i) in MOVIMENTOS" :key="m.campo" class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">{{ i + 1 }} · {{ m.nome }}</span>
                <textarea v-model="materia[m.campo]" class="textarea w-full" rows="3" :disabled="!editavel" />
                <span class="text-xs text-base-content/70">{{ m.pergunta }}</span>
              </label>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-2">
              <div class="flex items-baseline justify-between">
                <h2 class="font-serif font-extrabold text-xl m-0">Texto final</h2>
                <span class="font-mono text-xs text-base-content/70">{{ palavras }} palavras</span>
              </div>
              <textarea v-model="materia.corpo" class="textarea w-full font-serif text-[17px] leading-relaxed" rows="18" :disabled="!editavel" aria-label="Texto final" />
              <span class="text-xs text-base-content/70">Parágrafos separados por linha em branco. Sugestões da IA entram como comentário ao lado, nunca direto aqui.</span>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-2">
              <div class="flex items-baseline justify-between gap-2">
                <h2 class="font-serif font-extrabold text-xl m-0">Corpo em HTML (modo especial)</h2>
                <label class="flex items-center gap-2 text-sm"><input v-model="materia.especial" type="checkbox" class="checkbox checkbox-sm" :disabled="!editavel"> Reportagem especial</label>
              </div>
              <textarea v-model="materia.corpo_html" class="textarea w-full font-mono text-xs" rows="10" :disabled="!editavel" aria-label="Corpo em HTML" placeholder="<section style=&quot;…&quot;>…</section>" />
              <span class="text-xs text-base-content/70">Opcional. Quando preenchido, substitui o texto final no site. Aceita CSS inline; scripts, iframes e formulários são removidos antes de chegar ao leitor. O texto final continua obrigatório para revisão.</span>
            </section>

            <section v-if="materia.categoria === 'A'" class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-2">
              <h2 class="font-serif font-extrabold text-xl m-0">Ponto de partida real</h2>
              <textarea v-model="materia.ponto_de_partida" class="textarea w-full" rows="3" maxlength="1500" :disabled="!editavel" aria-label="Ponto de partida real" placeholder="O que é fato: … O que é sátira: …" />
              <span class="text-xs text-base-content/70">Aparece no fim da matéria, com as fontes confirmadas da pauta. O leitor precisa saber o que é real.</span>
            </section>

            <LinhaDoTempoEditor :materia-id="id" :editavel="ESTADOS_LIVRES.includes(materia.status)" />
          </div>

          <aside class="flex flex-col gap-6">
            <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-3">
              <h2 class="font-serif font-extrabold text-lg m-0">Classificação</h2>
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold">Formato</span>
                <select v-model.number="materia.formato" class="select select-sm w-full" :disabled="!editavel">
                  <option v-for="f in formatos" :key="f.numero" :value="f.numero">{{ String(f.numero).padStart(2, '0') }} · {{ f.nome }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold">Técnica predominante</span>
                <select v-model="materia.tecnica" class="select select-sm w-full" :disabled="!editavel">
                  <option :value="null">—</option>
                  <option v-for="t in tecnicas" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold">Técnica complementar</span>
                <select v-model="materia.tecnica_complementar" class="select select-sm w-full" :disabled="!editavel">
                  <option :value="null">—</option>
                  <option v-for="t in tecnicas" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold">Território</span>
                <select v-model="materia.territorio" class="select select-sm w-full" :disabled="!editavel">
                  <option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                </select>
              </label>
              <fieldset class="flex flex-col gap-1">
                <legend class="text-xs font-semibold mb-1">Categoria</legend>
                <div class="join">
                  <input v-for="c in ['A', 'B', 'C'] as const" :key="c" v-model="materia.categoria" type="radio" name="categoria" class="join-item btn btn-sm" :value="c" :aria-label="c" :disabled="!editavel || (c === 'A' && !materia.pauta_id)">
                </div>
              </fieldset>
              <label class="flex flex-col gap-1">
                <span class="text-xs font-semibold">Alvo (regra 2)</span>
                <input v-model="materia.alvo_descricao" class="input input-sm w-full" placeholder="Ex.: Empresa · instituição financeira" :disabled="!editavel">
              </label>
              <label class="flex items-center gap-2 text-sm"><input v-model="materia.alvo_identificavel" type="checkbox" class="checkbox checkbox-sm" :disabled="!editavel"> Alvo identificável</label>
              <label class="flex items-center gap-2 text-sm"><input v-model="materia.pessoa_identificavel" type="checkbox" class="checkbox checkbox-sm" :disabled="!editavel"> Pessoa real identificável</label>
              <label class="flex items-center gap-2 text-sm"><input v-model="materia.imagem_ia" type="checkbox" class="checkbox checkbox-sm" :disabled="!editavel"> Imagem gerada por IA</label>
              <label class="flex items-center gap-2 text-sm"><input v-model="materia.anuncios_ativos" type="checkbox" class="checkbox checkbox-sm" :disabled="!editavel"> Exibir anúncios</label>
              <input v-if="!materia.anuncios_ativos" v-model="materia.motivo_sem_ads" class="input input-xs w-full" placeholder="Motivo sem anúncios (opcional)" :disabled="!editavel" aria-label="Motivo sem anúncios">
            </section>

            <SugestoesIa :materia-id="id" />

            <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
              <h2 class="font-serif font-extrabold text-lg m-0">Versões</h2>
              <ul class="text-sm flex flex-col gap-1 m-0 p-0 list-none max-h-60 overflow-y-auto">
                <li v-for="v in versoes" :key="v.numero" class="flex justify-between gap-2">
                  <span class="font-mono">v{{ v.numero }}</span>
                  <span class="text-base-content/70 truncate">{{ v.autor?.nome ?? '—' }} · {{ new Date(v.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}</span>
                </li>
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </AdminCarregando>
  </div>
</template>
