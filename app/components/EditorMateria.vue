<script setup lang="ts">
import { useEditor, EditorContent } from '@tiptap/vue-3'
import { marked } from 'marked'

/**
 * Editor de matérias: visual (Tiptap), HTML e prévia. O valor é HTML; a prévia passa pelo mesmo filtro do site.
 * Se o modo visual não conseguir preservar o HTML recebido, ele fica bloqueado e o trabalho segue pela aba HTML.
 */
const props = defineProps<{ modelValue: string | null, editavel: boolean, textoInicial?: string | null }>()
const emit = defineEmits<{ 'update:modelValue': [string], 'texto': [string] }>()

type Aba = 'visual' | 'html' | 'previa'
const aba = ref<Aba>('visual')
const escapar = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** Matéria antiga, só com texto corrido: abre como parágrafos (sem gravar nada até a primeira edição). */
const html = ref(props.modelValue?.trim()
  ? props.modelValue
  : (props.textoInicial ?? '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => `<p>${escapar(p)}</p>`).join('\n'))
const perdas = ref<string[]>([])
const previa = ref('')
const carregandoPrevia = ref(false)
const markdownAberto = ref(false)
const focado = ref(false)
const markdown = ref('')
const arquivoMd = ref<HTMLInputElement | null>(null)

const editor = useEditor({
  extensions: extensoesDoEditor(),
  editable: props.editavel,
  content: '',
  onFocus: () => { focado.value = true },
  onBlur: () => { focado.value = false },
  editorProps: { attributes: { 'class': 'materia-especial editor-materia', 'aria-label': 'Texto da matéria' } },
  onUpdate: ({ editor: e }) => {
    if (perdas.value.length) return
    publicar(e.getHTML())
  },
})

function publicar(novo: string) {
  html.value = novo
  emit('update:modelValue', novo)
  emit('texto', textoDoHtml(novo))
}

/** Carrega um HTML no modo visual e confere se a ida e volta preserva tudo. */
function carregarNoVisual(origem: string) {
  if (!editor.value) return
  editor.value.commands.setContent(paraOEditor(origem), { emitUpdate: false })
  perdas.value = origem.trim() ? perdeConteudo(origem, editor.value.getHTML()) : []
  if (perdas.value.length && aba.value === 'visual') aba.value = 'html'
}

watch(editor, (e) => { if (e) carregarNoVisual(html.value) }, { immediate: true })
watch(() => props.editavel, v => editor.value?.setEditable(v))
watch(() => props.modelValue, (v) => {
  if ((v ?? '') === html.value) return
  html.value = v ?? ''
  carregarNoVisual(html.value)
})

async function trocarAba(nova: Aba) {
  if (aba.value === 'html' && nova !== 'html') carregarNoVisual(html.value)
  aba.value = nova
  if (nova === 'previa') await gerarPrevia()
}

function editarHtml(v: string) {
  publicar(v)
}

async function gerarPrevia() {
  carregandoPrevia.value = true
  try {
    const r = await $fetch<{ html: string }>('/api/previa', { method: 'POST', body: { html: html.value } })
    previa.value = r.html
  }
  catch (e) {
    previa.value = `<p>Não foi possível gerar a prévia: ${mensagemDeErro(e)}</p>`
  }
  finally {
    carregandoPrevia.value = false
  }
}

// ---- barra de ferramentas ----
const cmd = () => editor.value!.chain().focus()
function link() {
  const atual = editor.value?.getAttributes('link').href as string | undefined
  const url = window.prompt('Endereço do link (https://…). Deixe vazio para remover.', atual ?? 'https://')
  if (url === null) return
  if (!url.trim() || url === 'https://') return cmd().extendMarkRange('link').unsetLink().run()
  if (!/^https:\/\//.test(url) && !/^mailto:/.test(url)) return window.alert('Use um endereço https:// ou mailto:.')
  cmd().extendMarkRange('link').setLink({ href: url }).run()
}
function imagem() {
  const src = window.prompt('Endereço da imagem no Wikimedia Commons (https://upload.wikimedia.org/…)')
  if (!src) return
  if (!/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\//.test(src)) {
    return window.alert('Por enquanto o site só exibe imagens de upload.wikimedia.org (licença livre, com crédito).')
  }
  const alt = window.prompt('Descrição da imagem para leitores de tela') ?? ''
  const legenda = window.prompt('Legenda e crédito (ex.: "Palácio do Planalto. Foto: Fulano / Wikimedia Commons (CC BY 2.0)")') ?? ''
  const fig = `<figure style="margin: 0 0 24px 0;"><img src="${encodeURI(decodeURI(src))}" alt="${alt.replace(/"/g, '&quot;')}" style="display: block; width: 100%; height: auto; border-radius: 8px;">`
    + (legenda ? `<figcaption style="margin-top: 8px; font-family: var(--font-sans); font-size: 13px; color: #5f5f66;">${legenda.replace(/</g, '&lt;')}</figcaption>` : '') + '</figure>'
  cmd().insertContent(fig).run()
}
function video() {
  const url = window.prompt('Link do vídeo do YouTube')
  if (!url) return
  if (!editor.value?.commands.setYoutubeVideo({ src: url })) window.alert('Link do YouTube não reconhecido.')
}
function tabela() {
  cmd().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
}
function aplicarMarkdown(texto: string, substituir: boolean) {
  const convertido = marked.parse(texto, { async: false, gfm: true }) as string
  if (substituir || !html.value.trim()) {
    publicar(convertido)
    carregarNoVisual(convertido)
  }
  else if (aba.value === 'visual' && !perdas.value.length) {
    cmd().insertContent(convertido).run()
  }
  else {
    publicar(`${html.value}\n${convertido}`)
  }
  markdownAberto.value = false
  markdown.value = ''
}
async function importarArquivo(ev: Event) {
  const f = (ev.target as HTMLInputElement).files?.[0]
  if (!f) return
  const texto = await f.text()
  const ehHtml = /\.html?$/i.test(f.name)
  if (html.value.trim() && !window.confirm(`Substituir o texto atual pelo conteúdo de ${f.name}?`)) return
  if (ehHtml) {
    publicar(texto)
    carregarNoVisual(texto)
  }
  else {
    aplicarMarkdown(texto, true)
  }
  if (arquivoMd.value) arquivoMd.value.value = ''
}

const ativo = (nome: string, attrs?: Record<string, unknown>) => focado.value && !!editor.value?.isActive(nome, attrs)
interface Botao { titulo: string, acao: () => unknown, on: boolean, icone?: string, rotulo?: string, classe?: string }
const grupos = computed<Botao[][]>(() => [
  [
    { rotulo: 'Texto', titulo: 'Parágrafo', acao: () => cmd().setParagraph().run(), on: ativo('paragraph') },
    { rotulo: 'H2', titulo: 'Título de seção', acao: () => cmd().toggleHeading({ level: 2 }).run(), on: ativo('heading', { level: 2 }), classe: 'font-serif font-extrabold' },
    { rotulo: 'H3', titulo: 'Subtítulo', acao: () => cmd().toggleHeading({ level: 3 }).run(), on: ativo('heading', { level: 3 }), classe: 'font-serif font-bold' },
  ],
  [
    { rotulo: 'B', titulo: 'Negrito', acao: () => cmd().toggleBold().run(), on: ativo('bold'), classe: 'font-black' },
    { rotulo: 'I', titulo: 'Itálico', acao: () => cmd().toggleItalic().run(), on: ativo('italic'), classe: 'italic font-serif' },
    { icone: 'ion:link-outline', titulo: 'Link', acao: link, on: ativo('link') },
  ],
  [
    { icone: 'ion:chatbox-ellipses-outline', titulo: 'Citação', acao: () => cmd().toggleBlockquote().run(), on: ativo('blockquote') },
    { icone: 'ion:list-outline', titulo: 'Lista', acao: () => cmd().toggleBulletList().run(), on: ativo('bulletList') },
    { rotulo: '1.', titulo: 'Lista numerada', acao: () => cmd().toggleOrderedList().run(), on: ativo('orderedList'), classe: 'font-mono' },
    { icone: 'ion:remove-outline', titulo: 'Separador', acao: () => cmd().setHorizontalRule().run(), on: false },
  ],
  [
    { icone: 'ion:image-outline', titulo: 'Imagem com legenda', acao: imagem, on: false },
    { icone: 'ion:logo-youtube', titulo: 'Vídeo do YouTube', acao: video, on: false },
    { icone: 'ion:grid-outline', titulo: 'Tabela 3×3', acao: tabela, on: false },
  ],
  [
    { icone: 'ion:arrow-undo-outline', titulo: 'Desfazer', acao: () => cmd().undo().run(), on: false },
    { icone: 'ion:arrow-redo-outline', titulo: 'Refazer', acao: () => cmd().redo().run(), on: false },
  ],
])

onBeforeUnmount(() => editor.value?.destroy())
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div role="tablist" class="tabs tabs-border tabs-sm">
        <button type="button" role="tab" class="tab gap-1.5" :class="{ 'tab-active': aba === 'visual' }" :disabled="perdas.length > 0" @click="trocarAba('visual')"><Icon name="ion:create-outline" />Escrever</button>
        <button type="button" role="tab" class="tab gap-1.5" :class="{ 'tab-active': aba === 'html' }" @click="trocarAba('html')"><Icon name="ion:code-slash-outline" />HTML</button>
        <button type="button" role="tab" class="tab gap-1.5" :class="{ 'tab-active': aba === 'previa' }" @click="trocarAba('previa')"><Icon name="ion:eye-outline" />Prévia</button>
      </div>
      <div v-if="editavel" class="flex gap-2">
        <button type="button" class="btn btn-xs btn-ghost" @click="markdownAberto = !markdownAberto"><Icon name="ion:logo-markdown" />Colar Markdown</button>
        <label class="btn btn-xs btn-ghost">
          <Icon name="ion:cloud-upload-outline" />Importar .md/.html
          <input ref="arquivoMd" type="file" accept=".md,.markdown,.txt,.html,.htm,text/markdown,text/html" class="hidden" @change="importarArquivo">
        </label>
      </div>
    </div>

    <div v-if="perdas.length" role="alert" class="alert alert-warning text-sm py-2">
      O modo visual perderia {{ perdas.join(', ') }} deste HTML. Para não estragar a matéria, edite pela aba HTML e confira na Prévia.
    </div>

    <div v-if="markdownAberto" class="rounded-box border border-base-300 p-3 flex flex-col gap-2">
      <textarea v-model="markdown" class="textarea w-full font-mono text-xs" rows="8" placeholder="## Título&#10;&#10;Texto com **negrito**, _itálico_, [link](https://…) e listas." />
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-xs" :disabled="!markdown.trim()" @click="aplicarMarkdown(markdown, false)">Inserir</button>
        <button type="button" class="btn btn-xs btn-outline" :disabled="!markdown.trim()" @click="aplicarMarkdown(markdown, true)">Substituir tudo</button>
      </div>
    </div>

    <div v-show="aba === 'visual'" class="rounded-box border border-base-300 bg-base-100">
      <div v-if="editavel" class="flex flex-wrap items-center gap-1 border-b border-base-300 px-2 py-1.5 sticky top-14 bg-base-100/95 backdrop-blur z-10 rounded-t-box" role="toolbar" aria-label="Formatação">
        <template v-for="(g, gi) in grupos" :key="gi">
          <span v-if="gi" class="w-px h-5 bg-base-300 mx-1" aria-hidden="true" />
          <button
            v-for="b in g" :key="b.titulo" type="button" class="btn btn-sm btn-ghost min-w-8 px-2" :class="[b.on ? 'bg-base-200 text-primary' : '', b.classe]"
            :title="b.titulo" :aria-label="b.titulo" :aria-pressed="b.on" @click="b.acao"
          >
            <Icon v-if="b.icone" :name="b.icone" class="text-base" />
            <template v-else>{{ b.rotulo }}</template>
          </button>
        </template>
      </div>
      <EditorContent :editor="editor" class="px-6 md:px-10 py-6 font-serif text-[18px] leading-[1.7] min-h-[60vh]" />
    </div>

    <textarea
      v-show="aba === 'html'" :value="html" class="textarea w-full font-mono text-xs leading-5 min-h-[60vh] bg-base-100" rows="24" spellcheck="false"
      :disabled="!editavel" aria-label="HTML da matéria" @input="editarHtml(($event.target as HTMLTextAreaElement).value)"
    />

    <div v-show="aba === 'previa'" class="rounded-box border border-base-300 bg-base-100 px-6 md:px-10 py-6 font-serif text-[18px] leading-[1.7] min-h-[60vh]">
      <AdminCarregando v-if="carregandoPrevia" :carregando="true" />
      <!-- eslint-disable-next-line vue/no-v-html -- HTML devolvido pelo filtro do servidor (server/utils/html.ts), o mesmo da página pública -->
      <div v-else class="materia-especial" v-html="previa" />
    </div>

    <span class="text-xs text-base-content/70">
      A Prévia mostra o texto exatamente como vai ao ar: scripts, eventos e iframes que não sejam do YouTube são removidos; imagens, só do Wikimedia Commons.
    </span>
  </div>
</template>

<style>
.editor-materia { outline: none; }
.editor-materia > * + * { margin-top: 0.75em; }
.editor-materia h2 { font-size: 1.6em; font-weight: 800; line-height: 1.2; }
.editor-materia h3 { font-size: 1.25em; font-weight: 700; }
.editor-materia ul { list-style: disc; padding-left: 1.4em; }
.editor-materia ol { list-style: decimal; padding-left: 1.4em; }
.editor-materia blockquote { border-left: 3px solid var(--color-primary); padding-left: 1em; font-style: italic; }
.editor-materia img { max-width: 100%; height: auto; }
.editor-materia img.ProseMirror-selectednode { outline: 3px solid var(--color-primary); }
.editor-materia table td, .editor-materia table th { border: 1px solid var(--color-base-300); padding: 4px 8px; vertical-align: top; }
.editor-materia div[data-youtube-video] iframe { width: 100%; aspect-ratio: 16 / 9; height: auto; border: 0; }
.editor-materia a { text-decoration: underline; }
</style>
