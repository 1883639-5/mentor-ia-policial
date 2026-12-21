// Onde os bancos ficam no navegador: um IndexedDB simples, de chave e bytes.
export type Armazem = {
  ler(chave: string): Promise<Uint8Array | undefined>
  /** Só resolve depois de gravado. Se rejeitar, o conteúdo anterior continua lá. */
  gravar(chave: string, dados: Uint8Array): Promise<void>
  apagar(chave: string): Promise<void>
}

export type ArmazemDaAba = Armazem & {
  /**
   * Daqui em diante, nesta conta (o começo da chave, antes da barra), só grava quem assumiu por último.
   * A conferência é na mesma transação da gravação: uma aba congelada pode voltar a rodar antes de saber que perdeu a vez.
   */
  assumir(conta: string): Promise<void>
}

const STORE = 'arquivos'
const chaveDoDono = (conta: string): string => `${conta}/dono`

export function armazemIndexedDb(nome = 'delogocon'): ArmazemDaAba {
  const eu = crypto.randomUUID()
  let aberto: Promise<IDBDatabase> | null = null

  const abrir = (): Promise<IDBDatabase> => {
    const esquecer = () => void (aberto = null)
    aberto ??= new Promise<IDBDatabase>((resolve, reject) => {
      const pedido = indexedDB.open(nome, 1)
      pedido.onupgradeneeded = () => void pedido.result.createObjectStore(STORE)
      pedido.onerror = () => reject(pedido.error)
      pedido.onsuccess = () => {
        // o navegador pode fechar a conexão sozinho (dados do site apagados, por exemplo): a próxima chamada abre outra
        pedido.result.onclose = esquecer
        resolve(pedido.result)
      }
    }).catch((e: unknown) => {
      esquecer()
      throw e
    })
    return aberto
  }

  async function usar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore, cancelar: (motivo: Error) => void) => IDBRequest<T>): Promise<T> {
    const db = await abrir()
    return new Promise((resolve, reject) => {
      // strict: espera chegar ao disco; o padrão do Chrome responde antes, e uma queda de energia perderia o registro
      const t = db.transaction(STORE, modo, { durability: 'strict' })
      let motivo: Error | null = null
      const pedido = fn(t.objectStore(STORE), (m) => {
        motivo = m
        t.abort()
      })
      // o pedido pode dar certo e a transação cair depois, por falta de espaço: só o fim dela vale
      t.oncomplete = () => resolve(pedido.result)
      t.onabort = () => reject(motivo ?? t.error ?? new Error('A gravação no navegador foi cancelada.'))
    })
  }

  /** Só mexe se a vez ainda for desta aba (ou se ninguém assumiu). */
  async function mexer(chave: string, fn: (s: IDBObjectStore) => void): Promise<void> {
    await usar<string | undefined>('readwrite', (s, cancelar) => {
      const dono = s.get(chaveDoDono(chave.slice(0, chave.indexOf('/'))))
      dono.onsuccess = () => {
        if (dono.result === undefined || dono.result === eu) fn(s)
        else cancelar(new Error('O DelogoCon foi aberto em outra aba.'))
      }
      return dono
    })
  }

  return {
    ler: (chave) => usar<Uint8Array | undefined>('readonly', (s) => s.get(chave)),
    gravar: (chave, dados) => mexer(chave, (s) => void s.put(dados, chave)),
    apagar: (chave) => mexer(chave, (s) => void s.delete(chave)),
    assumir: async (conta) => void (await usar('readwrite', (s) => s.put(eu, chaveDoDono(conta))))
  }
}
