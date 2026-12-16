-- Bot publicador (Benjamin A. Rolla): a IA publica sozinha, por decisão da direção (mudança da Regra 8),
-- com travas no banco. O bot não usa sessão de ninguém: tem um token que só serve para bot_publicar.
-- O token é guardado só como hash, numa tabela sem acesso de leitura para anon/authenticated.

-- Configuração -----------------------------------------------------------------------
alter table public.configuracao
  add column bot_publica boolean not null default false,
  add column bot_limite_diario smallint not null default 5 check (bot_limite_diario between 0 and 10),
  add column bot_assinatura text not null default 'Benjamin A. Rolla'
    check (length(trim(bot_assinatura)) between 3 and 60);

grant update (bot_publica, bot_limite_diario, bot_assinatura) on public.configuracao to authenticated;

create table public.bot_credenciais (
  id boolean primary key default true check (id),
  token_hash text not null check (token_hash ~ '^[0-9a-f]{64}$'),
  responsavel uuid not null references public.profiles (id),
  criado_em timestamptz not null default now()
);
create index bot_credenciais_responsavel_idx on public.bot_credenciais (responsavel);
alter table public.bot_credenciais enable row level security;
revoke all on public.bot_credenciais from anon, authenticated;

-- Matérias: assinatura e marca de IA -------------------------------------------------
alter table public.materias
  add column assinatura text check (assinatura is null or length(trim(assinatura)) between 3 and 60),
  add column por_ia boolean not null default false;
grant select (assinatura, por_ia) on public.materias to anon;

-- Token ------------------------------------------------------------------------------

create function public.bot_token_ativo()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.eh_admin()
    then (select jsonb_build_object('criado_em', c.criado_em) from public.bot_credenciais c)
    else null end;
$$;

create function public.gerar_token_bot()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
begin
  perform public.exigir(public.eh_admin(), 'Só o admin gera o token do bot.');
  v_token := 'rda_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.bot_credenciais (id, token_hash, responsavel, criado_em)
  values (true, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), (select auth.uid()), now())
  on conflict (id) do update set token_hash = excluded.token_hash, responsavel = excluded.responsavel, criado_em = excluded.criado_em;
  perform public.registrar_log('bot', 'publicador', 'token_gerado', 'Token anterior, se havia, deixou de valer.');
  return v_token;
end;
$$;

create function public.revogar_token_bot()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.exigir(public.eh_admin(), 'Só o admin revoga o token do bot.');
  delete from public.bot_credenciais where id;
  perform public.registrar_log('bot', 'publicador', 'token_revogado', null);
end;
$$;

-- Publicação pelo bot ----------------------------------------------------------------

