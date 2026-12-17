<script setup lang="ts">
definePageMeta({ layout: 'admin', middleware: 'admin', soAdmin: true })
useSeoMeta({ title: 'Configurações' })

const { perfil } = useSessao()
const cfg = reactive({ meta_estoque: 10, meta_semana: 3, advogado_consultor: '' as string | null, intervalo_publicacao_horas: 24, janela_inicio: 8, janela_fim: 20, bot_publica: false, bot_limite_diario: 5, bot_assinatura: 'Benjamin A. Rolla' })
const tokenCriadoEm = ref<string | null>(null)
const tokenNovo = ref<string | null>(null)
const copiado = ref(false)
const pedido = ref<{ id: number, impressao: string, criado_em: string } | null>(null)
const atualizado = ref<string | null>(null)
const carregando = ref(true)

onMounted(async () => {
  const { data } = await useSupabase().from('configuracao').select('meta_estoque, meta_semana, advogado_consultor, intervalo_publicacao_horas, janela_inicio, janela_fim, bot_publica, bot_limite_diario, bot_assinatura, atualizado_em').single()
  const t = await useSupabase().rpc('bot_token_ativo')
  tokenCriadoEm.value = (t.data as { criado_em: string } | null)?.criado_em ?? null
  const p = await useSupabase().rpc('bot_pedido_pendente')
  pedido.value = (p.data as typeof pedido.value) ?? null
  if (data) {
    Object.assign(cfg, data)
    atualizado.value = data.atualizado_em
  }
  carregando.value = false
})

async function salvar() {
  const { error } = await useSupabase().from('configuracao')
    .update({ meta_estoque: cfg.meta_estoque, meta_semana: cfg.meta_semana, advogado_consultor: cfg.advogado_consultor?.trim() || null, intervalo_publicacao_horas: cfg.intervalo_publicacao_horas, janela_inicio: cfg.janela_inicio, janela_fim: cfg.janela_fim, bot_publica: cfg.bot_publica, bot_limite_diario: cfg.bot_limite_diario, bot_assinatura: cfg.bot_assinatura.trim(), atualizado_por: perfil.value?.id })
    .eq('id', true)
  if (error) return erro(error)
  await avisar('Configuração salva')
}

async function gerarToken() {
  const ok = await confirmar(tokenCriadoEm.value ? 'Gerar um token novo?' : 'Gerar o token do bot?', tokenCriadoEm.value ? 'O atual deixa de funcionar na hora. O bot só volta a publicar quando você colar o novo no cofre do Grok.' : 'Ele aparece uma única vez. Copie e cole no cofre do Grok.', 'Gerar')
  if (!ok) return
  const { data, error } = await useSupabase().rpc('gerar_token_bot')
  if (error) return erro(error)
  tokenNovo.value = data as string
  tokenCriadoEm.value = new Date().toISOString()
  copiado.value = false
}
async function copiarToken() {
  if (!tokenNovo.value) return
  await navigator.clipboard.writeText(tokenNovo.value)
  copiado.value = true
}
async function aprovarPareamento() {
  if (!pedido.value) return
  const p = pedido.value
  if (!await confirmar(`Aprovar o pareamento ${p.impressao}?`, 'Confira se é a mesma impressão digital que o bot mostrou no Grok. O token anterior, se houver, deixa de valer.', 'Aprovar')) return
  const { error } = await useSupabase().rpc('aprovar_pareamento_bot', { p_id: p.id, p_impressao: p.impressao })
  if (error) return erro(error)
  pedido.value = null
  tokenCriadoEm.value = new Date().toISOString()
  await avisar('Bot pareado')
}
async function recusarPareamento() {
  const { error } = await useSupabase().rpc('recusar_pareamento_bot')
  if (error) return erro(error)
  pedido.value = null
}
async function revogarToken() {
  if (!await confirmar('Revogar o token?', 'O bot para de publicar imediatamente.', 'Revogar', true)) return
  const { error } = await useSupabase().rpc('revogar_token_bot')
  if (error) return erro(error)
  tokenNovo.value = null
  tokenCriadoEm.value = null
  await avisar('Token revogado')
}
</script>

