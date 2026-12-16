<script setup lang="ts">
import type { Database } from '~/types/banco'

definePageMeta({ layout: 'admin', middleware: 'admin' })

type Materia = Database['public']['Tables']['materias']['Row']
type Matriz = Pick<Database['public']['Tables']['matriz_risco']['Row'], 'aparencia_fisica' | 'menores_ou_familiares' | 'vitimas_identificaveis' | 'pessoa_privada' | 'instituicao_real'>
interface Assinatura { revisor_id: string, versao: number, decisao: 'aprovar' | 'devolver', comentario: string | null, assinado_em: string }

const route = useRoute()
const id = Number(route.params.id)
const { perfil, ehAdmin, ehRedacao, ehRevisor } = useSessao()
const { nomeFormato, nomeTecnica, nomeTerritorio, carregar: carregarTax } = useTaxonomias()

const materia = ref<Materia | null>(null)
const checks = reactive<Record<TipoVerificacao, Record<string, boolean>>>({ factual: {}, humoristica: {}, responsabilidade: {}, editorial: {} })
const salvas = ref<Partial<Record<TipoVerificacao, boolean>>>({})
const matriz = reactive<Matriz>({ aparencia_fisica: false, menores_ou_familiares: false, vitimas_identificaveis: false, pessoa_privada: false, instituicao_real: 'nenhuma' })
const matrizSalva = ref(false)
const exigeRevisor = ref(false)
const revisores = ref<{ id: string, nome: string }[]>([])
const atribuidos = ref<{ revisor_id: string, nome?: string }[]>([])
const assinaturas = ref<Assinatura[]>([])
const pendencias = ref<string[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)

useSeoMeta({ title: () => (materia.value ? `Controle · ${materia.value.manchete}` : 'Controle editorial') })

const emRevisao = computed(() => materia.value?.status === 'em_revisao')
const minhaAssinatura = computed(() => assinaturas.value.find(a => a.revisor_id === perfil.value?.id && a.versao === materia.value?.versao))
const riscoBloqueante = computed(() => matriz.menores_ou_familiares || matriz.vitimas_identificaveis)

