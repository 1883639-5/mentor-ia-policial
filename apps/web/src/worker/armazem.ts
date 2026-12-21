// Onde os bancos ficam no navegador: um IndexedDB simples, de chave e bytes.
export type Armazem = {
  ler(chave: string): Promise<Uint8Array | undefined>
  /** Só resolve depois de gravado. Se rejeitar, o conteúdo anterior continua lá. */
  gravar(chave: string, dados: Uint8Array): Promise<void>
  apagar(chave: string): Promise<void>
}

const STORE = 'arquivos'

export function armazemIndexedDb(nome = 'delogocon'): Armazem {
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

  async function usar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await abrir()
    return new Promise((resolve, reject) => {
      // strict: espera chegar ao disco; o padrão do Chrome responde antes, e uma queda de energia perderia o registro
      const t = db.transaction(STORE, modo, { durability: 'strict' })
      const pedido = fn(t.objectStore(STORE))
      // o pedido pode dar certo e a transação cair depois, por falta de espaço: só o fim dela vale
      t.oncomplete = () => resolve(pedido.result)
      t.onabort = () => reject(t.error ?? new Error('A gravação no navegador foi cancelada.'))
    })
  }

  return {
    ler: (chave) => usar<Uint8Array | undefined>('readonly', (s) => s.get(chave)),
    gravar: async (chave, dados) => void (await usar('readwrite', (s) => s.put(dados, chave))),
    apagar: (chave) => usar('readwrite', (s) => s.delete(chave))
  }
}
