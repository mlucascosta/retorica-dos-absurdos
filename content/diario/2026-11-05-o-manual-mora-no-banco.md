---
title: O manual mora no banco, não na tela
data: '2026-11-05'
resumo: No M1, as regras editoriais viraram regras do banco de dados. Se a tela tiver um bug, o banco recusa mesmo assim.
marco: M1 · Dados
---

Um manual editorial tem um defeito de fábrica: depende de alguém lembrar dele. No M1, a gente tirou essa dependência. As regras que importam foram escritas no próprio banco de dados, e não só nos botões do painel.

## O que isso quer dizer na prática

Uma matéria não muda de status porque alguém clicou num botão. Ela muda porque uma função do banco conferiu tudo o que o manual exige antes de deixar passar:

- as quatro verificações, factual, humorística, de responsabilidade e editorial;
- a matriz de risco preenchida;
- fonte com arquivamento triplo para matéria de Categoria A, aquela que parte de um fato real;
- assinatura de um revisor externo quando há alvo identificável.

Faltou um item, o banco recusa e diz o quê. Nem quem administra o banco consegue pular a fila pela interface.

## Verificação vale para uma versão

Uma matéria aprovada que é editada depois volta para rascunho. As verificações valiam para o texto que foi lido, não para o que alguém escreveu depois. Parece burocracia. É o que impede a frase mais perigosa de uma redação: “mexi só numa vírgula”.

## Um registro que não pode ser apagado

Cada passo do fluxo vai para um log só de inserção, encadeado por hash: cada linha carrega a impressão digital da anterior. Se alguém alterar o passado, a cadeia quebra e o painel mostra onde. É o mesmo princípio de um livro-caixa com páginas numeradas, com um pouco mais de matemática.

## E quem garante que funciona?

Testes. Trinta e seis, na época, rodando num Postgres que cabe dentro do navegador (PGlite), a cada pull request. Eles tentam fazer as coisas erradas de propósito: publicar sem verificação, aprovar sem revisor, apagar o log. O teste passa quando o banco diz não.

## Próximo passo

O M2: o painel da redação, a tela por onde tudo isso vai ser usado no dia a dia.
