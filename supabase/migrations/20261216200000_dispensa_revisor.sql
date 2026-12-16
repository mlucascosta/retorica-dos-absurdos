-- Dispensa do revisor externo para pessoas públicas com prova (decisão da direção, 16/12/2026).
-- Político e outras pessoas públicas podem ser citados sem revisor externo quando o que disseram
-- ou fizeram está provado por fonte confirmada e arquivada. A dispensa:
--   * só o admin concede, por versão, com justificativa escrita (vai para o log encadeado);
--   * não vale se a matriz de risco marcar pessoa privada, aparência física, vítimas ou menores;
--   * em Categoria A, exige fonte confirmada com arquivamento triplo;
--   * fica pública na página da matéria.

create table public.dispensas_revisor (
  materia_id bigint not null references public.materias (id) on delete cascade,
  versao integer not null,
  justificativa text not null check (length(btrim(justificativa)) between 80 and 2000),
  por uuid not null references public.profiles (id),
  em timestamptz not null default now(),
  primary key (materia_id, versao)
);
create index dispensas_revisor_por_idx on public.dispensas_revisor (por);

alter table public.dispensas_revisor enable row level security;
create policy "dispensa: redação lê" on public.dispensas_revisor for select to authenticated
  using ((select public.eh_redacao()));
revoke all on public.dispensas_revisor from anon, authenticated;
grant select on public.dispensas_revisor to authenticated;

create function public.dispensar_revisor(p_materia_id bigint, p_justificativa text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.materias;
  r public.matriz_risco;
begin
  perform public.exigir(public.eh_admin(), 'Só o admin dispensa o revisor externo.');
  select * into v from public.materias where id = p_materia_id for update;
  perform public.exigir(found, 'Matéria não encontrada.');
  perform public.exigir(v.status = 'em_revisao', format('Matéria está em %s, não em revisão.', v.status));
  perform public.exigir(public.exige_revisor(v.id), 'Esta matéria não exige revisor externo.');
  perform public.exigir(length(btrim(coalesce(p_justificativa, ''))) >= 80,
    'Justificativa com pelo menos 80 caracteres: quem é a pessoa pública e qual fonte prova o que ela disse ou fez.');
  perform public.exigir(not exists (
    select 1 from public.assinaturas_revisor s
    where s.materia_id = v.id and s.versao = v.versao and s.decisao = 'devolver'
  ), 'O revisor externo já devolveu esta versão: a dispensa não passa por cima de uma devolução.');

  select * into r from public.matriz_risco where materia_id = v.id and versao = v.versao;
  perform public.exigir(found, 'Preencha a matriz de risco desta versão antes da dispensa.');
  perform public.exigir(not (r.pessoa_privada or r.aparencia_fisica or r.vitimas_identificaveis or r.menores_ou_familiares),
    'Dispensa só vale para pessoas públicas: a matriz marca pessoa privada, aparência física, vítimas ou menores.');

  if v.categoria = 'A' then
    perform public.exigir(exists (
      select 1 from public.fontes f
      where f.pauta_id = v.pauta_id and f.confirmada_por_independente and public.fonte_arquivada(f.id)
    ), 'Categoria A: a prova precisa estar numa fonte confirmada com arquivamento triplo.');
  end if;

  insert into public.dispensas_revisor (materia_id, versao, justificativa, por)
  values (v.id, v.versao, btrim(p_justificativa), auth.uid());
  perform public.registrar_log('materia', v.id::text, 'revisor_dispensado', btrim(p_justificativa));
end;
$$;

-- O leitor vê que houve dispensa e por quê, só com a matéria no ar.
create function public.dispensa_publica(p_materia_id bigint)
returns table (justificativa text, em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select d.justificativa, d.em
  from public.dispensas_revisor d
  join public.materias m on m.id = d.materia_id and m.versao = d.versao
  where d.materia_id = p_materia_id and m.status in ('publicada', 'avaliada')
$$;

create or replace function public.pendencias_aprovacao(p_materia_id bigint)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.materias;
  r public.matriz_risco;
  p text[] := '{}';
  t public.tipo_verificacao;
begin
  if not (public.eh_redacao() or public.transicao_aberta()) then
    raise exception 'Só a redação consulta pendências.' using errcode = 'insufficient_privilege';
  end if;
  select * into v from public.materias where id = p_materia_id;
  if not found then
    return array['Matéria não encontrada.'];
  end if;

  if v.status <> 'em_revisao' then
    p := p || format('Matéria está em %s, não em revisão.', v.status);
  end if;

  foreach t in array enum_range(null::public.tipo_verificacao) loop
    if not exists (
      select 1 from public.verificacoes x
      where x.materia_id = v.id and x.versao = v.versao and x.tipo = t and x.ok
    ) then
      p := p || format('Verificação %s ausente ou reprovada na versão %s.', t, v.versao);
    end if;
  end loop;

  select * into r from public.matriz_risco where materia_id = v.id and versao = v.versao;
  if not found then
    p := p || format('Matriz de risco não preenchida na versão %s.', v.versao);
  else
    if r.menores_ou_familiares then
      p := p || 'Matriz: menores ou familiares. Retirar o trecho, sem exceção.'::text;
    end if;
    if r.vitimas_identificaveis then
      p := p || 'Matriz: vítimas identificáveis. Reapontar para o agente ou não publicar.'::text;
    end if;
  end if;

  if public.exige_revisor(v.id) then
    if exists (
      select 1 from public.assinaturas_revisor s
      where s.materia_id = v.id and s.versao = v.versao and s.decisao = 'devolver'
    ) then
      p := p || 'O revisor externo devolveu esta versão.'::text;
    elsif not exists (
      select 1 from public.assinaturas_revisor s
      join public.profiles pr on pr.id = s.revisor_id
      where s.materia_id = v.id and s.versao = v.versao and s.decisao = 'aprovar'
        and pr.papel = 'revisor_externo' and s.revisor_id <> v.autor_id
    ) and not exists (
      select 1 from public.dispensas_revisor d
      where d.materia_id = v.id and d.versao = v.versao
    ) then
      p := p || format('Revisor externo obrigatório: falta assinatura (ou dispensa da direção) na versão %s.', v.versao);
    end if;
  end if;

  if v.categoria = 'A' then
    if not exists (
      select 1 from public.pautas pa
      where pa.id = v.pauta_id and pa.status in ('verificada', 'em_producao')
    ) then
      p := p || 'Categoria A: a pauta de origem precisa estar verificada.'::text;
    end if;
    if not exists (
      select 1 from public.fontes f
      where f.pauta_id = v.pauta_id and f.confirmada_por_independente and public.fonte_arquivada(f.id)
    ) then
      p := p || 'Categoria A: falta fonte confirmada com arquivamento triplo.'::text;
    end if;
  end if;

  return p;
end;
$$;


revoke execute on function public.dispensar_revisor(bigint, text) from public, anon;
grant execute on function public.dispensar_revisor(bigint, text) to authenticated;
revoke execute on function public.dispensa_publica(bigint) from public;
grant execute on function public.dispensa_publica(bigint) to anon, authenticated;
