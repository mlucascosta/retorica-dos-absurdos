-- Modo especial: reportagens longas com HTML próprio (CSS inline), lidas dentro do site.
-- O HTML é conteúdo: mudar cria versão nova e invalida verificações, como o texto comum.
-- O site sanitiza o HTML antes de exibir (lista de tags e propriedades CSS permitidas).

alter table public.materias
  add column especial boolean not null default false,
  add column corpo_html text check (corpo_html is null or length(corpo_html) <= 400000);

comment on column public.materias.especial is 'Reportagem especial: página larga, sem coluna lateral.';
comment on column public.materias.corpo_html is 'Corpo em HTML com CSS inline. Quando presente, substitui o corpo em texto no site.';

create or replace function public.materias_antes()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_conteudo_mudou boolean;
begin
  if tg_op = 'INSERT' then
    if not public.transicao_aberta() then
      perform public.exigir(new.status in ('com_angulo', 'formatada', 'rascunho'),
        'Uma matéria nasce em com_angulo, formatada ou rascunho.');
      new.versao := 1;
      new.publicada_em := null;
    end if;
    return new;
  end if;

  -- Status só muda pelas funções de transição.
  if new.status is distinct from old.status and not public.transicao_aberta() then
    raise exception 'Status da matéria só muda pelas funções de transição (de % para %).', old.status, new.status
      using errcode = 'insufficient_privilege';
  end if;

  v_conteudo_mudou := (
    new.manchete, new.subtitulo, new.mov_realidade, new.mov_contradicao, new.mov_extrapolacao,
    new.mov_escalada, new.mov_arremate, new.corpo, new.formato, new.tecnica, new.tecnica_complementar,
    new.territorio, new.categoria, new.alvo_descricao, new.alvo_identificavel, new.pessoa_identificavel,
    new.imagem_ia, new.slug, new.ponto_de_partida, new.especial, new.corpo_html
  ) is distinct from (
    old.manchete, old.subtitulo, old.mov_realidade, old.mov_contradicao, old.mov_extrapolacao,
    old.mov_escalada, old.mov_arremate, old.corpo, old.formato, old.tecnica, old.tecnica_complementar,
    old.territorio, old.categoria, old.alvo_descricao, old.alvo_identificavel, old.pessoa_identificavel,
    old.imagem_ia, old.slug, old.ponto_de_partida, old.especial, old.corpo_html
  );

  if v_conteudo_mudou then
    if old.status in ('publicada', 'avaliada', 'retirada', 'descartada', 'arquivada')
       and not public.transicao_aberta() then
      raise exception 'Matéria % está encerrada (%). Mudanças passam pelo fluxo de correção.', old.id, old.status
        using errcode = 'check_violation';
    end if;
    new.versao := old.versao + 1;
    -- Verificações e aprovações valem para uma versão: editou, volta para rascunho.
    if old.status in ('em_revisao', 'aprovada') then
      new.status := 'rascunho';
    end if;
  else
    new.versao := old.versao;
  end if;

  return new;
end;
$$;

grant select (especial, corpo_html) on public.materias to anon;
grant insert (especial, corpo_html), update (especial, corpo_html) on public.materias to authenticated;
