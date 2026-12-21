// Versão web — o que está escrito na tela e ainda não foi gravado. Quem vai tirar a tela pergunta antes, para nada sumir calado.
export type Pendencia = {
  temPendencia(): boolean
  /** `false` = não deu para gravar */
  gravarJa(): Promise<boolean>
  /** o que a pessoa escreveu, para ela copiar se não der para gravar */
  texto(): string
}

const abertas = new Set<Pendencia>()

/** Devolve a função que cancela. */
export function registrarPendencia(p: Pendencia): () => void {
  abertas.add(p)
  return () => void abertas.delete(p)
}

/** Grava o que falta e devolve os textos que não deu para gravar. */
export async function gravarPendencias(): Promise<string[]> {
  const perdidos: string[] = []
  for (const p of [...abertas]) {
    // de novo enquanto houver: a pessoa pode ter digitado durante a gravação
    while (p.temPendencia()) {
      if (await p.gravarJa()) continue
      perdidos.push(p.texto())
      break
    }
  }
  return perdidos
}
