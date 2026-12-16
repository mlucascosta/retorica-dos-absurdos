# ADR 0005 — Acesso por convite e IA assistente com papel próprio

- **Status:** aceita
- **Data:** 2026-12-16

## Contexto

O painel (M2) precisa de contas para a redação sem cadastro público e sem a chave `service_role` (ADR 0003). O convite pelo painel do Supabase usa a API de administração, que exige essa chave.

A direção editorial também quer usar o Grok (xAI) como assistente: garimpo de pautas, ângulos, manchetes, rascunhos e respostas a leitores. A regra 8 do manual diz que a IA auxilia e o humano responde.

## Decisão

**Convites.** O admin registra o convite (`convidar`) com e-mail, nome e papel. Quando a pessoa pede o link mágico pela primeira vez, o Auth cria a conta e um gatilho em `auth.users` cria o perfil com o papel do convite. Conta sem convite não ganha perfil, e sem perfil as funções de papel devolvem falso e o RLS fecha tudo. O hook *Before User Created* (`hook_antes_de_criar_usuario`) recusa a criação da conta já na entrada, quando ligado no Supabase.

**Login.** Só link mágico, em fluxo implícito, para o link funcionar em outro aparelho (o convite chega no e-mail da pessoa, não no navegador de quem convidou). Sem senha para pessoas (contraponto 4.4 do plano).

**IA assistente.** Papel `assistente_ia`, com conta própria. Lê pautas, fontes e matérias em andamento e grava só em `sugestoes_ia`. Não está em `eh_redacao()`, então não chama nenhuma função de transição, não lê log, jurídico, convites nem configuração. A redação aceita ou recusa cada sugestão (`decidir_sugestao`), e o log registra. Aceitar não copia nada para a matéria: quem escreve é a redação.

## Consequências

- Nenhuma chave com poder total fica em servidor ou no Grok.
- A conta da IA precisa de senha (um bot não abre e-mail). Ela é criada pelo admin no painel do Supabase, depois do convite com papel `assistente_ia`, e a senha fica só nos segredos do Grok Bot. Se vazar, o pior caso é sugestão indevida na fila, recusável e registrada.
- Fila de sugestões tem teto (200 pendentes por conta) para um bot descontrolado não soterrar a redação.
- Respostas a leitores escritas pela IA são rascunho (`resposta_leitor`); quem publica é uma pessoa.
