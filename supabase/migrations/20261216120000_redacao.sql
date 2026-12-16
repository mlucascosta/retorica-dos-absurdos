-- M2 · Redação: convites, perfis criados por convite, configuração, painel e passo 8.
-- Sem cadastro público e sem service_role (ADR 0003): o admin registra o convite,
-- e o perfil nasce quando a pessoa convidada entra pela primeira vez pelo link mágico.

-- Convites ------------------------------------------------------------------------

create table public.convites (
  email text primary key
    check (email = lower(trim(email)) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  nome text not null check (length(trim(nome)) > 0),
  papel public.papel not null,
  convidado_por uuid references public.profiles (id),
  convidado_em timestamptz not null default now(),
  aceito_em timestamptz,
  perfil_id uuid references public.profiles (id) on delete set null
);
create index convites_convidado_por_idx on public.convites (convidado_por);
create index convites_perfil_id_idx on public.convites (perfil_id);

-- Cria o perfil quando o usuário convidado nasce no Auth. Sem convite, nenhum perfil:
-- a conta existe no Auth, mas as funções de papel devolvem falso e o RLS fecha tudo.
create function public.criar_perfil_por_convite()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.convites;
begin
  select * into c from public.convites
  where email = lower(trim(new.email)) and aceito_em is null
  for update;
  if not found then
    return new;
  end if;

  insert into public.profiles (id, nome, papel) values (new.id, c.nome, c.papel)
  on conflict (id) do nothing;
  update public.convites set aceito_em = now(), perfil_id = new.id where email = c.email;
  perform public.registrar_log('perfil', new.id::text, 'convite_aceito', c.papel::text);
  return new;
end;
$$;

create trigger convites_criar_perfil
  after insert on auth.users
  for each row execute function public.criar_perfil_por_convite();

-- Hook "Before User Created" do Supabase Auth: recusa contas sem convite pendente.
-- Ligado em Authentication → Hooks. Mesmo desligado, o gatilho acima garante que
-- uma conta sem convite não tem perfil e não acessa nada.
create function public.hook_antes_de_criar_usuario(event jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.convites c
    where c.email = lower(trim(event -> 'user' ->> 'email')) and c.aceito_em is null
  ) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403,
    'message', 'Acesso só por convite da redação.'
  ));
end;
$$;

-- Convidar e cancelar convite passam por função para o log registrar quem fez.
create function public.convidar(p_email text, p_nome text, p_papel public.papel)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
begin
  perform public.exigir(public.eh_admin(), 'Só o admin convida para a redação.');
  perform public.exigir(
    not exists (
      select 1 from auth.users u join public.profiles p on p.id = u.id
      where lower(u.email) = v_email
    ),
    'Esta pessoa já tem acesso. Mude o papel em Usuários.'
  );
  insert into public.convites (email, nome, papel, convidado_por)
  values (v_email, trim(p_nome), p_papel, (select auth.uid()))
  on conflict (email) do update
    set nome = excluded.nome, papel = excluded.papel, convidado_por = excluded.convidado_por,
        convidado_em = now(), aceito_em = null, perfil_id = null;
  perform public.registrar_log('convite', v_email, 'convite_enviado', p_papel::text);
end;
$$;

