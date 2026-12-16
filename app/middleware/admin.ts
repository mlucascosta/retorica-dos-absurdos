/**
 * Porta do painel. A segurança de verdade está no RLS; isto só evita mostrar
 * telas que o banco vai recusar.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) return
  const { carregar } = useSessao()
  const perfil = await carregar()
  if (!perfil) return navigateTo({ path: '/admin/login', query: to.fullPath !== '/admin' ? { voltar: to.fullPath } : {} })

  // Revisor externo só vê a própria fila e a tela de revisão das matérias atribuídas.
  if (perfil.papel === 'revisor_externo') {
    const permitido = to.path === '/admin/revisao' || /^\/admin\/materias\/\d+\/revisao$/.test(to.path)
    if (!permitido) return navigateTo('/admin/revisao')
  }

  if (to.meta.soAdmin && perfil.papel !== 'admin') return navigateTo('/admin')
})
