-- Pareamento do bot sem copiar segredo: o bot gera o próprio token no ambiente dele, envia só o hash,
-- e o admin aprova comparando a impressão digital (8 primeiros caracteres do hash) com a que o bot mostra.
-- Depois de aprovado, o hash vira a credencial ativa (bot_credenciais) e o pedido some.

create table public.bot_pedidos (
  id bigint generated always as identity primary key,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  impressao text not null generated always as (upper(substr(token_hash, 1, 4) || '-' || substr(token_hash, 5, 4))) stored,
  criado_em timestamptz not null default now()
);
alter table public.bot_pedidos enable row level security;
revoke all on public.bot_pedidos from anon, authenticated;

create function public.bot_solicitar_pareamento(p_hash text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_impressao text;
begin
  perform public.exigir(p_hash ~ '^[0-9a-f]{64}$', 'Envie o SHA-256 do token em hexadecimal minúsculo (64 caracteres).');
  -- Só um pedido vivo por vez e no máximo 10 por dia: evita enxurrada no painel.
  perform public.exigir((select count(*) from public.bot_pedidos where criado_em > now() - interval '1 day') < 10,
    'Muitos pedidos de pareamento hoje. Tente amanhã.');
  delete from public.bot_pedidos;
  insert into public.bot_pedidos (token_hash) values (p_hash) returning impressao into v_impressao;
  perform public.registrar_log('bot', 'publicador', 'pareamento_pedido', v_impressao);
  return v_impressao;
end;
$$;

create function public.bot_pedido_pendente()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.eh_admin()
    then (select jsonb_build_object('id', p.id, 'impressao', p.impressao, 'criado_em', p.criado_em)
          from public.bot_pedidos p where p.criado_em > now() - interval '1 day' order by p.id desc limit 1)
    else null end;
$$;

create function public.aprovar_pareamento_bot(p_id bigint, p_impressao text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  ped public.bot_pedidos;
begin
  perform public.exigir(public.eh_admin(), 'Só o admin aprova o pareamento do bot.');
  select * into ped from public.bot_pedidos where id = p_id and criado_em > now() - interval '1 day';
  perform public.exigir(found, 'Pedido de pareamento não encontrado ou vencido.');
  perform public.exigir(upper(trim(p_impressao)) = ped.impressao, 'A impressão digital não confere com a do pedido.');
  insert into public.bot_credenciais (id, token_hash, responsavel, criado_em)
  values (true, ped.token_hash, (select auth.uid()), now())
  on conflict (id) do update set token_hash = excluded.token_hash, responsavel = excluded.responsavel, criado_em = excluded.criado_em;
  delete from public.bot_pedidos;
  perform public.registrar_log('bot', 'publicador', 'pareamento_aprovado', ped.impressao);
end;
$$;

create function public.recusar_pareamento_bot()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir(public.eh_admin(), 'Só o admin recusa o pareamento do bot.');
  delete from public.bot_pedidos;
  perform public.registrar_log('bot', 'publicador', 'pareamento_recusado', null);
end;
$$;

revoke all on function public.bot_solicitar_pareamento(text) from public, authenticated;
grant execute on function public.bot_solicitar_pareamento(text) to anon;
revoke all on function public.bot_pedido_pendente(), public.aprovar_pareamento_bot(bigint, text), public.recusar_pareamento_bot() from public, anon;
grant execute on function public.bot_pedido_pendente(), public.aprovar_pareamento_bot(bigint, text), public.recusar_pareamento_bot() to authenticated;
