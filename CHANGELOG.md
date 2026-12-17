# Changelog

Todas as mudanças relevantes do site e do sistema editorial do Retórica dos Absurdos.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/) e o projeto usa [versionamento semântico](https://semver.org/lang/pt-BR/). Cada versão corresponde a um `release/vX.Y.Z` do GitFlow que entrou em `main`.

Este arquivo registra o que mudou no **código**. Decisões editoriais (pautas, recusas, correções de matérias) não entram aqui: as correções públicas ficam em `/correcoes` no site.

## [Não lançado]

## [0.7.3] — 2026-12-16 · Correção crítica no servidor

### Corrigido

- **Todas as rotas que passam pelo filtro de HTML davam erro 500 em produção desde a 0.3.0** (lista de matérias, territórios, página da matéria, Prévia, bot): o `sanitize-html` faz `require()` do `htmlparser2` 12, que é só ESM, e o runtime da Vercel recusa. As dependências agora são embutidas no bundle do servidor (`nitro.externals.inline`). O site seguia de pé só pelo cache do ISR.
- A Prévia e a publicação do bot recusavam qualquer HTML com `<iframe>` ou `<script>` (validador genérico de XSS do nuxt-security). Esses dois endpoints limpam o HTML com o filtro do site, então o validador foi desligado só neles.

## [0.7.2] — 2026-12-16 · Pareamento do bot sem copiar segredo

### Adicionado

- O bot gera o próprio token no ambiente dele e envia só o SHA-256 para `POST /api/bot/parear`. O pedido aparece em `/admin/config` com uma impressão digital (ex.: `A1B2-C3D4`); o admin aprova se for igual à que o bot mostrou. Ninguém copia segredo entre sistemas. Máximo de 10 pedidos por dia; só um pendente por vez.

## [0.7.1] — 2026-12-16 · Tela de edição redesenhada

### Alterado

- Tela da matéria no painel no padrão de editor: barra fixa com status, versão, "salvo/não salvo" e ações; manchete e subtítulo sem moldura; editor ocupando a coluna central; roteiro da piada, ponto de partida e linha do tempo em seções recolhíveis; painel lateral com Publicação (etapas, endereço, especial, palavras e tempo de leitura), Classificação, Sugestões da IA e Versões.
- Barra do editor com ícones agrupados; abas Escrever / HTML / Prévia.

### Corrigido

- Contagem de palavras usava o texto antigo; agora conta o texto do editor.
- Botões da barra apareciam ativos sem o editor estar em foco.

## [0.7.0] — 2026-12-16 · Bot publicador (Benjamin A. Rolla)

### Adicionado

- **Publicação automática pela IA**, por decisão da direção (muda a Regra 8 para o bot): `POST /api/bot/publicar` com `Authorization: Bearer <token>`. O token é gerado e revogado em `/admin/config`, aparece uma vez e é guardado só como hash.
- Travas no banco (`bot_publicar`): liga/desliga (começa desligado), limite diário (5, até 10), recusa pessoa privada, vítimas, menores e piada com aparência, exige 2+ fontes https e não aceita rede social como única prova. O HTML é conferido contra o filtro do site antes de ir ao ar.
- A matéria sai com a assinatura configurada e um aviso ao leitor: escrita e publicada pela IA, sem revisão humana prévia. O log registra `publicada_pelo_bot`; o admin que gerou o token fica como responsável.

## [0.6.1] — 2026-12-16 · Largura das imagens

### Corrigido

- O filtro descartava o `style` das imagens, que podiam passar da largura da coluna no celular. Agora o estilo é mantido, e o CSS limita imagem e vídeo a 100% da coluna.

## [0.6.0] — 2026-12-16 · Editor de matérias

### Adicionado

- **Editor de verdade no painel** (Tiptap 3, licença MIT): abas Visual, HTML e Prévia. Títulos, negrito, itálico, citação, listas, links, imagem com legenda e crédito, vídeo do YouTube, tabela e separador. Importa `.md` e `.html` e aceita Markdown colado.
- O modo visual preserva estilos inline e blocos (`section`, `aside`, `figure`, legendas). Se algum HTML não sobreviver à ida e volta, o modo visual fica bloqueado e o painel manda editar pela aba HTML, sem gravar uma versão achatada.
- A Prévia usa o mesmo filtro do site (`POST /api/previa`): o que aparece ali é o que vai ao ar.
- O texto corrido usado na revisão e na contagem de palavras é gerado a partir do editor.

## [0.5.0] — 2026-12-16 · Imagens nas matérias

### Adicionado

- O HTML especial aceita `<img>` do Wikimedia Commons (upload.wikimedia.org), com carregamento sob demanda. Imagem de qualquer outro domínio é removida, e a CSP libera só esse domínio em `img-src`.
- `/privacidade` explica o que o Wikimedia e o YouTube recebem do leitor.

## [0.4.2] — 2026-12-16 · Correção de tipo

### Corrigido

- Tipo do conversor de iframe do YouTube (o build da 0.4.1 não passava na checagem de tipos).

## [0.4.1] — 2026-12-16 · Iframe do YouTube no HTML

### Alterado

- O HTML especial aceita `<iframe src="…">` com link do YouTube (watch, youtu.be, embed, shorts), convertido no player seguro do servidor. Iframes de qualquer outro endereço continuam removidos.

## [0.4.0] — 2026-12-16 · Dispensa de revisor e publicação agendada

### Adicionado

- **Dispensa do revisor externo para pessoas públicas com prova:** o admin pode dispensar, por versão, com justificativa de 80+ caracteres; não vale com pessoa privada, aparência física, vítimas ou menores na matriz; em Categoria A exige fonte confirmada com arquivamento triplo. Vai para o log e aparece na página da matéria.
- **Publicação agendada e fila com cadência:** o admin agenda uma matéria aprovada para um horário ou a coloca na fila (próximo horário livre conforme intervalo e janela em `/admin/config`). O banco publica sozinho a cada 5 minutos (pg_cron). Nada é aprovado automaticamente.
- **Vídeo do YouTube no modo especial:** a redação escreve `<div data-youtube="ID"></div>` e o servidor monta o player (youtube-nocookie, com sandbox). A CSP libera só esse domínio em `frame-src`.

### Segurança

- O HTML das matérias nunca executa JavaScript: iframe escrito no HTML continua bloqueado, e 12 testes novos cobrem script, svg, eventos `on*`, `javascript:`, `data:`, `srcdoc`, `<style>`, `<meta>` e `<base>`.

## [0.3.0] — 2026-12-16 · Linha do tempo, modo especial e páginas institucionais

### Adicionado

- **Modo especial:** reportagem com corpo em HTML e CSS inline (`materias.corpo_html`) e página larga (`materias.especial`). O HTML é sanitizado no servidor (lista de tags e propriedades CSS, sem script, iframe, eventos nem `url()`), conta como conteúdo para versões e verificações, e ganha selo ESPECIAL no site.
- **Linha do tempo das matérias:** marcos datados (dia, mês ou ano) com fonte, editados no painel (um a um ou colando vários). Aparecem na matéria e em `/linha-do-tempo` só quando a matéria vai ao ar, e congelam depois da publicação. Regras no banco (gatilho + RLS) e 12 testes novos.
- Três posts no diário de construção: M1, M2 + M3 e linha do tempo.
- Espaço `canais.email` na configuração para o e-mail da redação (correções e LGPD).

### Alterado

- `/privacidade` reescrita (versão 1.0): o que se trata de leitores e da redação, bases legais, onde os dados ficam (São Paulo), IA, retenção e direitos.
- `/correcoes`: o que conta como erro numa publicação de sátira, como pedir correção e o que muda na matéria.

## [0.2.0] — 2026-12-16 · M2 Painel + M3 Matérias no site

### Adicionado

- **M2 — Painel da redação** (`/admin`): login por link mágico, painel com estoque, cadência e diversidade, banco de pautas, ficha de pauta com fontes e arquivamento triplo (captura com SHA-256 em bucket privado, backup e Wayback), editor de matéria com os cinco movimentos e versões, controle editorial com as quatro verificações, matriz de risco, revisor externo e aprovação, fluxo dos 8 passos, log editorial com verificação da cadeia de hash e exportação CSV, usuários e convites, taxonomias e configurações.
- Acesso por convite sem `service_role`: o perfil nasce do convite no primeiro login; conta sem convite não acessa nada (ADR 0005).
- Passo 8: `avaliar_materia` registra a avaliação depois da publicação.
- Papel `assistente_ia` e fila de **sugestões da IA** para o Grok: lê o que está em produção, grava só sugestões; a redação aceita ou recusa, com log (ADR 0005).
- **M3 — Site público com as matérias:** página da matéria (`/m/[slug]`) com selo, tarja do formato, categoria, ponto de partida real e fontes confirmadas (Categoria A), aviso de sátira e correções; destaque e mais recentes na home; listagens por território e formato; registro público de correções; `sitemap.xml` e `feed.xml`. Marcação `SatiricalArticle` (schema.org) para buscadores identificarem a sátira.
- Páginas com matérias em ISR de 60 s: o que for publicado no painel aparece no site em até 1 minuto, sem novo deploy.
- Matéria retirada mantém o endereço e responde 410, informando só a data (política de correções).
- Capa em formato de jornal (tela P01): manchete principal, mais recentes, faixa do Formato 8, grade por território e coluna de formatos.
- Campo "ponto de partida real" no editor (Categoria A): o que é fato e o que é sátira.
- Testes de banco para convites, papéis, configuração, painel, sugestões e leitura pública (90 testes no total).

### Alterado

- Matéria avaliada (passo 8) continua visível no site; antes só a publicada aparecia.
- O leitor anônimo não vê mais quem da redação registrou uma correção.

## [0.1.0] — 2026-12-16 · M0 Fundação + M1 Dados

Primeira versão em produção. Junta o M0 (PR #1) e o M1 (PRs #2 e #4).

### Adicionado

- Licença MIT para o código. Textos, marca e conteúdo editorial: todos os direitos reservados.
- **M1 — Banco de dados.** Modelo do design (pautas, fontes com arquivamento triplo, matérias, versões, verificações, matriz de risco, revisor externo, aprovações, correções, registro de alvos, ocorrências, notificações jurídicas, log editorial).
- Regras do manual no próprio banco: o status de uma matéria só muda por funções que exigem as quatro verificações, a matriz de risco, a assinatura do revisor externo (Categoria A com alvo identificável) e a fonte com arquivamento triplo. Nem o dono do banco consegue pular isso.
- Verificações, assinatura e aprovação valem para uma versão da matéria. Uma edição depois da aprovação devolve a matéria para rascunho.
- Kill switch em três níveis (nível 3 só pelo admin, retira a matéria do ar) e prazos jurídicos de 24 h, 72 h e 7 dias úteis, conforme o Addendum v1.1.
- Log editorial só de inserção, com cadeia de hash e `verificar_log()` para provar que não foi adulterado.
- RLS por papel (leitor anônimo, editor, admin, revisor externo) e privilégios por coluna: o leitor anônimo só vê matérias publicadas e só as colunas do site.
- 36 testes de banco com PGlite (Postgres em WebAssembly), rodando no CI sem Docker.
- Projeto Supabase de homologação com as migrações aplicadas e os advisors conferidos.
- ADR 0004 (regras no banco) e este changelog.
- Site em Nuxt 4 com Node.js 26 LTS na Vercel, funções em São Paulo (`gru1`).
- Contrato visual do Claude Design: tema daisyUI "retorica", barra superior com o selo SÁTIRA, wordmark, menu, rodapé, tarjas de formato, espaço de anúncio (desligado) e a página 404 "Ofício nº 404".
- Páginas exigidas pelo manual antes de qualquer matéria: manifesto e as doze regras, política editorial, política de correções, identificação de sátira, privacidade, territórios e formatos.
- Diário de construção (`/diario`) com o primeiro post.
- Cabeçalhos de segurança (CSP restrita, HSTS, X-Frame-Options), fontes e ícones servidos pelo próprio site, sem CDN.
- CI com lint, checagem de tipos, testes, build em Node 26, auditoria de dependências (audit-ci) e varredura de segredos (gitleaks).
- Teste automático do contraste do tema (WCAG 2.2 AA).
- ADRs 0001 a 0003.

### Segurança

- Dependências atualizadas antes do release (vite, ws, cross-spawn e outras com alertas altos e críticos publicados depois de 5/nov).
- `tar` forçado para 8.x dentro do `@mapbox/node-pre-gyp` (ferramenta de build da Vercel), via `overrides` no `package.json`.

### Alterado em relação ao design

- Cor do selo SÁTIRA e dos botões de `#ff385c` para `#e31c5f`, e texto escuro sobre secondary, accent e info, por contraste (ADR 0002).

[Não lançado]: https://github.com/mlucascosta/retorica-dos-absurdos/compare/main...develop
[0.2.0]: https://github.com/mlucascosta/retorica-dos-absurdos/releases/tag/v0.2.0
[0.1.0]: https://github.com/mlucascosta/retorica-dos-absurdos/releases/tag/v0.1.0
