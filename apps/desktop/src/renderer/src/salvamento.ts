// SPEC 4.8 — salvar sozinho: espera a pausa na digitação, não atropela gravações e não perde texto se uma falhar.
export type EstadoSalvamento = 'salvo' | 'pendente' | 'salvando' | 'erro'

export type Salvador<T> = {
  /** `ler` só é chamado na hora de gravar. */
  mudou(chave: string, ler: () => T): void
  /** Grava o que falta agora. O conteúdo é lido antes de a função voltar. `false` = falhou. */
  gravarJa(): Promise<boolean>
  temPendencia(): boolean
  descartar(): void
}

export function criarSalvador<T>(op: { gravar(chave: string, dados: T): Promise<void>; atraso?: number; aoMudar?(e: EstadoSalvamento, erro: string | null): void }): Salvador<T> {
  const aLer = new Map<string, () => T>()
  const aGravar = new Map<string, T>()
  let fila: Promise<boolean> = Promise.resolve(true)
  let relogio: ReturnType<typeof setTimeout> | undefined
  let gravando = false
  let erro: string | null = null

  const temPendencia = () => gravando || aLer.size > 0 || aGravar.size > 0
  const avisar = () => op.aoMudar?.(gravando ? 'salvando' : erro ? 'erro' : temPendencia() ? 'pendente' : 'salvo', erro)

  async function escrever(): Promise<boolean> {
    for (const [chave, dados] of [...aGravar]) {
      aGravar.delete(chave)
      gravando = true
      avisar()
      try {
        await op.gravar(chave, dados)
        erro = null
      } catch (e) {
        erro = (e as Error).message
        if (!aGravar.has(chave)) aGravar.set(chave, dados)
        return false
      } finally {
        gravando = false
        avisar()
      }
    }
    return true
  }

  function gravarJa(): Promise<boolean> {
    clearTimeout(relogio)
    for (const [chave, ler] of aLer) aGravar.set(chave, ler())
    aLer.clear()
    fila = fila.then(escrever)
    return fila
  }

  return {
    mudou(chave, ler) {
      aLer.set(chave, ler)
      aGravar.delete(chave)
      clearTimeout(relogio)
      relogio = setTimeout(() => void gravarJa(), op.atraso ?? 1000)
      avisar()
    },
    gravarJa,
    temPendencia,
    descartar() {
      clearTimeout(relogio)
      aLer.clear()
      aGravar.clear()
      erro = null
      avisar()
    }
  }
}
