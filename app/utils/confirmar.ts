import type { SweetAlertOptions, SweetAlertResult } from 'sweetalert2'

/** SweetAlert2 com as cores do tema (carregado sob demanda, só no painel). */
async function swal() {
  const { default: Swal } = await import('sweetalert2')
  return Swal.mixin({
    confirmButtonColor: '#e31c5f',
    cancelButtonColor: '#222222',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  })
}

export async function dialogo(opcoes: SweetAlertOptions): Promise<SweetAlertResult> {
  return (await swal()).fire(opcoes)
}

export async function confirmar(titulo: string, texto: string, botao = 'Confirmar', perigo = false): Promise<boolean> {
  const r = await dialogo({
    icon: perigo ? 'warning' : 'question',
    title: titulo,
    text: texto,
    showCancelButton: true,
    confirmButtonText: botao,
    ...(perigo ? { confirmButtonColor: '#c13515' } : {}),
  })
  return r.isConfirmed
}

/** Pede um motivo obrigatório (vai para o log editorial). */
export async function pedirMotivo(titulo: string, placeholder = 'Motivo (vai para o log editorial)', botao = 'Confirmar'): Promise<string | null> {
  const r = await dialogo({
    title: titulo,
    input: 'textarea',
    inputPlaceholder: placeholder,
    showCancelButton: true,
    confirmButtonText: botao,
    inputValidator: v => (v && v.trim() ? undefined : 'Escreva o motivo.'),
  })
  return r.isConfirmed ? String(r.value).trim() : null
}

export async function avisar(titulo: string, icone: 'success' | 'error' | 'info' | 'warning' = 'success') {
  await (await swal()).fire({ toast: true, position: 'top-end', icon: icone, title: titulo, showConfirmButton: false, timer: 2400 })
}

export async function erro(e: unknown) {
  await dialogo({ icon: 'error', title: 'Não foi possível', text: mensagemDeErro(e) })
}
