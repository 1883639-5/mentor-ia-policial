// Fichas e conversas no Firestore (SPEC 6.37). As regras estão em firestore.rules; aqui, a forma dos documentos.
import { parDe } from '@pf/core-engine'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type Transaction
} from 'firebase/firestore/lite'
import { RECADOS_POR_VEZ, type Conversa, type DadosDaFicha, type Ficha, type NuvemDeColegas, type Recado } from '../colegas/nuvem-de-colegas'

/** O Firestore aceita até 500 mudanças por lote. */
const POR_LOTE = 400
const TENTATIVAS = 5

type Guardada = {
  pessoas: string[]
  caderno: string
  quantos: number
  tirados: number
  /** caderno apagado e quantos recados ele teve */
  velhos: Record<string, number>
  ultimoEm: Timestamp | null
  ultimoDe: string | null
  lido: Record<string, Timestamp>
}

const iso = (t: Timestamp): string => t.toDate().toISOString()
const novoCaderno = (): string => crypto.randomUUID().replaceAll('-', '')

export function colegasDoFirestore({
  banco,
  uid,
  ler,
  gravar
}: {
  banco: Firestore
  uid: string
  ler<T>(p: Promise<T>): Promise<T>
  gravar<T>(p: Promise<T>): Promise<T>
}): NuvemDeColegas {
  const fichas = collection(banco, 'fichas')
  const minha = doc(fichas, uid)
  const meusRecusados = collection(minha, 'recusados')
  const daConversa = (outro: string) => doc(banco, 'conversas', parDe(uid, outro))
  const doCaderno = (outro: string, caderno: string) => collection(daConversa(outro), 'cadernos', caderno, 'recados')

  const lerFicha = (id: string, d: Record<string, unknown>): Ficha => {
    const { em: _em, ...dados } = d
    return { ...(dados as DadosDaFicha), uid: id }
  }
  function lerConversa(d: Guardada): Conversa {
    return {
      outro: d.pessoas.find((p) => p !== uid)!,
      caderno: d.caderno,
      quantos: d.quantos,
      tirados: d.tirados,
      porLimpar: Object.keys(d.velhos).length > 0,
      ultimoEm: d.ultimoEm && iso(d.ultimoEm),
      ultimoDe: d.ultimoDe,
      lido: Object.fromEntries(Object.entries(d.lido).map(([p, t]) => [p, iso(t)]))
    }
  }

  async function conversas(desde?: string): Promise<Conversa[]> {
    const novas = desde === undefined ? [] : [where('ultimoEm', '>=', Timestamp.fromDate(new Date(desde)))]
    const { docs } = await ler(getDocs(query(collection(banco, 'conversas'), where('pessoas', 'array-contains', uid), ...novas, orderBy('ultimoEm', 'desc'))))
    return docs.map((d) => lerConversa(d.data() as Guardada))
  }

  /**
   * Muda a conversa a partir do que está nela agora. Quando os dois gravam juntos, o segundo é recusado pelas regras, que já veem o
   * dado novo, e não pela transação: recusa com a conversa mudada desde a leitura é corrida perdida, e vale repetir.
   */
  async function naConversa(outro: string, mudar: (t: Transaction, onde: DocumentReference, g: Guardada | null) => void): Promise<void> {
    const onde = daConversa(outro)
    const aparencia = (g: Guardada | null): string => JSON.stringify(g && [g.caderno, g.quantos, g.tirados, Object.keys(g.velhos).sort()])
    for (let vez = 1; ; vez++) {
      let vista = ''
      try {
        return await runTransaction(banco, async (t) => {
          const d = await t.get(onde)
          const g = d.exists() ? (d.data() as Guardada) : null
          vista = aparencia(g)
          mudar(t, onde, g)
        })
      } catch (e) {
        if ((e as { code?: string }).code !== 'permission-denied' || vez === TENTATIVAS) throw e
        const d = await getDoc(onde)
        if (aparencia(d.exists() ? (d.data() as Guardada) : null) === vista) throw e
      }
    }
  }

  async function apagarConversa(outro: string): Promise<void> {
    await gravar(
      naConversa(outro, (t, onde, g) => {
        if (!g || g.quantos === 0) return
        const { pessoas, caderno, quantos, velhos } = g
        t.set(onde, { pessoas, caderno: novoCaderno(), quantos: 0, tirados: 0, velhos: { ...velhos, [caderno]: quantos }, ultimoEm: null, ultimoDe: null, lido: {} } satisfies Guardada)
      })
    )
  }

  async function apagarEmLotes(quais: DocumentReference[]): Promise<void> {
    for (let i = 0; i < quais.length; i += POR_LOTE) {
      const lote = writeBatch(banco)
      for (const onde of quais.slice(i, i + POR_LOTE)) lote.delete(onde)
      await gravar(lote.commit())
    }
  }

  async function limpar(outro: string): Promise<void> {
    const onde = daConversa(outro)
    const d = await ler(getDoc(onde))
    if (!d.exists()) return
    const { velhos } = d.data() as Guardada
    for (const [caderno, quantos] of Object.entries(velhos)) {
      await apagarEmLotes(Array.from({ length: quantos }, (_, n) => doc(doCaderno(outro, caderno), String(n))))
    }
    await gravar(
      naConversa(outro, (t, _onde, g) => {
        if (!g) return
        // o que foi apagado enquanto isto limpava fica para a próxima vez
        const sobram = Object.fromEntries(Object.entries(g.velhos).filter(([c]) => !(c in velhos)))
        if (Object.keys(g.velhos).length !== Object.keys(sobram).length) t.update(onde, { velhos: sobram })
      })
    )
    await gravar(
      naConversa(outro, (t, _onde, g) => {
        if (g && g.quantos === 0 && Object.keys(g.velhos).length === 0) t.delete(onde)
      })
    )
  }

  async function apagarConversas(): Promise<void> {
    for (const { outro } of await conversas()) {
      await apagarConversa(outro)
      await limpar(outro)
    }
  }
  const saida = doc(banco, 'saidas', uid)
  async function sumir(): Promise<void> {
    await apagarConversas()
    await gravar(deleteDoc(minha))
    // um colega pode ter escrito no meio; sem a ficha, ninguém mais escreve
    await apagarConversas()
  }

  return {
    async minhaFicha() {
      const d = await ler(getDoc(minha))
      return d.exists() ? lerFicha(uid, d.data()) : null
    },
    async aparecer(d) {
      // na mesma gravação: quem voltou não fica marcado como quem saiu
      const lote = writeBatch(banco)
      lote.set(minha, { ...d, em: serverTimestamp() })
      lote.delete(saida)
      await gravar(lote.commit())
    },
    async saiu() {
      return (await ler(getDoc(saida))).exists()
    },
    async atualizar(d) {
      await gravar(updateDoc(minha, { ...d, em: serverTimestamp() }))
    },
    async fichas() {
      const { docs } = await ler(getDocs(fichas))
      return docs.filter((d) => d.id !== uid).map((d) => lerFicha(d.id, d.data()))
    },
    async ficha(outro) {
      const d = await ler(getDoc(doc(fichas, outro)))
      return d.exists() ? lerFicha(outro, d.data()) : null
    },
    conversas,
    async conversa(outro) {
      const d = await ler(getDoc(daConversa(outro)))
      return d.exists() ? lerConversa(d.data() as Guardada) : null
    },
    async recados(outro, caderno, { antesDe, quantos = RECADOS_POR_VEZ } = {}) {
      const antes = antesDe === undefined ? [] : [where('n', '<', antesDe)]
      const { docs } = await ler(getDocs(query(doCaderno(outro, caderno), ...antes, orderBy('n', 'desc'), limit(quantos))))
      return docs
        .map((d): Recado => {
          const { n, de, texto, em } = d.data()
          return { n, de, texto, em: iso(em as Timestamp) }
        })
        .reverse()
    },
    async escrever(outro, texto) {
      await gravar(
        naConversa(outro, (t, onde, g) => {
          const caderno = g?.caderno ?? novoCaderno()
          const n = g?.quantos ?? 0
          const muda = { quantos: n + 1, ultimoEm: serverTimestamp(), ultimoDe: uid }
          if (g) t.update(onde, muda)
          else t.set(onde, { pessoas: [uid, outro].sort(), caderno, tirados: 0, velhos: {}, lido: {}, ...muda })
          t.set(doc(doCaderno(outro, caderno), String(n)), { n, de: uid, texto, em: serverTimestamp() })
        })
      )
    },
    async ler(outro, ate) {
      await gravar(updateDoc(daConversa(outro), { [`lido.${uid}`]: Timestamp.fromDate(new Date(ate)) }))
    },
    async tirar(outro, caderno, n) {
      await gravar(
        naConversa(outro, (t, onde, g) => {
          // a conversa inteira já foi apagada
          if (g?.caderno !== caderno) return
          t.delete(doc(doCaderno(outro, caderno), String(n)))
          t.update(onde, { tirados: g.tirados + 1 })
        })
      )
    },
    apagarConversa,
    limpar,
    async recusados() {
      return (await ler(getDocs(meusRecusados))).docs.map((d) => d.id)
    },
    async recusar(outro, sim) {
      const onde = doc(meusRecusados, outro)
      await gravar(sim ? setDoc(onde, { em: serverTimestamp() }) : deleteDoc(onde))
    },
    async meRecusou(outro) {
      return (await ler(getDoc(doc(fichas, outro, 'recusados', uid)))).exists()
    },
    async deixarDeAparecer() {
      // primeiro a marca: outro aparelho aberto não traz a ficha de volta
      await gravar(setDoc(saida, { em: serverTimestamp() }))
      await sumir()
    },
    async apagarTudo() {
      await sumir()
      await gravar(deleteDoc(saida))
      const { docs } = await ler(getDocs(meusRecusados))
      await apagarEmLotes(docs.map((d) => d.ref))
    }
  }
}
