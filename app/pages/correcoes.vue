<script setup lang="ts">
useSeoMeta({
  title: 'Correções',
  description: 'Política de correções e registro público de correções do Retórica dos Absurdos.',
})
const { recursos, canais } = useAppConfig()
const { data: correcoes } = await useFetch('/api/publico/correcoes', { key: 'correcoes', default: () => [] })
const NOMES: Record<string, string> = { fato_de_origem: 'Fato de origem', identificacao: 'Identificação', atribuicao: 'Atribuição', outro: 'Outro' }
</script>

<template>
  <div class="flex flex-col gap-10 max-w-4xl">
    <header class="flex flex-col gap-3">
      <h1 class="font-serif font-extrabold text-4xl md:text-5xl tracking-tight m-0">Correções</h1>
      <p class="font-serif text-lg text-base-content/80 m-0">
        Sátira séria tem protocolo de erro. Quando erramos um fato de origem, corrigimos no texto, registramos aqui e
        avisamos nos canais onde a matéria circulou.
      </p>
      <NuxtLink v-if="recursos.contato" to="/contato?assunto=correcao" class="btn btn-primary rounded-full self-start">Solicitar correção</NuxtLink>
    </header>

    <section class="prosa">
      <h2>O que conta como erro</h2>
      <p>
        Sátira inventa de propósito. O que ela não pode inventar é o chão em que pisa. Corrigimos quando erramos algo
        que apresentamos como real:
      </p>
      <ul>
        <li><strong>Fato de origem:</strong> data, número, lei, documento ou declaração que está no “Ponto de partida real” ou na linha do tempo e está errado.</li>
        <li><strong>Atribuição:</strong> uma frase ou decisão real creditada à pessoa ou ao órgão errado.</li>
        <li><strong>Identificação:</strong> faltou deixar claro que um trecho era ficção, ou um documento fictício saiu sem a tarja DOCUMENTO FICTÍCIO — SÁTIRA.</li>
        <li><strong>Outro:</strong> link quebrado de fonte, captura que não corresponde ao que diz, erro que muda o sentido.</li>
      </ul>
      <p>
        Não é erro discordar da piada, achar o alvo injusto ou não achar graça. Isso é crítica, e é bem-vinda, mas não
        entra neste registro.
      </p>

      <h2>Como corrigimos</h2>
      <ol>
        <li>Identificamos a informação incorreta.</li>
        <li>Verificamos sua origem, na fonte primária sempre que existir.</li>
        <li>Corrigimos o conteúdo. A matéria ganha uma versão nova; a anterior fica guardada no registro interno.</li>
        <li>Registramos a alteração nesta página e no pé da própria matéria, com o texto antes e depois.</li>
        <li>Publicamos esclarecimento nos canais onde o erro circulou, quando ele tiver circulado significativamente.</li>
        <li>Retiramos a publicação quando não for possível corrigir adequadamente.</li>
      </ol>
      <p>
        Não apagamos silenciosamente um erro relevante. Uma matéria retirada continua com endereço próprio, informando a
        data e o motivo, e responde com o código 410 para buscadores.
      </p>

      <h2>Como pedir uma correção</h2>
      <p v-if="canais.email">
        Escreva para <a :href="`mailto:${canais.email}?subject=Correção`">{{ canais.email }}</a> com o endereço da matéria,
        o trecho e, se puder, a fonte que mostra o erro.
      </p>
      <p v-else>
        Abra uma <a href="https://github.com/mlucascosta/retorica-dos-absurdos/issues/new?title=Corre%C3%A7%C3%A3o%3A%20" rel="noopener">issue pública no GitHub</a>
        com o endereço da matéria, o trecho e a fonte que mostra o erro. Ela é pública: não inclua dados pessoais. O canal
        por e-mail será publicado aqui assim que estiver no ar.
      </p>
      <p>
        Quem avisou primeiro pode ser creditado na nota da correção, se quiser. Pedidos de remoção por motivo jurídico
        seguem o protocolo de ocorrências do manual, não esta página.
      </p>
    </section>

    <section class="flex flex-col gap-3" aria-labelledby="titulo-registro">
      <h2 id="titulo-registro" class="font-serif font-extrabold text-2xl m-0">Registro público</h2>
      <div class="overflow-x-auto rounded-box border border-base-300">
        <table class="table">
          <thead>
            <tr>
              <th>Data</th>
              <th>Matéria</th>
              <th>O que estava errado</th>
              <th>Correção</th>
              <th>Tipo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-if="!correcoes?.length">
              <td colspan="5" class="text-center text-base-content/70 py-8">Nenhuma correção registrada até agora.</td>
            </tr>
            <tr v-for="c in correcoes" :key="c.id">
              <td class="whitespace-nowrap">{{ dataPublicacao(c.publicada_em) }}</td>
              <td>
                <NuxtLink v-if="c.materia" :to="`/m/${c.materia.slug}`">{{ c.materia.manchete }}</NuxtLink>
                <span v-else class="text-base-content/70">Matéria retirada do ar</span>
              </td>
              <td><s>{{ c.antes }}</s></td>
              <td>{{ c.depois }}<div v-if="c.nota_publica" class="text-xs text-base-content/70">{{ c.nota_publica }}</div></td>
              <td>{{ NOMES[c.tipo] ?? c.tipo }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
