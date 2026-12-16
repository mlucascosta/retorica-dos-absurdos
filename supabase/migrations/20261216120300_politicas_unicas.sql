-- M2 · Uma política de leitura por tabela e papel (advisor multiple_permissive_policies),
-- como no ajuste do M1: junta redação, revisor e assistente numa expressão só.

drop policy "pauta: redação lê" on public.pautas;
drop policy "pauta: assistente lê" on public.pautas;
create policy "pauta: redação e assistente leem" on public.pautas for select to authenticated
  using ((select public.eh_redacao()) or (select public.eh_assistente()));

drop policy "fonte: redação lê" on public.fontes;
drop policy "fonte: assistente lê" on public.fontes;
create policy "fonte: redação e assistente leem" on public.fontes for select to authenticated
  using ((select public.eh_redacao()) or (select public.eh_assistente()));

drop policy "matéria: redação lê todas; revisor, as atribuídas" on public.materias;
drop policy "matéria: assistente lê" on public.materias;
create policy "matéria: redação lê todas; revisor, as atribuídas; assistente, as vivas" on public.materias
  for select to authenticated
  using (
    (select public.eh_redacao())
    or ((select public.eh_revisor()) and exists (
      select 1 from public.revisores_atribuidos r where r.materia_id = materias.id and r.revisor_id = (select auth.uid())
    ))
    or ((select public.eh_assistente()) and status not in ('descartada', 'retirada'))
  );

drop policy "sugestão: redação lê" on public.sugestoes_ia;
drop policy "sugestão: assistente lê as suas" on public.sugestoes_ia;
create policy "sugestão: redação lê todas; assistente, as suas" on public.sugestoes_ia for select to authenticated
  using ((select public.eh_redacao()) or ((select public.eh_assistente()) and criada_por = (select auth.uid())));