const paragrafos = computed(() => (materia.value?.corpo ?? '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean))

async function buscar() {
  const sb = useSupabase()
  const m = await sb.from('materias').select('*').eq('id', id).single()
  if (m.error) throw m.error
  materia.value = m.data
  const versao = m.data.versao

  const [v, r, at, as] = await Promise.all([
    sb.from('verificacoes').select('tipo, itens, ok').eq('materia_id', id).eq('versao', versao),
    sb.from('matriz_risco').select('aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real').eq('materia_id', id).eq('versao', versao).maybeSingle(),
    sb.from('revisores_atribuidos').select('revisor_id').eq('materia_id', id),
    sb.from('assinaturas_revisor').select('revisor_id, versao, decisao, comentario, assinado_em').eq('materia_id', id).order('assinado_em', { ascending: false }),
  ])
  for (const tipo of Object.keys(VERIFICACOES) as TipoVerificacao[]) {
    const salva = v.data?.find(x => x.tipo === tipo)
    checks[tipo] = { ...((salva?.itens as Record<string, boolean> | undefined) ?? {}) }
    salvas.value[tipo] = salva?.ok
  }
  if (r.data) Object.assign(matriz, r.data)
  matrizSalva.value = !!r.data
  atribuidos.value = at.data ?? []
  assinaturas.value = (as.data ?? []) as Assinatura[]

  if (ehRedacao.value) {
    const [e, p, rv] = await Promise.all([
      sb.rpc('exige_revisor', { p_materia_id: id }),
      sb.rpc('pendencias_aprovacao', { p_materia_id: id }),
      sb.from('profiles').select('id, nome').eq('papel', 'revisor_externo').eq('ativo', true).order('nome'),
    ])
    exigeRevisor.value = !!e.data
    pendencias.value = p.data ?? []
    revisores.value = rv.data ?? []
    atribuidos.value = atribuidos.value.map(a => ({ ...a, nome: revisores.value.find(r => r.id === a.revisor_id)?.nome }))
  }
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

// Verificações (redação, na versão atual) -------------------------------------------------
async function salvarVerificacao(tipo: TipoVerificacao) {
  if (!materia.value || !perfil.value) return
  const sb = useSupabase()
  const itens = { ...checks[tipo] }
  const ok = verificacaoOk(itens, tipo)
  const base = { itens, ok, por: perfil.value.id }
  const upd = await sb.from('verificacoes').update({ ...base, em: new Date().toISOString() })
    .eq('materia_id', id).eq('versao', materia.value.versao).eq('tipo', tipo).select('tipo')
  if (upd.error) return erro(upd.error)
  if (!upd.data?.length) {
    const ins = await sb.from('verificacoes').insert({ materia_id: id, versao: materia.value.versao, tipo, ...base })
    if (ins.error) return erro(ins.error)
  }
  await avisar(ok ? `${VERIFICACOES[tipo].nome}: ok` : `${VERIFICACOES[tipo].nome}: registrada com pendências`, ok ? 'success' : 'warning')
  await buscar()
}

async function salvarMatriz() {
  if (!materia.value || !perfil.value) return
  const sb = useSupabase()
  const base = { ...matriz, por: perfil.value.id }
  const upd = await sb.from('matriz_risco').update({ ...base, em: new Date().toISOString() }).eq('materia_id', id).eq('versao', materia.value.versao).select('materia_id')
  if (upd.error) return erro(upd.error)
  if (!upd.data?.length) {
    const ins = await sb.from('matriz_risco').insert({ materia_id: id, versao: materia.value.versao, ...base })
    if (ins.error) return erro(ins.error)
  }
  await avisar('Matriz de risco salva')
  await buscar()
}

// Revisor externo ---------------------------------------------------------------
async function dispensar() {
  const justificativa = await pedirMotivo('Dispensar revisor externo',
    'Só para pessoas públicas com prova arquivada. Diga quem são e qual fonte prova o que disseram ou fizeram (mínimo 80 caracteres). Fica no log e aparece na matéria.',
    'Dispensar')
  if (!justificativa) return
  const { error } = await useSupabase().rpc('dispensar_revisor', { p_materia_id: id, p_justificativa: justificativa })
  if (error) return erro(error)
  await avisar('Revisor dispensado nesta versão')
  await buscar()
}

const revisorEscolhido = ref('')
async function atribuir() {
  if (!revisorEscolhido.value) return
  const { error } = await useSupabase().rpc('atribuir_revisor', { p_materia_id: id, p_revisor_id: revisorEscolhido.value })
  if (error) return erro(error)
  await avisar('Revisor atribuído. Avise a pessoa: ela entra pelo link mágico.')
  await buscar()
}

async function assinar(decisao: 'aprovar' | 'devolver') {
  let comentario: string | null = null
  if (decisao === 'devolver') {
    comentario = await pedirMotivo('Devolver como revisor externo', 'O que precisa mudar?', 'Devolver')
    if (!comentario) return
  }
  else if (!await confirmar('Assinar a revisão externa?', `Você aprova a versão ${materia.value?.versao} desta matéria.`, 'Assinar')) return
  const { error } = await useSupabase().rpc('assinar_revisao', { p_materia_id: id, p_decisao: decisao, p_comentario: comentario ?? undefined })
  if (error) return erro(error)
  await avisar('Assinatura registrada')
  await buscar()
}

// Decisão do admin ------------------------------------------------------------
async function devolver() {
  const motivo = await pedirMotivo('Devolver para reescrita')
  if (!motivo) return
  const { error } = await useSupabase().rpc('devolver_materia', { p_materia_id: id, p_motivo: motivo })
  if (error) return erro(error)
  await avisar('Devolvida ao editor', 'info')
  await buscar()
}

async function aprovar() {
  if (!await confirmar('Aprovar esta versão?', 'As 4 verificações, a matriz e, se exigida, a assinatura do revisor externo valem para esta versão.', 'Aprovar')) return
  const { error } = await useSupabase().rpc('aprovar_materia', { p_materia_id: id })
  if (error) return erro(error)
  await avisar('Aprovada. Entrou no estoque.')
  await buscar()
}

async function publicar() {
  if (!await confirmar('Publicar agora?', 'A matéria vai ao ar com o selo SÁTIRA.', 'Publicar')) return
  const { error } = await useSupabase().rpc('publicar_materia', { p_materia_id: id })
  if (error) return erro(error)
  await avisar('Publicada')
  await buscar()
}

const quandoAgendar = ref('')
async function agendar() {
  if (!quandoAgendar.value) return
  const { error } = await useSupabase().rpc('agendar_publicacao', { p_materia_id: id, p_quando: new Date(quandoAgendar.value).toISOString() })
  if (error) return erro(error)
  await avisar('Publicação agendada')
  await buscar()
}
async function colocarNaFila() {
  const { data, error } = await useSupabase().rpc('colocar_na_fila', { p_materia_id: id })
  if (error) return erro(error)
  await avisar(`Na fila: vai ao ar em ${new Date(data as string).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })}`)
  await buscar()
}
async function cancelarAgendamento() {
  const { error } = await useSupabase().rpc('agendar_publicacao', { p_materia_id: id, p_quando: null as unknown as string })
  if (error) return erro(error)
  await buscar()
}

async function retirar() {
  const motivo = await pedirMotivo('Retirar do ar', 'Motivo da retirada (kill switch, decisão jurídica…)', 'Retirar agora')
  if (!motivo) return
  const { error } = await useSupabase().rpc('retirar_materia', { p_materia_id: id, p_motivo: motivo })
  if (error) return erro(error)
  await avisar('Retirada do ar', 'warning')
  await buscar()
}

function marcados(tipo: TipoVerificacao) {
  return VERIFICACOES[tipo].itens.filter(i => checks[tipo][i]).length
}
</script>

<template>
  <div>
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div v-if="materia">
        <AdminCabecalho :titulo="materia.manchete" :subtitulo="`${ROTULO_STATUS_MATERIA[materia.status]} · versão ${materia.versao} · Cat. ${materia.categoria}${materia.alvo_identificavel ? ' · alvo identificável' : ''}`">
          <template #antes>
            <NuxtLink :to="ehRevisor ? '/admin/revisao' : `/admin/materias/${id}`" class="text-sm no-underline">← {{ ehRevisor ? 'Minhas revisões' : 'Editor da matéria' }}</NuxtLink>
          </template>
          <template v-if="ehAdmin">
            <button v-if="emRevisao" class="btn btn-sm btn-ghost" @click="devolver">Devolver para reescrita</button>
            <button v-if="emRevisao" class="btn btn-sm btn-primary" :disabled="pendencias.length > 0" @click="aprovar">Aprovar</button>
            <template v-if="materia.status === 'aprovada' && ehAdmin">
              <button class="btn btn-sm btn-primary" @click="publicar">Publicar agora</button>
              <button class="btn btn-sm" @click="colocarNaFila">Colocar na fila</button>
              <input v-model="quandoAgendar" type="datetime-local" class="input input-sm w-52" aria-label="Agendar para">
              <button class="btn btn-sm" :disabled="!quandoAgendar" @click="agendar">Agendar</button>
              <span v-if="materia.agendada_para" class="text-xs self-center">
                Agendada para {{ new Date(materia.agendada_para).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}
                <button class="link text-xs" @click="cancelarAgendamento">cancelar</button>
              </span>
            </template>
            <button v-if="['aprovada', 'publicada', 'avaliada'].includes(materia.status)" class="btn btn-sm btn-error btn-outline" @click="retirar">Retirar do ar</button>
          </template>
        </AdminCabecalho>

        <div class="grid xl:grid-cols-[1fr_380px] gap-6">
          <div class="flex flex-col gap-6">
            <article class="rounded-box bg-base-100 border border-base-300 p-6 flex flex-col gap-3">
              <div class="flex flex-wrap gap-2 text-xs">
                <SeloSatira />
                <span class="badge badge-ghost badge-sm">{{ nomeFormato(materia.formato) }}</span>
                <span class="badge badge-ghost badge-sm">{{ nomeTerritorio(materia.territorio) }}</span>
                <span v-if="materia.tecnica" class="badge badge-ghost badge-sm">{{ nomeTecnica(materia.tecnica) }}</span>
              </div>
              <h2 class="font-serif font-extrabold text-2xl m-0">{{ materia.manchete }}</h2>
              <p v-if="materia.subtitulo" class="font-serif text-lg text-base-content/80 m-0">{{ materia.subtitulo }}</p>
              <p v-if="materia.alvo_descricao" class="text-sm m-0"><strong>Alvo:</strong> {{ materia.alvo_descricao }}</p>
              <div class="prosa">
                <p v-for="(p, i) in paragrafos" :key="i">{{ p }}</p>
                <p v-if="!paragrafos.length" class="text-base-content/60">Sem texto final ainda.</p>
              </div>
              <details class="text-sm">
                <summary class="cursor-pointer font-semibold">Cinco movimentos</summary>
                <dl class="mt-2 flex flex-col gap-2">
                  <div v-for="m in MOVIMENTOS" :key="m.campo">
                    <dt class="font-semibold">{{ m.nome }}</dt>
                    <dd class="m-0 text-base-content/80 whitespace-pre-line">{{ materia[m.campo] || '—' }}</dd>
                  </div>
                </dl>
              </details>
            </article>

            <section v-if="ehRedacao" class="grid md:grid-cols-2 gap-4">
              <fieldset v-for="(v, tipo) in VERIFICACOES" :key="tipo" class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2" :disabled="!emRevisao">
                <legend class="sr-only">Verificação {{ v.nome }}</legend>
                <div class="flex items-center justify-between">
                  <span class="font-serif font-extrabold text-lg">{{ v.nome }}</span>
                  <span class="badge badge-sm badge-soft" :class="salvas[tipo] === true ? 'badge-success' : salvas[tipo] === false ? 'badge-warning' : 'badge-ghost'">
                    {{ marcados(tipo) }}/{{ v.itens.length }}
                  </span>
                </div>
                <label v-for="item in v.itens" :key="item" class="flex items-start gap-2 text-sm">
                  <input v-model="checks[tipo][item]" type="checkbox" class="checkbox checkbox-sm mt-0.5"> {{ item }}
                </label>
                <button v-if="emRevisao" type="button" class="btn btn-xs self-end" @click="salvarVerificacao(tipo)">Registrar verificação</button>
              </fieldset>
            </section>
          </div>

          <aside class="flex flex-col gap-6">
            <section v-if="ehRedacao" class="rounded-box border p-4 flex flex-col gap-2" :class="pendencias.length ? 'border-warning bg-warning/10' : 'border-success bg-success/10'">
              <h2 class="font-serif font-extrabold text-lg m-0">{{ pendencias.length ? 'O que impede a aprovação' : 'Pronta para aprovar' }}</h2>
              <ul v-if="pendencias.length" class="text-sm m-0 pl-5 list-disc">
                <li v-for="p in pendencias" :key="p">{{ p }}</li>
              </ul>
              <p v-else class="text-sm m-0">O banco confere de novo no momento da aprovação.</p>
            </section>

            <section v-if="ehRedacao" class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-2">
              <h2 class="font-serif font-extrabold text-lg m-0">Matriz de risco</h2>
              <fieldset class="flex flex-col gap-2" :disabled="!emRevisao">
                <legend class="sr-only">Matriz de risco</legend>
                <label class="flex items-center gap-2 text-sm"><input v-model="matriz.aparencia_fisica" type="checkbox" class="checkbox checkbox-sm"> Aparência física</label>
                <label class="flex items-center gap-2 text-sm"><input v-model="matriz.menores_ou_familiares" type="checkbox" class="checkbox checkbox-sm checkbox-error"> Menores ou familiares</label>
                <label class="flex items-center gap-2 text-sm"><input v-model="matriz.vitimas_identificaveis" type="checkbox" class="checkbox checkbox-sm checkbox-error"> Vítimas identificáveis</label>
                <label class="flex items-center gap-2 text-sm"><input v-model="matriz.pessoa_privada" type="checkbox" class="checkbox checkbox-sm"> Pessoa privada</label>
                <label class="flex flex-col gap-1 text-sm">
                  Instituição real
                  <select v-model="matriz.instituicao_real" class="select select-sm w-full">
                    <option value="nenhuma">Nenhuma</option>
                    <option value="ficticia">Fictícia</option>
                    <option value="ficcionalizada">Ficcionalizada</option>
                    <option value="nomeada">Nomeada</option>
                  </select>
                </label>
              </fieldset>
              <p v-if="riscoBloqueante" class="text-sm text-error font-semibold m-0">Bloqueia a aprovação: retirar o trecho ou não publicar.</p>
              <button v-if="emRevisao" class="btn btn-xs self-end" @click="salvarMatriz">{{ matrizSalva ? 'Atualizar matriz' : 'Registrar matriz' }}</button>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-4 flex flex-col gap-3">
              <h2 class="font-serif font-extrabold text-lg m-0">Revisor externo</h2>
              <button v-if="ehAdmin && exigeRevisor && emRevisao" class="btn btn-xs btn-ghost self-start" @click="dispensar">Dispensar (pessoa pública com prova)</button>
              <p v-if="ehRedacao" class="text-xs m-0" :class="exigeRevisor ? 'text-error font-semibold' : 'text-base-content/70'">
                {{ exigeRevisor ? 'Obrigatório nesta matéria (Categoria A com alvo identificável ou risco na matriz).' : 'Não obrigatório nesta matéria.' }}
              </p>
              <ul class="text-sm flex flex-col gap-1 m-0 p-0 list-none">
                <li v-for="a in atribuidos" :key="a.revisor_id">Atribuída a {{ a.nome ?? (a.revisor_id === perfil?.id ? 'você' : 'revisor') }}</li>
              </ul>
              <div v-if="ehAdmin && emRevisao" class="flex gap-2">
                <select v-model="revisorEscolhido" class="select select-sm flex-1" aria-label="Revisor externo">
                  <option value="">Escolher revisor…</option>
                  <option v-for="r in revisores" :key="r.id" :value="r.id">{{ r.nome }}</option>
                </select>
                <button class="btn btn-sm" :disabled="!revisorEscolhido" @click="atribuir">Atribuir</button>
              </div>
              <ul class="text-sm flex flex-col gap-2 m-0 p-0 list-none">
                <li v-for="a in assinaturas" :key="`${a.revisor_id}-${a.versao}`" class="rounded-lg bg-base-200 p-2">
                  <strong>{{ a.decisao === 'aprovar' ? 'Assinou' : 'Devolveu' }}</strong> a v{{ a.versao }} ·
                  {{ new Date(a.assinado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }) }}
                  <span v-if="a.versao !== materia.versao" class="badge badge-ghost badge-xs">versão anterior</span>
                  <p v-if="a.comentario" class="m-0 mt-1 text-base-content/80">{{ a.comentario }}</p>
                </li>
              </ul>
              <div v-if="ehRevisor && emRevisao && !minhaAssinatura" class="flex gap-2">
                <button class="btn btn-sm btn-ghost flex-1" @click="assinar('devolver')">Devolver</button>
                <button class="btn btn-sm btn-primary flex-1" @click="assinar('aprovar')">Assinar</button>
              </div>
              <p v-else-if="ehRevisor && minhaAssinatura" class="text-sm text-success m-0">Você já assinou esta versão.</p>
            </section>
          </aside>
        </div>
      </div>
    </AdminCarregando>
  </div>
</template>