<template>
  <div>
    <AdminCabecalho titulo="Configurações" :subtitulo="atualizado ? `Última alteração: ${new Date(atualizado).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : undefined" />
    <AdminCarregando :carregando="carregando">
      <form class="rounded-box bg-base-100 border border-base-300 p-5 grid md:grid-cols-2 gap-4 max-w-2xl" @submit.prevent="salvar">
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Meta de estoque aprovado</span>
          <input v-model.number="cfg.meta_estoque" type="number" min="1" max="100" class="input w-full">
          <span class="text-xs text-base-content/70">Matérias aprovadas e prontas para publicar.</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Meta de publicações por semana</span>
          <input v-model.number="cfg.meta_semana" type="number" min="1" max="21" class="input w-full">
          <span class="text-xs text-base-content/70">Regra 9: qualidade prevalece sobre frequência.</span>
        </label>
        <label class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Fila: intervalo entre publicações (horas)</span>
          <input v-model.number="cfg.intervalo_publicacao_horas" type="number" min="1" max="336" class="input w-full">
          <span class="text-xs text-base-content/70">“Colocar na fila” agenda a matéria aprovada para o próximo horário livre.</span>
        </label>
        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-semibold">Janela de publicação (horário de Brasília)</span>
          <div class="flex items-center gap-2">
            <input v-model.number="cfg.janela_inicio" type="number" min="0" max="23" class="input w-20" aria-label="Início da janela">
            <span>até</span>
            <input v-model.number="cfg.janela_fim" type="number" min="1" max="24" class="input w-20" aria-label="Fim da janela">
            <span class="text-sm">h</span>
          </div>
          <span class="text-xs text-base-content/70">Fora da janela, o horário passa para o início do dia seguinte.</span>
        </div>
        <label class="flex flex-col gap-1.5 md:col-span-2">
          <span class="text-sm font-semibold">Advogado consultor</span>
          <input v-model="cfg.advogado_consultor" class="input w-full" placeholder="A definir (Fase 0 jurídica)">
        </label>
        <fieldset class="md:col-span-2 rounded-box border border-base-300 p-4 flex flex-col gap-3">
          <legend class="px-2 font-semibold">Bot publicador</legend>
          <p class="text-sm m-0 text-base-content/80">Publica sozinho, sem revisão humana, matérias enviadas pelo Grok para <code>/api/bot/publicar</code>. O banco recusa pessoa privada, vítimas, menores, piada com aparência e matéria com menos de duas fontes (ou só rede social). Cada matéria sai com a assinatura abaixo e o aviso de IA.</p>
          <label class="flex items-center gap-2 text-sm font-semibold"><input v-model="cfg.bot_publica" type="checkbox" class="toggle toggle-primary toggle-sm"> Publicação automática ligada</label>
          <div class="grid md:grid-cols-2 gap-3">
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">Limite por dia</span>
              <input v-model.number="cfg.bot_limite_diario" type="number" min="0" max="10" class="input w-full">
            </label>
            <label class="flex flex-col gap-1.5">
              <span class="text-sm font-semibold">Assinatura</span>
              <input v-model="cfg.bot_assinatura" class="input w-full" minlength="3" maxlength="60">
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-2 text-sm">
            <span>{{ tokenCriadoEm ? `Token ativo desde ${new Date(tokenCriadoEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : 'Nenhum token ativo.' }}</span>
            <button type="button" class="btn btn-xs btn-outline" @click="gerarToken">{{ tokenCriadoEm ? 'Gerar novo token' : 'Gerar token' }}</button>
            <button v-if="tokenCriadoEm" type="button" class="btn btn-xs btn-ghost text-error" @click="revogarToken">Revogar</button>
          </div>
          <div v-if="pedido" role="alert" class="alert alert-info flex flex-col items-start gap-2 text-sm">
            <span><strong>O bot pediu pareamento</strong> em {{ new Date(pedido.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }) }}. Impressão digital:</span>
            <code class="font-mono text-lg font-bold tracking-widest">{{ pedido.impressao }}</code>
            <span>Aprove só se for a mesma que o bot mostrou no chat do Grok.</span>
            <div class="flex gap-2">
              <button type="button" class="btn btn-xs btn-primary" @click="aprovarPareamento">Aprovar</button>
              <button type="button" class="btn btn-xs btn-ghost" @click="recusarPareamento">Recusar</button>
            </div>
          </div>
          <div v-if="tokenNovo" role="alert" class="alert alert-warning flex flex-col items-start gap-2 text-sm">
            <span><strong>Copie agora: este token não aparece de novo.</strong> No Grok, cole no cofre de segredos do bot com o nome <code>RETORICA_BOT_TOKEN</code>.</span>
            <code class="break-all font-mono text-xs bg-base-100 p-2 rounded w-full select-all">{{ tokenNovo }}</code>
            <button type="button" class="btn btn-xs" @click="copiarToken">{{ copiado ? 'Copiado' : 'Copiar' }}</button>
          </div>
        </fieldset>
        <div class="md:col-span-2 flex justify-end"><button class="btn btn-primary btn-sm">Salvar</button></div>
      </form>
    </AdminCarregando>
  </div>
</template>
