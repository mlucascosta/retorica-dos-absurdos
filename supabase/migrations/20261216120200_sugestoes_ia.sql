-- M2 · Sugestões da IA (regra 8: "A IA auxilia; o humano responde").
-- A IA assistente (Grok Bot, com conta própria e papel assistente_ia) lê o que está
-- em produção e grava só aqui. Nada do que ela escreve entra direto numa pauta ou
-- matéria: alguém da redação aceita ou recusa, e o log registra.

create type public.tipo_sugestao as enum (
  'pauta', 'angulo', 'manchete', 'rascunho', 'coerencia', 'resposta_leitor'
);

create table public.sugestoes_ia (
  id bigint generated always as identity primary key,
  tipo public.tipo_sugestao not null,
  pauta_id bigint references public.pautas (id) on delete cascade,
  materia_id bigint references public.materias (id) on delete cascade,
  titulo text not null check (length(trim(titulo)) between 1 and 300),
  texto text not null check (length(trim(texto)) between 1 and 20000),
  fonte_url text check (fonte_url ~* '^https?://'),
  modelo text check (length(modelo) <= 80),
  status text not null default 'pendente' check (status in ('pendente', 'aceita', 'recusada')),
  criada_por uuid not null default auth.uid() references public.profiles (id),
  criada_em timestamptz not null default now(),
  decidida_por uuid references public.profiles (id),
  decidida_em timestamptz,
  motivo text,
  constraint sugestao_decidida_tem_quem check ((status = 'pendente') = (decidida_por is null)),
  constraint sugestao_de_materia_tem_materia check (
    tipo not in ('manchete', 'coerencia') or materia_id is not null
  )
);
create index sugestoes_ia_pauta_idx on public.sugestoes_ia (pauta_id);
create index sugestoes_ia_materia_idx on public.sugestoes_ia (materia_id);
create index sugestoes_ia_criada_por_idx on public.sugestoes_ia (criada_por);
create index sugestoes_ia_decidida_por_idx on public.sugestoes_ia (decidida_por);
create index sugestoes_ia_pendentes_idx on public.sugestoes_ia (criada_em) where status = 'pendente';

create function public.eh_assistente()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select public.papel_atual()) = 'assistente_ia', false)
$$;

-- Guarda: a IA só cria pendentes, assinadas por ela, e tem um teto de fila.
create function public.sugestoes_antes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.status := 'pendente';
    new.criada_por := (select auth.uid());
    new.criada_em := now();
    new.decidida_por := null;
    new.decidida_em := null;
    new.motivo := null;
    if (select count(*) from public.sugestoes_ia s where s.status = 'pendente' and s.criada_por = new.criada_por) >= 200 then
      raise exception 'Fila cheia: 200 sugestões pendentes. A redação precisa decidir as anteriores.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger sugestoes_a_antes
  before insert on public.sugestoes_ia
  for each row execute function public.sugestoes_antes();

-- Decisão humana, com log.
create function public.decidir_sugestao(p_id bigint, p_aceitar boolean, p_motivo text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.sugestoes_ia;
begin
  perform public.exigir(public.eh_redacao(), 'Só a redação decide sugestões da IA.');
  perform public.exigir(p_aceitar or length(trim(coalesce(p_motivo, ''))) > 0, 'Ao recusar, diga por quê: a IA aprende com o motivo.');
  select * into s from public.sugestoes_ia where id = p_id for update;
  perform public.exigir(found, 'Sugestão não encontrada.');
  perform public.exigir(s.status = 'pendente', 'Sugestão já decidida.');
  update public.sugestoes_ia
  set status = case when p_aceitar then 'aceita' else 'recusada' end,
      decidida_por = (select auth.uid()), decidida_em = now(), motivo = nullif(trim(coalesce(p_motivo, '')), '')
  where id = p_id;
  perform public.registrar_log('sugestao_ia', p_id::text,
    case when p_aceitar then 'sugestao_aceita' else 'sugestao_recusada' end,
    format('%s · %s', s.tipo, coalesce(nullif(trim(coalesce(p_motivo, '')), ''), s.titulo)));
end;
$$;

-- Acesso -------------------------------------------------------------------------

alter table public.sugestoes_ia enable row level security;

grant select on public.sugestoes_ia to authenticated;
grant insert (tipo, pauta_id, materia_id, titulo, texto, fonte_url, modelo) on public.sugestoes_ia to authenticated;

create policy "sugestão: redação lê" on public.sugestoes_ia for select to authenticated
  using ((select public.eh_redacao()));
create policy "sugestão: assistente lê as suas" on public.sugestoes_ia for select to authenticated
  using ((select public.eh_assistente()) and criada_por = (select auth.uid()));
create policy "sugestão: assistente cria" on public.sugestoes_ia for insert to authenticated
  with check ((select public.eh_assistente()));

-- O que a assistente pode ler para trabalhar: pautas, fontes e matérias em andamento,
-- e o que já foi publicado. Nada de log, jurídico, ocorrências, convites ou leitores.
create policy "pauta: assistente lê" on public.pautas for select to authenticated
  using ((select public.eh_assistente()));
create policy "fonte: assistente lê" on public.fontes for select to authenticated
  using ((select public.eh_assistente()));
create policy "matéria: assistente lê" on public.materias for select to authenticated
  using ((select public.eh_assistente()) and status not in ('descartada', 'retirada'));

revoke execute on function public.eh_assistente(), public.sugestoes_antes(), public.decidir_sugestao(bigint, boolean, text)
from public, anon;
revoke execute on function public.sugestoes_antes() from authenticated;
grant execute on function public.eh_assistente(), public.decidir_sugestao(bigint, boolean, text) to authenticated;
