declare module '#app' {
  interface PageMeta {
    /** Tela só para o admin (direção editorial). O banco recusa de qualquer forma. */
    soAdmin?: boolean
  }
}

export {}
