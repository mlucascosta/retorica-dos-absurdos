-- M3 · Política de correções: "Uma matéria retirada continua com endereço próprio,
-- informando a data e o motivo." Mostra só a data e um motivo genérico: o motivo do
-- log é interno (pode citar notificação jurídica) e a manchete não volta ao ar.
create function public.retirada_publica(p_slug text)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(l.em)
  from public.materias m
  join public.log_editorial l on l.entidade = 'materia' and l.ref = m.id::text and l.acao = 'retirada'
  where m.slug = p_slug and m.status = 'retirada'
$$;

revoke execute on function public.retirada_publica(text) from public;
grant execute on function public.retirada_publica(text) to anon, authenticated;
