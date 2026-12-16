-- M3 · Site público: o que o leitor vê de cada matéria.

-- "Ponto de partida real" (tela P02): o que é fato e o que é sátira, escrito pela redação.
alter table public.materias add column ponto_de_partida text
  check (ponto_de_partida is null or length(ponto_de_partida) <= 1500);

-- O texto do ponto de partida faz parte do conteúdo: mudar cria versão nova,
-- e verificações e aprovação deixam de valer (mesma regra dos outros campos).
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
    new.imagem_ia, new.slug, new.ponto_de_partida
  ) is distinct from (
    old.manchete, old.subtitulo, old.mov_realidade, old.mov_contradicao, old.mov_extrapolacao,
    old.mov_escalada, old.mov_arremate, old.corpo, old.formato, old.tecnica, old.tecnica_complementar,
    old.territorio, old.categoria, old.alvo_descricao, old.alvo_identificavel, old.pessoa_identificavel,
    old.imagem_ia, old.slug, old.ponto_de_partida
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

-- Matéria avaliada (passo 8) continua no ar: a avaliação é interna.
drop policy "matéria: público lê publicadas" on public.materias;
create policy "matéria: público lê publicadas e avaliadas" on public.materias for select to anon
  using (status in ('publicada', 'avaliada'));

grant select (ponto_de_partida) on public.materias to anon;
grant insert (ponto_de_partida), update (ponto_de_partida) on public.materias to authenticated;

-- Fontes de origem das matérias Categoria A (tela P02, "fonte" e "arquivo").
-- O leitor vê só fontes confirmadas, de matérias no ar, e só nome, URL, data e Wayback.
create function public.fontes_publicas(p_materia_id bigint)
returns table (nome text, url text, coletado_em timestamptz, wayback_url text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.nome, f.url, f.coletado_em, a.wayback_url
  from public.materias m
  join public.fontes f on f.pauta_id = m.pauta_id and f.confirmada_por_independente
  left join public.arquivos_fonte a on a.fonte_id = f.id
  where m.id = p_materia_id
    and m.status in ('publicada', 'avaliada')
    and m.categoria = 'A'
  order by case f.tipo when 'primaria' then 0 when 'secundaria' then 1 else 2 end, f.id
$$;

revoke execute on function public.fontes_publicas(bigint) from public;
grant execute on function public.fontes_publicas(bigint) to anon, authenticated;

-- Correções públicas: o leitor não precisa saber quem da redação corrigiu.
revoke select on public.correcoes from anon;
grant select (id, materia_id, tipo, antes, depois, nota_publica, publica, publicada_em) on public.correcoes to anon;
