// Uma aba por vez: o Worker segura uma Web Lock enquanto o app está aberto nele (desenho da versão web, 4.2).
export type Trava = {
  /** true se a vez é desta aba. `tomar`: pede a quem está com ela e, sem resposta, toma. */
  pegar(tomar: boolean): Promise<boolean>
  soltar(): void
}

export type OpcoesDaTrava = {
  nome: string
  locks: Pick<LockManager, 'request'>
  canal: Pick<BroadcastChannel, 'postMessage' | 'addEventListener'>
  /** Outra aba quer a vez: grava o que falta e fecha. A trava é solta quando a promessa termina, com ou sem erro. */
  aoPedirem(): Promise<void>
  /** Outra aba tomou a vez sem esperar esta. */
  aoPerder(): void
}

/** Ao recarregar, a página anterior demora um instante para soltar a trava. */
const ESPERA_AO_ABRIR_MS = 1000
/** Quem não responde ao pedido nesse tempo está congelado pelo navegador. */
const ESPERA_AO_TOMAR_MS = 3000

export function criarTrava({ nome, locks, canal, aoPedirem, aoPerder }: OpcoesDaTrava): Trava {
  /** Solta a trava que está com esta aba. Uma função nova a cada vez que ela é pega, então também serve para saber se ainda é a mesma. */
  let minha: (() => void) | null = null
  let cedendo: (() => void) | null = null

  function pedir(esperaMs: number | null): Promise<boolean> {
    return new Promise((ok, falhou) => {
      const desistir = new AbortController()
      const timer = esperaMs === null ? undefined : setTimeout(() => desistir.abort(), esperaMs)
      let esta: (() => void) | null = null
      locks
        // o navegador não aceita `steal` e `signal` juntos
        .request(nome, esperaMs === null ? { steal: true } : { signal: desistir.signal }, () => {
          clearTimeout(timer)
          ok(true)
          return new Promise<void>((soltar) => {
            esta = soltar
            minha = soltar
          })
        })
        .catch((e: unknown) => {
          clearTimeout(timer)
          if (esta === null) {
            if ((e as Error | null)?.name === 'AbortError') ok(false)
            else falhou(e)
          } else if (minha === esta) {
            minha = null
            aoPerder()
          }
        })
    })
  }

  function soltar(): void {
    minha?.()
    minha = null
  }

  canal.addEventListener('message', () => {
    const esta = minha
    if (!esta || cedendo === esta) return
    cedendo = esta
    void aoPedirem()
      .catch(() => undefined)
      .then(() => {
        // se outra aba já tomou, e esta pegou de novo, a trava de agora não é a do pedido
        if (minha === esta) soltar()
      })
  })

  return {
    async pegar(tomar) {
      if (minha) return true
      if (!tomar) return pedir(ESPERA_AO_ABRIR_MS)
      canal.postMessage('pedir')
      return (await pedir(ESPERA_AO_TOMAR_MS)) || pedir(null)
    },
    soltar
  }
}
