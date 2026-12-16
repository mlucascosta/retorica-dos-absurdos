-- M2 · Papel da IA assistente (Grok Bot). Em migração própria porque um valor novo
-- de enum só pode ser usado depois que a transação que o criou termina.
alter type public.papel add value if not exists 'assistente_ia';