create function public.bot_publicar(p_token text, p_dados jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.configuracao;
  cred public.bot_credenciais;
  v_hoje timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_publicadas integer;
  v_matriz jsonb := coalesce(p_dados -> 'matriz', '{}'::jsonb);
  v_fontes jsonb := coalesce(p_dados -> 'fontes', '[]'::jsonb);
  v_fonte jsonb;
  v_slug text := p_dados ->> 'slug';
  v_manchete text := trim(p_dados ->> 'manchete');
  v_html text := p_dados ->> 'corpo_html';
  v_categoria public.categoria;
  v_pauta bigint;
  v_id bigint;
begin
  select * into cred from public.bot_credenciais where id;
  perform public.exigir(found and p_token is not null
    and cred.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex'), 'Token do bot inválido ou revogado.');

  select * into c from public.configuracao where id;
  perform public.exigir(c.bot_publica, 'A publicação automática está desligada em /admin/config.');

  select count(*) into v_publicadas from public.materias m where m.por_ia and m.publicada_em >= v_hoje;
  perform public.exigir(v_publicadas < c.bot_limite_diario,
    format('Limite diário do bot atingido (%s de %s).', v_publicadas, c.bot_limite_diario));

  -- Conteúdo mínimo.
  perform public.exigir(v_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(v_slug) <= 120, 'Slug inválido.');
  perform public.exigir(not exists (select 1 from public.materias m where m.slug = v_slug), 'Já existe matéria com esse slug.');
  perform public.exigir(length(coalesce(v_manchete, '')) between 10 and 160, 'Manchete precisa ter entre 10 e 160 caracteres.');
  perform public.exigir(length(coalesce(v_html, '')) between 200 and 400000, 'corpo_html precisa ter entre 200 e 400 mil caracteres.');
  perform public.exigir(coalesce(p_dados ->> 'categoria', '') in ('A', 'B', 'C'), 'Categoria precisa ser A, B ou C.');
  v_categoria := (p_dados ->> 'categoria')::public.categoria;

  -- Matriz de risco: o bot nunca publica sozinho o que envolve pessoa privada, vítimas, menores ou aparência.
  perform public.exigir(
    jsonb_typeof(v_matriz -> 'pessoa_privada') = 'boolean' and jsonb_typeof(v_matriz -> 'vitimas_identificaveis') = 'boolean'
    and jsonb_typeof(v_matriz -> 'menores_ou_familiares') = 'boolean' and jsonb_typeof(v_matriz -> 'aparencia_fisica') = 'boolean'
    and coalesce(v_matriz ->> 'instituicao_real', '') in ('nomeada', 'ficcionalizada', 'ficticia', 'nenhuma'),
    'Matriz de risco incompleta.');
  perform public.exigir(not (v_matriz ->> 'pessoa_privada')::boolean, 'Pessoa privada: o bot não publica; vai para revisão humana.');
  perform public.exigir(not (v_matriz ->> 'vitimas_identificaveis')::boolean, 'Vítimas identificáveis: o bot não publica.');
  perform public.exigir(not (v_matriz ->> 'menores_ou_familiares')::boolean, 'Menores ou familiares: o bot não publica.');
  perform public.exigir(not (v_matriz ->> 'aparencia_fisica')::boolean, 'Piada com aparência física: o bot não publica.');

  -- Fontes: pelo menos duas, https, nenhuma rede social como única prova.
  perform public.exigir(jsonb_typeof(v_fontes) = 'array' and jsonb_array_length(v_fontes) between 2 and 40, 'São necessárias de 2 a 40 fontes.');
  for v_fonte in select * from jsonb_array_elements(v_fontes) loop
    perform public.exigir((v_fonte ->> 'url') ~* '^https://' and length(coalesce(v_fonte ->> 'nome', '')) between 2 and 200
      and coalesce(v_fonte ->> 'tipo', '') in ('primaria', 'secundaria', 'rede_social'), 'Toda fonte precisa de url https, nome e tipo.');
  end loop;
  perform public.exigir(exists (select 1 from jsonb_array_elements(v_fontes) f where f ->> 'tipo' <> 'rede_social'),
    'Rede social não pode ser a única prova.');

  perform public.abrir_transicao();

  insert into public.pautas (titulo, territorio, classificacao, status, responsavel)
  values (v_manchete, p_dados ->> 'territorio', coalesce((p_dados ->> 'classificacao')::public.classificacao_temporal, 'quente'),
    'em_producao', cred.responsavel)
  returning id into v_pauta;

  insert into public.fontes (pauta_id, url, nome, tipo, trecho)
  select v_pauta, f ->> 'url', f ->> 'nome', (f ->> 'tipo')::public.tipo_fonte, left(f ->> 'trecho', 1000)
  from jsonb_array_elements(v_fontes) f;

  insert into public.materias (pauta_id, slug, manchete, subtitulo, corpo, corpo_html, especial, formato, territorio, categoria,
    tecnica, alvo_descricao, alvo_identificavel, pessoa_identificavel, imagem_ia, ponto_de_partida,
    status, publicada_em, autor_id, assinatura, por_ia)
  values (v_pauta, v_slug, v_manchete, nullif(trim(p_dados ->> 'subtitulo'), ''), p_dados ->> 'corpo', v_html,
    coalesce((p_dados ->> 'especial')::boolean, false), (p_dados ->> 'formato')::smallint, p_dados ->> 'territorio', v_categoria,
    nullif(p_dados ->> 'tecnica', ''), nullif(p_dados ->> 'alvo_descricao', ''),
    coalesce((p_dados ->> 'alvo_identificavel')::boolean, false), coalesce((p_dados ->> 'pessoa_identificavel')::boolean, false),
    false, nullif(p_dados ->> 'ponto_de_partida', ''),
    'publicada', now(), cred.responsavel, c.bot_assinatura, true)
  returning id into v_id;

  insert into public.matriz_risco (materia_id, versao, aparencia_fisica, menores_ou_familiares, vitimas_identificaveis, pessoa_privada, instituicao_real, por)
  values (v_id, 1, false, false, false, false, v_matriz ->> 'instituicao_real', cred.responsavel);

  perform public.fechar_transicao();
  perform public.registrar_log('materia', v_id::text, 'publicada_pelo_bot',
    format('%s · %s fontes · sem revisão humana prévia', c.bot_assinatura, jsonb_array_length(v_fontes)));

  return jsonb_build_object('id', v_id, 'slug', v_slug, 'publicadas_hoje', v_publicadas + 1, 'limite', c.bot_limite_diario);
end;
$$;

revoke all on function public.bot_publicar(text, jsonb) from public, anon, authenticated;
grant execute on function public.bot_publicar(text, jsonb) to anon;
revoke all on function public.gerar_token_bot(), public.revogar_token_bot(), public.bot_token_ativo() from public, anon;
grant execute on function public.gerar_token_bot(), public.revogar_token_bot(), public.bot_token_ativo() to authenticated;
