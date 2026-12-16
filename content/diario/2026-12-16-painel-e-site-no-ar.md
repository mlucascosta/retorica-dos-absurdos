---
title: A redação ganhou mesa, e o site ganhou primeira página
data: '2026-12-16'
resumo: O M2 colocou o painel editorial no ar e o M3 ligou as matérias ao site. Do clique em publicar até a capa, menos de um minuto.
marco: M2 + M3 · Painel e site
---

A versão 0.2.0 juntou dois marcos de uma vez. O M2 é o lado de dentro: o painel onde pautas viram matérias. O M3 é o lado de fora: o site que mostra as matérias quando elas ficam prontas.

## Por dentro: o painel

O painel segue os oito passos do manual, da pauta à avaliação depois da publicação. Algumas decisões que valem registro:

- **Entrada só por convite.** Não há cadastro aberto. A pessoa recebe um convite, entra por link mágico no e-mail e já chega com o papel definido. Conta sem convite não vê nada, nem a lista de pautas.
- **Sem senha.** O login é sempre por link enviado ao e-mail. Uma senha a menos para vazar.
- **Sem chave-mestra.** O site não usa a chave de serviço do banco, aquela que passa por cima de todas as regras. Tudo o que o painel faz, ele faz com as permissões de quem está logado.
- **Arquivamento triplo das fontes.** Captura da página com impressão digital (SHA-256), cópia de segurança e registro no Wayback Machine. Se a fonte mudar amanhã, a gente prova o que estava lá hoje.

## A IA tem cadeira, mas não tem caneta

A redação tem um assistente de IA, o Assistente do Fausto, que roda no Grok. Ele tem conta própria e um papel próprio no banco: lê o que está em produção e grava sugestões numa fila. Não muda status, não aprova, não publica. Alguém da redação aceita ou recusa cada sugestão, e o motivo fica registrado. É a regra 8 do manual transformada em permissão de banco: a IA rascunha, o humano decide.

## Por fora: o site

Cada matéria ganhou página com selo SÁTIRA, tarja do formato e, quando parte de um fato real, um bloco “Ponto de partida real” com as fontes confirmadas. Buscadores recebem a marcação `SatiricalArticle`, o tipo que o schema.org criou justamente para isso.

As páginas se atualizam sozinhas a cada minuto. Publicou no painel, aparece na capa sem precisar de deploy. Matéria retirada não vira 404: o endereço continua dizendo quando e por que ela saiu.

## Próximo passo

A primeira matéria. E, para ela, um recurso novo.
