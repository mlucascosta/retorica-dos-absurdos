-- Linha do tempo de cada matéria: marcos datados, cada um com fonte.
-- Fica fechada enquanto a matéria não vai ao ar (a pauta não vaza antes da publicação)
-- e congela depois da publicação, como o resto do conteúdo (mudança passa por correção).

create type public.precisao_data as enum ('dia', 'mes', 'ano');

create table public.linha_do_tempo (
  id bigint generated always as identity primary key,
  materia_id bigint not null references public.materias (id) on delete cascade,
  data date not null,
  precisao public.precisao_data not null default 'dia',
  fato text not null check (length(btrim(fato)) between 3 and 280),
  fonte_nome text check (fonte_nome is null or length(fonte_nome) <= 120),
  fonte_url text check (fonte_url is null or (fonte_url ~ '^https://' and length(fonte_url) <= 600)),
  criado_por uuid default auth.uid(),
  criado_em timestamptz not null default now()
);

create index linha_do_tempo_materia_data on public.linha_do_tempo (materia_id, data);

comment on table public.linha_do_tempo is 'Marcos datados de uma matéria. Público só com a matéria no ar.';

-- Só se mexe na linha do tempo de matéria em produção (etapas 3 a 5).
create function public.linha_do_tempo_guarda()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.status_materia;
  v_materia bigint := coalesce(new.materia_id, old.materia_id);
begin
  if tg_op = 'UPDATE' and new.materia_id is distinct from old.materia_id then
    raise exception 'Um marco não muda de matéria.' using errcode = 'check_violation';
  end if;
  select status into v_status from public.materias where id = v_materia;
  if v_status not in ('com_angulo', 'formatada', 'rascunho') and not public.transicao_aberta() then
    raise exception 'A linha do tempo da matéria % está congelada (%). Mudanças passam pelo fluxo de correção.', v_materia, v_status
      using errcode = 'check_violation';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'INSERT' then
    new.criado_por := auth.uid();
    new.criado_em := now();
    if (select count(*) from public.linha_do_tempo where materia_id = new.materia_id) >= 60 then
      raise exception 'Uma matéria tem no máximo 60 marcos.' using errcode = 'check_violation';
    end if;
  else
    new.criado_por := old.criado_por;
    new.criado_em := old.criado_em;
  end if;
  return new;
end;
$$;

revoke execute on function public.linha_do_tempo_guarda() from public, anon, authenticated;

create trigger linha_do_tempo_guarda
  before insert or update or delete on public.linha_do_tempo
  for each row execute function public.linha_do_tempo_guarda();

alter table public.linha_do_tempo enable row level security;

-- O leitor anônimo não executa as funções de papel: política própria, só pelo status da matéria.
create policy "linha do tempo: público lê matérias no ar" on public.linha_do_tempo for select to anon
  using (exists (select 1 from public.materias m where m.id = materia_id and m.status in ('publicada', 'avaliada')));

create policy "linha do tempo: redação e revisão leem" on public.linha_do_tempo for select to authenticated
  using (
    (select public.eh_redacao()) or (select public.eh_revisor())
    or exists (select 1 from public.materias m where m.id = materia_id and m.status in ('publicada', 'avaliada'))
  );

create policy "linha do tempo: redação inclui" on public.linha_do_tempo for insert to authenticated
  with check ((select public.eh_redacao()));

create policy "linha do tempo: redação altera" on public.linha_do_tempo for update to authenticated
  using ((select public.eh_redacao())) with check ((select public.eh_redacao()));

create policy "linha do tempo: redação remove" on public.linha_do_tempo for delete to authenticated
  using ((select public.eh_redacao()));

revoke all on public.linha_do_tempo from anon, authenticated;
grant select (id, materia_id, data, precisao, fato, fonte_nome, fonte_url) on public.linha_do_tempo to anon;
grant select, delete on public.linha_do_tempo to authenticated;
grant insert (materia_id, data, precisao, fato, fonte_nome, fonte_url),
  update (data, precisao, fato, fonte_nome, fonte_url) on public.linha_do_tempo to authenticated;
