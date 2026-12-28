// Onde os bancos ficam no navegador: um IndexedDB simples, de chave e bytes.
export type Gravacao = { chave: string; dados: Uint8Array }

export type Armazem = {
  ler(chave: string): Promise<Uint8Array | undefined>
  /** Só resolve depois de gravado. Se rejeitar, o conteúdo anterior continua lá. Os de `junto` entram na mesma transação: ou todos, ou nenhum. */
  gravar(chave: string, dados: Uint8Array, ...junto: Gravacao[]): Promise<void>
  apagar(...chaves: string[]): Promise<void>
  /** Tudo o que começa com `<conta>/`, menos o dono da aba e a data da marca de dados apagados. */
  apagarConta(conta: string): Promise<void>
}

export type ArmazemDaAba = Armazem & {
  /**
   * Daqui em diante, nesta conta (o começo da chave, antes da barra), só grava quem assumiu por último.
   * A conferência é na mesma transação da gravação: uma aba congelada pode voltar a rodar antes de saber que perdeu a vez.
   */
  assumir(conta: string): Promise<void>
  /** De todas as contas. */
  chaves(): Promise<string[]>
}

const STORE = 'arquivos'
/** Um número sorteado: a aba que assumiu por último. */
export const chaveDoDono = (conta: string): string => `${conta}/dono`
/** Quando a pessoa apagou os dados, até onde este navegador sabe (SPEC 6.29). Sem ela, os registros feitos depois pareceriam antigos. */
export const chaveDaMarca = (conta: string): string => `${conta}/marca`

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

  const contaDe = (chave: string): string => chave.slice(0, chave.indexOf('/'))

  /** Só mexe se a vez ainda for desta aba (ou se ninguém assumiu). */
  async function mexer(conta: string, fn: (s: IDBObjectStore) => void): Promise<void> {
    await usar<string | undefined>('readwrite', (s, cancelar) => {
      const dono = s.get(chaveDoDono(conta))
      dono.onsuccess = () => {
        if (dono.result === undefined || dono.result === eu) fn(s)
        else cancelar(new Error('O DelogoCon foi aberto em outra aba ou janela.'))
      }
      return dono
    })
  }

  return {
    ler: (chave) => usar<Uint8Array | undefined>('readonly', (s) => s.get(chave)),
    gravar: (chave, dados, ...junto) =>
      mexer(contaDe(chave), (s) => {
        s.put(dados, chave)
        for (const j of junto) s.put(j.dados, j.chave)
      }),
    apagar: (...chaves) =>
      mexer(contaDe(chaves[0] ?? ''), (s) => {
        for (const c of chaves) s.delete(c)
      }),
    apagarConta: (conta) =>
      mexer(conta, (s) => {
        // '0' vem logo depois de '/': o intervalo é tudo o que começa com `<conta>/`
        const todas = s.getAllKeys(IDBKeyRange.bound(`${conta}/`, `${conta}0`, false, true))
        todas.onsuccess = () => {
          for (const c of todas.result) if (c !== chaveDoDono(conta) && c !== chaveDaMarca(conta)) s.delete(c)
        }
      }),
    chaves: async () => (await usar('readonly', (s) => s.getAllKeys())) as string[],
    assumir: async (conta) => void (await usar('readwrite', (s) => s.put(eu, chaveDoDono(conta))))
  }
}
