<script setup lang="ts">
useSeoMeta({
  title: 'Privacidade',
  description: 'Que dados o Retórica dos Absurdos trata, por quê, onde ficam, por quanto tempo e como pedir acesso ou exclusão.',
})
const { canais } = useAppConfig()
</script>

<template>
  <article class="flex flex-col gap-6 max-w-3xl">
    <h1 class="font-serif font-extrabold text-4xl md:text-5xl tracking-tight m-0">Privacidade</h1>
    <p class="font-mono text-xs text-base-content/70 m-0">Versão 1.0 · em vigor desde 16 de dezembro de 2026 · substitui a versão 0.1, de 5 de novembro de 2026</p>

    <div class="prosa">
      <p>
        Resumo: quem só lê o Retórica dos Absurdos não é identificado. Não há cadastro de leitor, cookie de rastreamento,
        anúncio, pixel de rede social nem ferramenta de estatística de terceiros. Os dados pessoais que tratamos são os da
        própria redação e os que aparecem, por serem públicos, nas fontes das matérias.
      </p>

      <h2>Quem é o controlador</h2>
      <p>
        O Retórica dos Absurdos, publicação independente, é o controlador dos dados descritos aqui, nos termos da Lei
        Geral de Proteção de Dados (Lei 13.709/2018). Como agente de tratamento de pequeno porte, a publicação não é
        obrigada a nomear um encarregado (Resolução CD/ANPD nº 2/2022), mas mantém um canal para os titulares, descrito
        no fim desta página.
      </p>

      <h2>Se você só lê o site</h2>
      <ul>
        <li><strong>O que tratamos:</strong> nada que identifique você. As páginas são servidas sem cookies e sem login.</li>
        <li>
          <strong>Registros técnicos:</strong> a hospedagem (Vercel) registra endereço IP, navegador, página pedida e horário
          para entregar o site, conter abusos e investigar falhas. Não cruzamos esses registros com nada nem os usamos para
          traçar perfil. Base legal: legítimo interesse (art. 7º, IX) na segurança e no funcionamento do serviço.
        </li>
        <li><strong>Fontes e ícones:</strong> servidos pelo próprio site. Seu navegador não fala com o Google ou outro terceiro para desenhar uma letra.</li>
        <li><strong>Fotos e vídeos de terceiros:</strong> algumas matérias mostram fotos do Wikimedia Commons (upload.wikimedia.org) e vídeos do YouTube no modo de privacidade reforçada (youtube-nocookie.com). Ao abrir essas matérias, seu navegador baixa a foto ou o player desses serviços, que recebem seu endereço IP. O YouTube só grava dados de uso se você der play. Nenhum outro domínio pode carregar imagem ou vídeo no site.</li>
        <li><strong>Links externos:</strong> as fontes das matérias abrem sites de terceiros, com políticas próprias. Esses links saem sem informar de onde você veio.</li>
      </ul>

      <h2>Se você faz parte da redação</h2>
      <p>Quem acessa o painel editorial tem os seguintes dados tratados, para executar a colaboração (art. 7º, V) e cumprir o manual editorial:</p>
      <ul>
        <li><strong>Cadastro:</strong> nome, e-mail e papel (editor, revisor, administrador ou assistente de IA). O acesso só existe por convite.</li>
        <li><strong>Login:</strong> por link mágico enviado ao e-mail. Não guardamos senha. A sessão fica no armazenamento local do navegador e acaba ao clicar em Sair.</li>
        <li>
          <strong>Registro editorial:</strong> cada passo de uma pauta ou matéria grava quem fez e quando, num log encadeado
          por hash que não pode ser apagado nem alterado. É o que permite provar critério e corrigir erros. Esse registro é
          mantido enquanto o site existir.
        </li>
        <li>
          <strong>Assistente de IA:</strong> o Assistente do Fausto, que roda no Grok (xAI), lê pautas e matérias com uma
          conta própria e só escreve sugestões que alguém da redação aceita ou recusa. Não lê dados de leitores, porque não
          existem.
        </li>
      </ul>

      <h2>Dados de terceiros nas fontes</h2>
      <p>
        Matérias de Categoria A se apoiam em fatos públicos. Arquivamos capturas das páginas de origem, com hash, num
        armazenamento privado da redação, para provar o que estava publicado se a fonte mudar ou sumir. Essas capturas
        podem conter nomes de pessoas públicas ou agentes públicos citados nas notícias. Base legal: exercício da atividade
        jornalística (art. 4º, II, a) e regular exercício de direitos (art. 7º, VI). Só a redação tem acesso.
      </p>

      <h2>Onde os dados ficam</h2>
      <ul>
        <li><strong>Banco de dados, login e capturas:</strong> Supabase, na região de São Paulo (sa-east-1).</li>
        <li><strong>Site e funções:</strong> Vercel, com funções na região de São Paulo (gru1) e entrega por rede global de servidores.</li>
        <li><strong>E-mails do painel:</strong> enviados pelo provedor de e-mail configurado no Supabase.</li>
        <li><strong>Assistente de IA:</strong> xAI (Grok), nos Estados Unidos, só para conteúdo editorial.</li>
      </ul>
      <p>Quando há transferência internacional, ela se apoia nas garantias contratuais desses fornecedores (art. 33, II).</p>

      <h2>Por quanto tempo</h2>
      <ul>
        <li>Registros técnicos de acesso: pelo prazo de retenção da Vercel, sem cópia nossa.</li>
        <li>Cadastro da redação: enquanto a pessoa colaborar. Depois, a conta é desativada; o nome continua no registro editorial.</li>
        <li>Capturas de fontes: enquanto a matéria estiver no ar ou puder ser contestada.</li>
      </ul>

      <h2>Seus direitos</h2>
      <p>
        Você pode pedir confirmação de tratamento, acesso, correção, anonimização, portabilidade ou exclusão (art. 18).
        Um limite: o registro editorial não é apagado, porque é a prova de como uma matéria foi feita e corrigida. Nesses
        casos explicamos o motivo por escrito. Você também pode reclamar à ANPD em
        <a href="https://www.gov.br/anpd" rel="noopener noreferrer">gov.br/anpd</a>.
      </p>

      <h2>Como falar com a gente</h2>
      <p v-if="canais.email">
        Escreva para <a :href="`mailto:${canais.email}?subject=LGPD`">{{ canais.email }}</a> com o assunto “LGPD”.
        Respondemos em até 15 dias.
      </p>
      <p v-else>
        O canal por e-mail está sendo configurado e será publicado nesta página, com data. Enquanto isso, quem faz parte da
        redação pode pedir dentro do painel.
      </p>

      <h2>Quando esta página muda</h2>
      <p>
        Formulário de contato e newsletter estão previstos. Antes que entrem no ar, esta página ganha uma versão nova
        dizendo que dados eles tratam, com qual base legal e por quanto tempo. Toda versão traz a data no topo.
      </p>
    </div>
  </article>
</template>
