import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '~/types/banco'

let cliente: SupabaseClient<Database> | null = null

/**
 * Cliente do Supabase para o painel (só no navegador: /admin/** não tem SSR).
 * Usa a chave publicável e a sessão do usuário; quem decide o acesso é o RLS (ADR 0003).
 * Fluxo implícito: o link mágico funciona em qualquer aparelho, inclusive no convite.
 */
export function useSupabase(): SupabaseClient<Database> {
  if (cliente) return cliente
  const { supabaseUrl, supabaseKey } = useRuntimeConfig().public
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase não configurado: defina NUXT_PUBLIC_SUPABASE_URL e NUXT_PUBLIC_SUPABASE_KEY.')
  }
  cliente = createClient<Database>(supabaseUrl, supabaseKey, {
    auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return cliente
}
