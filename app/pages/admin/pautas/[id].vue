<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin' })

interface Arquivo { fonte_id: number, captura_path: string | null, captura_sha256: string | null, backup_ok: boolean, wayback_url: string | null }
interface Fonte {
  id: number
  url: string
  nome: string
  tipo: 'primaria' | 'secundaria' | 'rede_social'
  coletado_em: string
  trecho: string | null
  confirmada_por_independente: boolean
  arquivos_fonte: Arquivo | null
}
interface Pauta {
  id: number
  titulo: string
  territorio: string
  classificacao: Classificacao
  status: StatusPauta
  prazo: string | null
  responsavel: string | null
  motivo_encerramento: string | null
}

const route = useRoute()
const id = Number(route.params.id)
const { perfil } = useSessao()
const { territorios, formatos, carregar: carregarTax } = useTaxonomias()
const pauta = ref<Pauta | null>(null)
const fontes = ref<Fonte[]>([])
const equipe = ref<{ id: string, nome: string }[]>([])
const materias = ref<{ id: number, manchete: string, status: StatusMateria }[]>([])
const carregando = ref(true)
const falha = ref<string | null>(null)

useSeoMeta({ title: () => (pauta.value ? `Pauta #${pauta.value.id}` : 'Pauta') })

const aberta = computed(() => pauta.value?.status === 'garimpo' || pauta.value?.status === 'verificada')
const emGarimpo = computed(() => pauta.value?.status === 'garimpo')

function arquivamentoCompleto(f: Fonte) {
  const a = f.arquivos_fonte
  return !!(a?.captura_sha256 && a.backup_ok && a.wayback_url)
}
const podeVerificar = computed(() => fontes.value.some(f => f.confirmada_por_independente && arquivamentoCompleto(f)))

