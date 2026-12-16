-- Publicação agendada e fila com cadência.
-- A decisão continua humana: só entra na agenda o que o admin aprovou (passo 6).
-- O relógio só cumpre o horário que a direção escolheu; nada é aprovado automaticamente.

alter table public.materias add column agendada_para timestamptz;
create index materias_agendadas_idx on public.materias (agendada_para) where status = 'aprovada' and agendada_para is not null;

alter table public.configuracao
  add column intervalo_publicacao_horas smallint not null default 24 check (intervalo_publicacao_horas between 1 and 336),
  add column janela_inicio smallint not null default 8 check (janela_inicio between 0 and 23),
  add column janela_fim smallint not null default 20 check (janela_fim between 1 and 24);

grant select (agendada_para) on public.materias to authenticated;
grant update (intervalo_publicacao_horas, janela_inicio, janela_fim) on public.configuracao to authenticated;

-- Agenda uma matéria aprovada para um horário exato (ou tira da agenda com null).
create function public.agendar_publicacao(p_materia_id bigint, p_quando timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.materias;
begin
  perform public.exigir(public.eh_admin(), 'Só o admin agenda publicações.');
  select * into v from public.materias where id = p_materia_id for update;
  perform public.exigir(found, 'Matéria não encontrada.');
  perform public.exigir(v.status = 'aprovada', format('Só matéria aprovada entra na agenda (está em %s).', v.status));
  perform public.exigir(p_quando is null or p_quando > now() - interval '1 minute', 'O horário precisa estar no futuro.');
  update public.materias set agendada_para = p_quando where id = p_materia_id;
  perform public.registrar_log('materia', p_materia_id::text,
    case when p_quando is null then 'agendamento_cancelado' else 'agendada' end,
    case when p_quando is null then null else to_char(p_quando at time zone 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI') end);
end;
$$;

-- Próximo horário livre da fila: depois da última publicação ou agendamento, mais o intervalo,
-- empurrado para dentro da janela do dia (horário de Brasília).
create function public.proximo_horario_da_fila()
returns timestamptz
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c public.configuracao;
  v_base timestamptz;
  v_local timestamp;
begin
  select * into c from public.configuracao where id;
  select greatest(
    now(),
    coalesce((select max(publicada_em) from public.materias where status in ('publicada', 'avaliada')), now() - interval '100 years')
      + make_interval(hours => c.intervalo_publicacao_horas),
    coalesce((select max(agendada_para) from public.materias where status = 'aprovada'), now() - interval '100 years')
      + make_interval(hours => c.intervalo_publicacao_horas)
  ) into v_base;
  v_local := v_base at time zone 'America/Sao_Paulo';
  if extract(hour from v_local) < c.janela_inicio then
    v_local := date_trunc('day', v_local) + make_interval(hours => c.janela_inicio);
  elsif extract(hour from v_local) >= c.janela_fim then
    v_local := date_trunc('day', v_local) + interval '1 day' + make_interval(hours => c.janela_inicio);
  end if;
  return v_local at time zone 'America/Sao_Paulo';
end;
$$;

-- Põe a matéria aprovada no próximo horário livre da fila e devolve o horário.
create function public.colocar_na_fila(p_materia_id bigint)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quando timestamptz;
begin
  perform public.exigir(public.eh_admin(), 'Só o admin agenda publicações.');
  v_quando := public.proximo_horario_da_fila();
  perform public.agendar_publicacao(p_materia_id, v_quando);
  return v_quando;
end;
$$;

-- Executada pelo relógio do banco (pg_cron), sem usuário logado. Publica o que venceu,
-- desde que continue aprovado na mesma versão. Devolve quantas publicou.
create function public.publicar_agendadas()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v record;
  n integer := 0;
begin
  for v in
    select m.id, m.versao from public.materias m
    where m.status = 'aprovada' and m.agendada_para is not null and m.agendada_para <= now()
      and exists (select 1 from public.aprovacoes a where a.materia_id = m.id and a.versao = m.versao)
    order by m.agendada_para
    for update skip locked
  loop
    perform public.abrir_transicao();
    update public.materias set status = 'publicada', publicada_em = coalesce(publicada_em, now()), agendada_para = null where id = v.id;
    perform public.fechar_transicao();
    perform public.registrar_log('materia', v.id::text, 'publicada', format('versão %s, publicação agendada', v.versao));
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function public.agendar_publicacao(bigint, timestamptz) from public, anon;
revoke execute on function public.proximo_horario_da_fila() from public, anon;
revoke execute on function public.colocar_na_fila(bigint) from public, anon;
revoke execute on function public.publicar_agendadas() from public, anon, authenticated;
grant execute on function public.agendar_publicacao(bigint, timestamptz) to authenticated;
grant execute on function public.proximo_horario_da_fila() to authenticated;
grant execute on function public.colocar_na_fila(bigint) to authenticated;

-- Relógio: a cada 5 minutos. Só onde o pg_cron existe (Supabase); nos testes, não.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('retorica-publicar-agendadas', '*/5 * * * *', 'select public.publicar_agendadas()');
  end if;
end;
$$;
