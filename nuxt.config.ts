import tailwindcss from '@tailwindcss/vite'

// Endereço do Supabase do ambiente (produção ou homologação), lido no build para a CSP.
const ambiente = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
const supabaseUrl = ambiente.NUXT_PUBLIC_SUPABASE_URL ?? ''
const supabaseOrigens = supabaseUrl ? [supabaseUrl, supabaseUrl.replace(/^https:/, 'wss:')] : []

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2026-11-01',
  devtools: { enabled: false },

  modules: ['@nuxt/eslint', '@nuxt/content', '@nuxt/icon', 'nuxt-security'],

  css: ['~/assets/css/main.css'],

  // Só valores públicos por natureza (ADR 0003). Preenchidos por NUXT_PUBLIC_SUPABASE_URL/KEY.
  runtimeConfig: {
    public: {
      supabaseUrl: '',
      supabaseKey: '',
      // Endereço canônico do site (sitemap, feed, Open Graph). NUXT_PUBLIC_SITE_URL troca no domínio próprio.
      siteUrl: 'https://retorica-dos-absurdos.vercel.app',
    },
  },

  // O Node 26 traz SQLite embutido (node:sqlite): sem módulo nativo para compilar.
  content: {
    experimental: { sqliteConnector: 'native' },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  app: {
    head: {
      htmlAttrs: { 'lang': 'pt-BR', 'data-theme': 'retorica' },
      meta: [
        { name: 'description', content: 'Publicação brasileira de sátira. A realidade não precisa de nossa ajuda para ser absurda.' },
        { name: 'theme-color', content: '#ffffff' },
        { property: 'og:site_name', content: 'Retórica dos Absurdos' },
        { property: 'og:locale', content: 'pt_BR' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  // Ícones Ionicons empacotados no próprio site: nenhuma requisição a CDN.
  icon: {
    mode: 'css',
    provider: 'none',
    fallbackToApi: false,
    serverBundle: 'local',
    // Ícones com nome dinâmico não são achados pela varredura; ficam listados aqui.
    clientBundle: { scan: true, includeCustomCollections: true, icons: [
      'ion:link-outline', 'ion:chatbox-ellipses-outline', 'ion:list-outline', 'ion:remove-outline', 'ion:image-outline', 'ion:logo-youtube',
      'ion:grid-outline', 'ion:arrow-undo-outline', 'ion:arrow-redo-outline',
      'ion:menu-outline', 'ion:close-outline', 'ion:link-outline', 'ion:time-outline', 'ion:flash-outline', 'ion:arrow-forward-outline', 'ion:paper-plane',
      // Menu do painel
      'ion:grid-outline', 'ion:file-tray-stacked-outline', 'ion:newspaper-outline', 'ion:git-branch-outline',
      'ion:sparkles-outline', 'ion:list-outline', 'ion:pricetags-outline', 'ion:people-outline', 'ion:settings-outline',
      'ion:shield-checkmark-outline', 'ion:log-out-outline',
    ] },
  },

  routeRules: {
    // Páginas com matérias: geradas sob demanda e guardadas em cache por 60 s (ISR).
    // Uma matéria publicada no painel aparece no site em até 1 minuto.
    '/': { isr: 60, prerender: false },
    '/m/**': { isr: 60, prerender: false },
    '/t/**': { isr: 60, prerender: false },
    '/f/**': { isr: 60, prerender: false },
    '/correcoes': { isr: 300, prerender: false },
    '/linha-do-tempo': { isr: 300, prerender: false },
    '/api/publico/linha-do-tempo': { isr: 300 },
    '/sitemap.xml': { isr: 3600, prerender: false },
    '/feed.xml': { isr: 600, prerender: false },
    '/api/publico/**': { isr: 60 },
    // Estes endpoints recebem HTML de matéria (com iframe do YouTube, por exemplo) e o limpam eles mesmos
    // com o filtro do site (server/utils/html.ts). O validador genérico de XSS recusaria o corpo inteiro.
    '/api/previa': { security: { xssValidator: false } },
    '/api/bot/publicar': { security: { xssValidator: false } },
    // Área administrativa (M2): sem SSR, sem indexação.
    '/admin/**': {
      ssr: false,
      headers: { 'X-Robots-Tag': 'noindex, nofollow' },
    },
  },

  nitro: {
    preset: 'vercel',
    // Funções em São Paulo, perto do Supabase (sa-east-1).
    vercel: { functions: { regions: ['gru1'] } },
    // sanitize-html (CommonJS) faz require() do htmlparser2 12, que é só ESM. O runtime da Vercel recusa
    // require de ESM em tempo de execução, então essas dependências são embutidas no bundle do servidor.
    externals: { inline: ['sanitize-html', 'htmlparser2', 'domhandler', 'domutils', 'dom-serializer', 'domelementtype', 'entities'] },
    prerender: {
      crawlLinks: true,
      routes: ['/sobre', '/politica-editorial', '/aviso-de-satira', '/privacidade', '/diario'],
      failOnError: true,
    },
  },

  security: {
    headers: {
      contentSecurityPolicy: {
        'default-src': ["'self'"],
        'base-uri': ["'none'"],
        'font-src': ["'self'"],
        'img-src': ["'self'", 'data:', 'blob:', ...supabaseOrigens.slice(0, 1), 'https://upload.wikimedia.org'],
        'style-src': ["'self'", "'unsafe-inline'"],
        'script-src': ["'self'", "'strict-dynamic'", "'nonce-{{nonce}}'", "'wasm-unsafe-eval'"],
        'connect-src': ["'self'", ...supabaseOrigens],
        'form-action': ["'self'"],
        'frame-ancestors': ["'none'"],
        // Único iframe permitido: o vídeo do YouTube que o servidor monta a partir do ID (server/utils/html.ts).
        'frame-src': ['https://www.youtube-nocookie.com'],
        'object-src': ["'none'"],
        'upgrade-insecure-requests': true,
      },
      strictTransportSecurity: { maxAge: 63072000, includeSubdomains: true, preload: true },
      xFrameOptions: 'DENY',
      referrerPolicy: 'strict-origin-when-cross-origin',
      permissionsPolicy: {
        'camera': [],
        'microphone': [],
        'geolocation': [],
        'display-capture': [],
        'fullscreen': [],
      },
      crossOriginEmbedderPolicy: false,
    },
    // Limite de taxa em memória não funciona em funções serverless;
    // os formulários públicos (M3) terão limite no banco.
    rateLimiter: false,
  },

  typescript: {
    strict: true,
  },
})