create function public.cancelar_convite(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir(public.eh_admin(), 'Só o admin cancela convites.');
  delete from public.convites where email = lower(trim(p_email)) and aceito_em is null;
  perform public.exigir(found, 'Convite pendente não encontrado.');
  perform public.registrar_log('convite', lower(trim(p_email)), 'convite_cancelado', null);
end;
$$;

-- O admin não pode se rebaixar nem se desativar sozinho: evita redação sem admin.
create function public.profiles_guarda()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.id = (select auth.uid())
     and (new.papel is distinct from old.papel or new.ativo is distinct from old.ativo) then
    raise exception 'Ninguém muda o próprio papel ou se desativa. Peça a outro admin.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger profiles_a_guarda
  before update on public.profiles
  for each row execute function public.profiles_guarda();

create function public.profiles_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.papel is distinct from old.papel then
    perform public.registrar_log('perfil', new.id::text, 'papel_alterado', format('%s → %s', old.papel, new.papel));
  end if;
  if new.ativo is distinct from old.ativo then
    perform public.registrar_log('perfil', new.id::text, case when new.ativo then 'reativado' else 'desativado' end, null);
  end if;
  return null;
end;
$$;

create trigger profiles_b_log
  after update on public.profiles
  for each row execute function public.profiles_log();

-- Configuração da redação (tela A15) ---------------------------------------------

create table public.configuracao (
  id boolean primary key default true check (id),
  meta_estoque smallint not null default 10 check (meta_estoque between 1 and 100),
  meta_semana smallint not null default 3 check (meta_semana between 1 and 21),
  advogado_consultor text,
  atualizado_em timestamptz not null default now(),
  atualizado_por uuid references public.profiles (id)
);
create index configuracao_atualizado_por_idx on public.configuracao (atualizado_por);
insert into public.configuracao (id) values (true);

create trigger configuracao_atualizado_em before update on public.configuracao
  for each row execute function public.tocar_atualizado_em();

-- Passo 8: avaliação depois da publicação ------------------------------------------

create function public.avaliar_materia(p_materia_id bigint, p_nota text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.materias;
begin
  perform public.exigir(public.eh_redacao(), 'Só a redação avalia.');
  perform public.exigir(length(trim(coalesce(p_nota, ''))) > 0, 'Registre o que funcionou e o que não funcionou.');
  select * into v from public.materias where id = p_materia_id for update;
  perform public.exigir(found, 'Matéria não encontrada.');
  perform public.exigir(v.status = 'publicada', format('Matéria está em %s, não publicada.', v.status));
  perform public.abrir_transicao();
  update public.materias set status = 'avaliada' where id = p_materia_id;
  perform public.fechar_transicao();
  perform public.registrar_log('materia', p_materia_id::text, 'avaliada', p_nota);
end;
$$;

-- Resumo do painel (tela A02) -------------------------------------------------------
-- security invoker: lê só o que o RLS deixa a redação ler.

create function public.painel_resumo()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_inicio_semana timestamptz := date_trunc('week', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_cfg public.configuracao;
begin
  perform public.exigir(public.eh_redacao(), 'Só a redação vê o painel.');
  select * into v_cfg from public.configuracao where id;
  return jsonb_build_object(
    'estoque_aprovado', (select count(*) from public.materias where status = 'aprovada'),
    'meta_estoque', v_cfg.meta_estoque,
    'publicadas_semana', (select count(*) from public.materias
                          where publicada_em >= v_inicio_semana and status in ('publicada', 'avaliada')),
    'meta_semana', v_cfg.meta_semana,
    'pautas_abertas', (select count(*) from public.pautas where status in ('garimpo', 'verificada')),
    'pautas_quentes', (select count(*) from public.pautas
                       where status in ('garimpo', 'verificada') and classificacao = 'quente'),
    'quentes_expirando', (select count(*) from public.pautas
                          where status in ('garimpo', 'verificada') and classificacao = 'quente'
                            and prazo < now() + interval '24 hours'),
    'em_revisao', (select count(*) from public.materias where status = 'em_revisao'),
    'ultimas_publicadas', coalesce((
      select jsonb_agg(jsonb_build_object('territorio', x.territorio, 'manchete', x.manchete) order by x.publicada_em desc)
      from (
        select m.territorio, m.manchete, m.publicada_em from public.materias m
        where m.status in ('publicada', 'avaliada') order by m.publicada_em desc limit 3
      ) x
    ), '[]'::jsonb),
    'cadencia', coalesce((
      select jsonb_agg(jsonb_build_object('dia', d.dia, 'n', d.n) order by d.dia)
      from (
        select g.dia::date as dia,
          (select count(*) from public.materias m
           where m.status in ('publicada', 'avaliada')
             and (m.publicada_em at time zone 'America/Sao_Paulo')::date = g.dia::date) as n
        from generate_series(
          (now() at time zone 'America/Sao_Paulo')::date - 6,
          (now() at time zone 'America/Sao_Paulo')::date,
          interval '1 day'
        ) as g(dia)
      ) d
    ), '[]'::jsonb)
  );
end;
$$;

-- Arquivamento das fontes: bucket privado de capturas -------------------------------
-- Só existe no Supabase (o banco de teste não tem o schema storage).
-- Sem update e sem delete: a captura é prova e não pode ser trocada depois.

do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('capturas', 'capturas', false, 10485760,
            array['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
    on conflict (id) do nothing;

    execute $p$
      create policy "capturas: redação lê" on storage.objects for select to authenticated
      using (bucket_id = 'capturas' and (select public.eh_redacao()))
    $p$;
    execute $p$
      create policy "capturas: redação envia" on storage.objects for insert to authenticated
      with check (bucket_id = 'capturas' and (select public.eh_redacao()))
    $p$;
  end if;
end;
$$;

-- Acesso ---------------------------------------------------------------------------

alter table public.convites enable row level security;
alter table public.configuracao enable row level security;

grant select on public.convites to authenticated;
create policy "convite: admin lê" on public.convites for select to authenticated
  using ((select public.eh_admin()));

grant select on public.configuracao to authenticated;
grant update (meta_estoque, meta_semana, advogado_consultor, atualizado_por) on public.configuracao to authenticated;
create policy "configuração: redação lê" on public.configuracao for select to authenticated
  using ((select public.eh_redacao()));
create policy "configuração: admin altera" on public.configuracao for update to authenticated
  using ((select public.eh_admin()))
  with check ((select public.eh_admin()) and atualizado_por = (select auth.uid()));

revoke execute on function
  public.criar_perfil_por_convite(), public.hook_antes_de_criar_usuario(jsonb),
  public.profiles_guarda(), public.profiles_log()
from public, anon, authenticated;

-- O Supabase concede execute a anon em funções novas: revogar explicitamente.
revoke execute on function
  public.convidar(text, text, public.papel), public.cancelar_convite(text),
  public.avaliar_materia(bigint, text), public.painel_resumo()
from public, anon;

grant execute on function
  public.convidar(text, text, public.papel), public.cancelar_convite(text),
  public.avaliar_materia(bigint, text), public.painel_resumo()
to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant usage on schema public to supabase_auth_admin;
    grant execute on function public.hook_antes_de_criar_usuario(jsonb) to supabase_auth_admin;
  end if;
end;
$$;