async function buscar() {
  const sb = useSupabase()
  const [p, f, e, m] = await Promise.all([
    sb.from('pautas').select('id, titulo, territorio, classificacao, status, prazo, responsavel, motivo_encerramento').eq('id', id).single(),
    sb.from('fontes').select('id, url, nome, tipo, coletado_em, trecho, confirmada_por_independente, arquivos_fonte(fonte_id, captura_path, captura_sha256, backup_ok, wayback_url)').eq('pauta_id', id).order('id'),
    sb.from('profiles').select('id, nome').in('papel', ['editor', 'admin']).eq('ativo', true).order('nome'),
    sb.from('materias').select('id, manchete, status').eq('pauta_id', id),
  ])
  if (p.error) throw p.error
  pauta.value = p.data
  fontes.value = (f.data ?? []) as unknown as Fonte[]
  equipe.value = e.data ?? []
  materias.value = m.data ?? []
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

// Dados da pauta --------------------------------------------------------------------
async function salvarPauta() {
  if (!pauta.value) return
  const { titulo, territorio, classificacao, responsavel } = pauta.value
  const { error } = await useSupabase().from('pautas').update({ titulo, territorio, classificacao, responsavel }).eq('id', id)
  if (error) return erro(error)
  await avisar('Pauta salva')
}

// Fontes -----------------------------------------------------------------------------
const novaFonte = reactive({ url: '', nome: '', tipo: 'primaria' as Fonte['tipo'], trecho: '' })

async function adicionarFonte() {
  const { error } = await useSupabase().from('fontes').insert({
    pauta_id: id, url: novaFonte.url.trim(), nome: novaFonte.nome.trim(), tipo: novaFonte.tipo, trecho: novaFonte.trecho.trim() || null,
  })
  if (error) return erro(error)
  Object.assign(novaFonte, { url: '', nome: '', tipo: 'primaria', trecho: '' })
  await buscar()
}

async function salvarFonte(f: Fonte) {
  const { error } = await useSupabase().from('fontes')
    .update({ url: f.url, nome: f.nome, tipo: f.tipo, trecho: f.trecho, confirmada_por_independente: f.confirmada_por_independente })
    .eq('id', f.id)
  if (error) return erro(error)
  await avisar('Fonte salva')
}

async function removerFonte(f: Fonte) {
  if (!await confirmar('Remover fonte?', 'Só é possível enquanto a pauta está em garimpo.', 'Remover', true)) return
  const { error } = await useSupabase().from('fontes').delete().eq('id', f.id)
  if (error) return erro(error)
  await buscar()
}

// Arquivamento triplo ---------------------------------------------------------------------
async function sha256(arquivo: File) {
  const hash = await crypto.subtle.digest('SHA-256', await arquivo.arrayBuffer())
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function gravarArquivo(fonteId: number, campos: Partial<Omit<Arquivo, 'fonte_id'>>) {
  const sb = useSupabase()
  const existe = fontes.value.find(f => f.id === fonteId)?.arquivos_fonte
  const r = existe
    ? await sb.from('arquivos_fonte').update(campos).eq('fonte_id', fonteId)
    : await sb.from('arquivos_fonte').insert({ fonte_id: fonteId, ...campos })
  if (r.error) throw r.error
}

async function enviarCaptura(f: Fonte, evento: Event) {
  const arquivo = (evento.target as HTMLInputElement).files?.[0]
  if (!arquivo) return
  try {
    const hash = await sha256(arquivo)
    const ext = arquivo.name.split('.').pop()?.toLowerCase() || 'bin'
    const caminho = `pautas/${id}/fonte-${f.id}-${hash.slice(0, 16)}.${ext}`
    const { error } = await useSupabase().storage.from('capturas').upload(caminho, arquivo, { upsert: false, contentType: arquivo.type })
    if (error && !/exists|duplicate/i.test(error.message)) throw error
    await gravarArquivo(f.id, { captura_path: caminho, captura_sha256: hash })
    await avisar('Captura arquivada')
    await buscar()
  }
  catch (e) {
    await erro(e)
  }
}

async function verCaptura(caminho: string) {
  const { data, error } = await useSupabase().storage.from('capturas').createSignedUrl(caminho, 60)
  if (error) return erro(error)
  window.open(data.signedUrl, '_blank', 'noopener')
}

async function marcarBackup(f: Fonte, valor: boolean) {
  try {
    await gravarArquivo(f.id, { backup_ok: valor })
    await buscar()
  }
  catch (e) {
    await erro(e)
  }
}

async function salvarWayback(f: Fonte, url: string) {
  try {
    await gravarArquivo(f.id, { wayback_url: url.trim() || null })
    await avisar('Wayback registrado')
    await buscar()
  }
  catch (e) {
    await erro(e)
  }
}

function urlWayback(url: string) {
  return `https://web.archive.org/save/${url}`
}

// Transições ------------------------------------------------------------------------
async function verificar() {
  if (!await confirmar('Marcar pauta como verificada?', 'Passo 2 concluído: fonte confirmada e arquivamento triplo.', 'Verificar')) return
  const { error } = await useSupabase().rpc('verificar_pauta', { p_pauta_id: id })
  if (error) return erro(error)
  await avisar('Pauta verificada')
  await buscar()
}

async function encerrar(status: 'descartada' | 'arquivada') {
  const motivo = await pedirMotivo(status === 'descartada' ? 'Descartar pauta' : 'Arquivar pauta')
  if (!motivo) return
  const { error } = await useSupabase().rpc('encerrar_pauta', { p_pauta_id: id, p_status: status, p_motivo: motivo })
  if (error) return erro(error)
  await buscar()
}

// Virar matéria (passo 3) -------------------------------------------------------------
const dialogoMateria = ref<HTMLDialogElement | null>(null)
const novaMateria = reactive({ manchete: '', formato: 1, categoria: 'A' as 'A' | 'B' | 'C' })

function abrirMateria() {
  novaMateria.manchete = pauta.value?.titulo ?? ''
  novaMateria.formato = formatos.value[0]?.numero ?? 1
  novaMateria.categoria = 'A'
  dialogoMateria.value?.showModal()
}

async function criarMateria() {
  if (!pauta.value || !perfil.value) return
  const slug = `${slugificar(novaMateria.manchete)}-${Date.now().toString(36)}`
  const { data, error } = await useSupabase().from('materias').insert({
    pauta_id: id,
    slug,
    manchete: novaMateria.manchete.trim(),
    formato: novaMateria.formato,
    territorio: pauta.value.territorio,
    categoria: novaMateria.categoria,
    autor_id: perfil.value.id,
    status: 'com_angulo',
  }).select('id').single()
  if (error) return erro(error)
  dialogoMateria.value?.close()
  await navigateTo(`/admin/materias/${data.id}`)
}
</script>

<template>
  <div>
    <AdminCarregando :carregando="carregando" :falha="falha">
      <div v-if="pauta">
        <AdminCabecalho :titulo="`#${pauta.id}`" :subtitulo="`${ROTULO_STATUS_PAUTA[pauta.status]}${pauta.motivo_encerramento ? ` · ${pauta.motivo_encerramento}` : ''}`">
          <template #antes>
            <NuxtLink to="/admin/pautas" class="text-sm no-underline">← Banco de pautas</NuxtLink>
          </template>
          <template v-if="aberta">
            <button class="btn btn-sm btn-ghost" @click="encerrar('descartada')">Descartar</button>
            <button class="btn btn-sm btn-ghost" @click="encerrar('arquivada')">Arquivar pauta</button>
          </template>
          <button v-if="emGarimpo" class="btn btn-sm btn-primary" :disabled="!podeVerificar" :title="podeVerificar ? '' : 'Falta fonte confirmada com arquivamento triplo'" @click="verificar">
            Marcar como verificada
          </button>
          <button v-if="pauta.status === 'verificada' || pauta.status === 'em_producao'" class="btn btn-sm btn-primary" @click="abrirMateria">
            Virar matéria
          </button>
        </AdminCabecalho>

        <ol class="steps steps-horizontal w-full mb-6 text-xs">
          <li v-for="p in PASSOS" :key="p.n" class="step" :class="{ 'step-primary': p.n <= (passoDaPauta(pauta.status) ?? (pauta.status === 'em_producao' ? 3 : 0)) }">
            {{ p.nome }}
          </li>
        </ol>

        <div class="grid xl:grid-cols-[1fr_340px] gap-6">
          <div class="flex flex-col gap-6">
            <section class="rounded-box bg-base-100 border border-base-300 p-5 grid md:grid-cols-2 gap-4">
              <label class="flex flex-col gap-1.5 md:col-span-2">
                <span class="text-sm font-semibold">Título da pauta</span>
                <input v-model="pauta.titulo" class="input w-full" :disabled="!aberta">
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Território</span>
                <select v-model="pauta.territorio" class="select w-full" :disabled="!aberta">
                  <option v-for="t in territorios" :key="t.slug" :value="t.slug">{{ t.nome }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Validade</span>
                <select v-model="pauta.classificacao" class="select w-full" :disabled="!aberta">
                  <option v-for="(rotulo, c) in ROTULO_CLASSIFICACAO" :key="c" :value="c">{{ rotulo }}</option>
                </select>
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Responsável</span>
                <select v-model="pauta.responsavel" class="select w-full" :disabled="!aberta">
                  <option :value="null">—</option>
                  <option v-for="p in equipe" :key="p.id" :value="p.id">{{ p.nome }}</option>
                </select>
              </label>
              <div class="flex flex-col gap-1.5">
                <span class="text-sm font-semibold">Prazo</span>
                <span class="text-sm py-2">{{ pauta.prazo ? new Date(pauta.prazo).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : 'sem prazo' }}</span>
              </div>
              <div v-if="aberta" class="md:col-span-2 flex justify-end">
                <button class="btn btn-sm" @click="salvarPauta">Salvar dados</button>
              </div>
            </section>

            <section class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-4">
              <div class="flex items-baseline justify-between gap-3">
                <h2 class="font-serif font-extrabold text-xl m-0">Fontes</h2>
                <span class="text-xs text-base-content/70">Checkpoint não pulável: sem fonte confirmada e os 3 arquivos, a pauta não avança.</span>
              </div>

              <article v-for="f in fontes" :key="f.id" class="rounded-lg border border-base-300 p-4 flex flex-col gap-3">
                <div class="grid md:grid-cols-[1fr_180px] gap-3">
                  <label class="flex flex-col gap-1">
                    <span class="text-xs font-semibold">URL</span>
                    <input v-model="f.url" class="input input-sm w-full font-mono" :disabled="!aberta">
                  </label>
                  <label class="flex flex-col gap-1">
                    <span class="text-xs font-semibold">Tipo</span>
                    <select v-model="f.tipo" class="select select-sm w-full" :disabled="!aberta">
                      <option value="primaria">Primária</option>
                      <option value="secundaria">Secundária</option>
                      <option value="rede_social">Rede social</option>
                    </select>
                  </label>
                  <label class="flex flex-col gap-1">
                    <span class="text-xs font-semibold">Nome da fonte</span>
                    <input v-model="f.nome" class="input input-sm w-full" :disabled="!aberta">
                  </label>
                  <label class="flex items-center gap-2 text-sm self-end pb-1">
                    <input v-model="f.confirmada_por_independente" type="checkbox" class="checkbox checkbox-sm" :disabled="!aberta">
                    Confirmada por fonte independente
                  </label>
                  <label class="flex flex-col gap-1 md:col-span-2">
                    <span class="text-xs font-semibold">Trecho utilizado</span>
                    <textarea v-model="f.trecho" class="textarea textarea-sm w-full" rows="2" :disabled="!aberta" />
                  </label>
                </div>

                <div class="flex flex-col gap-2 rounded-lg bg-base-200/60 p-3">
                  <span class="text-xs font-bold tracking-wider uppercase">Arquivamento triplo</span>
                  <div class="grid md:grid-cols-3 gap-3 text-sm">
                    <div class="flex flex-col gap-1">
                      <span class="font-semibold">{{ f.arquivos_fonte?.captura_sha256 ? '✓' : '○' }} Captura local</span>
                      <template v-if="f.arquivos_fonte?.captura_path">
                        <button class="link text-left text-xs" @click="verCaptura(f.arquivos_fonte.captura_path)">ver captura</button>
                        <span class="font-mono text-[10px] break-all text-base-content/70">sha256 {{ f.arquivos_fonte.captura_sha256?.slice(0, 16) }}…</span>
                      </template>
                      <input v-if="aberta" type="file" accept="image/png,image/jpeg,image/webp,application/pdf" class="file-input file-input-xs" :aria-label="`Captura da fonte ${f.nome}`" @change="enviarCaptura(f, $event)">
                    </div>
                    <label class="flex flex-col gap-1">
                      <span class="font-semibold">{{ f.arquivos_fonte?.backup_ok ? '✓' : '○' }} Backup externo</span>
                      <span class="flex items-center gap-2 text-xs">
                        <input type="checkbox" class="checkbox checkbox-xs" :checked="f.arquivos_fonte?.backup_ok ?? false" :disabled="!aberta" @change="marcarBackup(f, ($event.target as HTMLInputElement).checked)">
                        Cópia guardada fora do Supabase
                      </span>
                    </label>
                    <div class="flex flex-col gap-1">
                      <span class="font-semibold">{{ f.arquivos_fonte?.wayback_url ? '✓' : '○' }} Wayback Machine</span>
                      <a v-if="aberta" :href="urlWayback(f.url)" target="_blank" rel="noopener noreferrer" class="text-xs">Arquivar agora no Wayback ↗</a>
                      <input
                        :value="f.arquivos_fonte?.wayback_url ?? ''"
                        class="input input-xs w-full font-mono"
                        placeholder="https://web.archive.org/web/…"
                        :disabled="!aberta"
                        aria-label="URL do Wayback"
                        @change="salvarWayback(f, ($event.target as HTMLInputElement).value)"
                      >
                    </div>
                  </div>
                </div>

                <div v-if="aberta" class="flex justify-end gap-2">
                  <button v-if="emGarimpo" class="btn btn-xs btn-ghost" @click="removerFonte(f)">Remover</button>
                  <button class="btn btn-xs" @click="salvarFonte(f)">Salvar fonte</button>
                </div>
              </article>

              <form v-if="aberta" class="rounded-lg border border-dashed border-base-300 p-4 grid md:grid-cols-[1fr_180px] gap-3" @submit.prevent="adicionarFonte">
                <input v-model="novaFonte.url" required type="url" class="input input-sm w-full font-mono" placeholder="https://… (fonte original)" aria-label="URL da nova fonte">
                <select v-model="novaFonte.tipo" class="select select-sm w-full" aria-label="Tipo da nova fonte">
                  <option value="primaria">Primária</option>
                  <option value="secundaria">Secundária</option>
                  <option value="rede_social">Rede social</option>
                </select>
                <input v-model="novaFonte.nome" required class="input input-sm w-full" placeholder="Nome da fonte (ex.: Diário Oficial)" aria-label="Nome da nova fonte">
                <button class="btn btn-sm">Adicionar fonte</button>
              </form>
            </section>

            <section v-if="materias.length" class="rounded-box bg-base-100 border border-base-300 p-5 flex flex-col gap-2">
              <h2 class="font-serif font-extrabold text-xl m-0">Matérias desta pauta</h2>
              <NuxtLink v-for="m in materias" :key="m.id" :to="`/admin/materias/${m.id}`" class="flex justify-between gap-3 no-underline text-base-content hover:underline">
                <span>{{ m.manchete }}</span><span class="badge badge-ghost badge-sm">{{ ROTULO_STATUS_MATERIA[m.status] }}</span>
              </NuxtLink>
            </section>
          </div>

          <SugestoesIa :pauta-id="id" />
        </div>

        <dialog ref="dialogoMateria" class="modal" aria-labelledby="titulo-virar-materia">
          <form class="modal-box flex flex-col gap-4" @submit.prevent="criarMateria">
            <h2 id="titulo-virar-materia" class="font-serif font-extrabold text-2xl m-0">Virar matéria</h2>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">Manchete provisória</span>
              <input v-model="novaMateria.manchete" required class="input w-full">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">Formato</span>
              <select v-model.number="novaMateria.formato" class="select w-full">
                <option v-for="f in formatos" :key="f.numero" :value="f.numero">{{ String(f.numero).padStart(2, '0') }} · {{ f.nome }}</option>
              </select>
            </label>
            <fieldset class="flex flex-col gap-1.5">
              <legend class="text-sm font-semibold mb-1">Categoria</legend>
              <div class="flex gap-4 text-sm">
                <label class="flex items-center gap-2"><input v-model="novaMateria.categoria" type="radio" class="radio radio-sm" value="A"> A · fato real</label>
                <label class="flex items-center gap-2"><input v-model="novaMateria.categoria" type="radio" class="radio radio-sm" value="B"> B · ficção</label>
                <label class="flex items-center gap-2"><input v-model="novaMateria.categoria" type="radio" class="radio radio-sm" value="C"> C · observação</label>
              </div>
            </fieldset>
            <div class="modal-action">
              <button type="button" class="btn btn-ghost" @click="dialogoMateria?.close()">Cancelar</button>
              <button class="btn btn-primary">Criar e abrir editor</button>
            </div>
          </form>
          <form method="dialog" class="modal-backdrop"><button>fechar</button></form>
        </dialog>
      </div>
    </AdminCarregando>
  </div>
</template>
