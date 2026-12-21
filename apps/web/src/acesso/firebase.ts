// A nuvem de verdade: Firebase Auth e Firestore Lite (desenho da etapa 2, seções 3 e 6). Fora daqui, só emulador.ts importa `firebase`.
import type { Consulta, SituacaoDaPessoa } from '@pf/core-engine'
import { initializeApp } from 'firebase/app'
import {
  browserPopupRedirectResolver,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Persistence,
  type User
} from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  type Timestamp
} from 'firebase/firestore/lite'
import type { Configuracao } from '../../configuracao'
import { ErroDeLogin, type Nuvem, type Pessoa } from './nuvem'

/** Rede que não responde: depois disto vale a regra dos 7 dias. */
const TETO_MS = 8_000
/** Parte do teto que `usuario` pode gastar ao abrir a página; o resto fica para a primeira consulta. */
const TETO_DO_LOGIN_MS = 4_000
/** O Firebase respondeu que este login não vale mais. Qualquer outro erro é falta de resposta. */
const LOGIN_RECUSADO = ['auth/user-disabled', 'auth/user-token-expired', 'auth/user-not-found', 'auth/invalid-user-token']

const codigoDe = (e: unknown): string => (e as { code?: string } | null)?.code ?? ''
const iso = (t: Timestamp): string => t.toDate().toISOString()

function pessoaDe(u: User): Pessoa {
  const email = u.email ?? ''
  // 100 é o limite das regras do Firestore
  return { uid: u.uid, nome: (u.displayName?.trim() || email).slice(0, 100), email }
}

/** O que a promessa der, ou null quando o tempo acabar antes. */
function noPrazo<T>(promessa: Promise<T>, ms: number): Promise<T | null> {
  let relogio: ReturnType<typeof setTimeout>
  return Promise.race([promessa, new Promise<null>((ok) => (relogio = setTimeout(() => ok(null), ms)))]).finally(() => clearTimeout(relogio))
}

/**
 * Cópia de quem entrou, no localStorage. Ao abrir a página, o SDK só entrega o login guardado depois de conferi-lo no servidor,
 * e espera 30 segundos por uma rede que não responde. 'saiu' é a saída que o SDK ainda não gravou pelo mesmo motivo.
 */
const CHAVE_DO_LOGIN = 'delogocon/login'
type Copia = Pessoa | 'saiu' | null
function lerCopia(): Copia {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE_DO_LOGIN) ?? 'null') as Copia
    return v === 'saiu' || (typeof v?.uid === 'string' && typeof v.nome === 'string' && typeof v.email === 'string') ? v : null
  } catch {
    return null
  }
}
function gravarCopia(v: Copia): void {
  try {
    if (v === null) localStorage.removeItem(CHAVE_DO_LOGIN)
    else localStorage.setItem(CHAVE_DO_LOGIN, JSON.stringify(v))
  } catch {
    // sem localStorage (ou cheio) o login funciona igual; só a abertura com a rede parada demora mais
  }
}

let quantas = 0

/** Cada chamada cria um app do Firebase com nome próprio, para o teste ter várias pessoas ao mesmo tempo. */
export async function nuvemDoFirebase(
  c: Configuracao,
  opcoes: { emulador?: boolean; persistencia?: Persistence; portaDoFirestore?: number } = {}
): Promise<Nuvem> {
  // antes de criar o Auth: ele precisa ser ligado ao emulador logo em seguida
  let emulador: typeof import('./emulador') | null = null
  if (import.meta.env.MODE === 'emulador') {
    if (opcoes.emulador) emulador = await import('./emulador')
  }
  if (opcoes.emulador && !emulador) throw new Error('O emulador só existe no modo emulador.')

  // o login guardado leva o nome do app: a página cria um só, sempre o primeiro
  const app = initializeApp(c, `delogocon-${++quantas}`)
  // sem popupRedirectResolver: assim apis.google.com só carrega no clique de entrar
  const auth = initializeAuth(app, { persistence: opcoes.persistencia ?? indexedDBLocalPersistence })
  // sem rede, o Firestore escreve erros no console
  setLogLevel('silent')
  const banco = getFirestore(app)
  emulador?.ligar(auth, banco, opcoes.portaDoFirestore)

  const cadastro = (uid: string) => doc(banco, 'pessoas', uid)
  const publicado = (concurso: string) => doc(banco, 'dossies', concurso)

  const ouvintes = new Set<(p: Pessoa | null) => void>()
  /** o último aviso dado; undefined enquanto o SDK não leu o login guardado */
  let avisada: Pessoa | null | undefined
  /** saiu, mas o SDK ainda pode avisar da pessoa de antes */
  let saindo = lerCopia() === 'saiu'
  /** fim do prazo de quem está abrindo a página */
  let prazoDaAbertura: number | null = null

  function avisar(p: Pessoa | null): void {
    if (avisada !== undefined && avisada?.uid === p?.uid) return
    avisada = p
    for (const fn of ouvintes) fn(p)
  }
  const pronto = new Promise<void>((ok) => {
    onAuthStateChanged(auth, (u) => {
      ok()
      if (saindo && u) return
      saindo = false
      const p = u && pessoaDe(u)
      gravarCopia(p)
      avisar(p)
    })
  })
  const atual = (): User | null => (saindo ? null : auth.currentUser)

  // a página fechou antes de a saída ser gravada; se falhar, a marca continua para a próxima vez
  if (saindo) void signOut(auth).catch(() => undefined)

  async function perguntar(p: Pessoa): Promise<Consulta> {
    await pronto
    const u = atual()
    if (!u) return { tipo: 'sem-login' }
    // outra aba trocou de conta: quandoMudar avisa, e isto não diz nada sobre `p`
    if (u.uid !== p.uid) return { tipo: 'sem-resposta' }
    await u.getIdToken()
    const [adm, pessoa] = await Promise.all([getDoc(doc(banco, 'administradores', p.uid)), getDoc(cadastro(p.uid))])
    return {
      tipo: 'resposta',
      administrador: adm.exists(),
      situacao: pessoa.exists() ? (pessoa.data().situacao as SituacaoDaPessoa) : null
    }
  }

  return {
    async usuario() {
      prazoDaAbertura = Date.now() + TETO_MS
      const copia = lerCopia()
      // sem cópia não dá para saber quem é, e dizer "sem login" seria errado: espera o SDK
      if (!saindo) await (copia ? noPrazo(pronto, TETO_DO_LOGIN_MS) : pronto)
      if (saindo) return null
      if (avisada === undefined && copia !== 'saiu') return copia
      const u = auth.currentUser
      return u && pessoaDe(u)
    },

    quandoMudar(fn) {
      ouvintes.add(fn)
      return () => void ouvintes.delete(fn)
    },

    async entrar(teste) {
      prazoDaAbertura = null
      try {
        if (teste && !emulador) throw new ErroDeLogin('auth/operation-not-allowed')
        const google = new GoogleAuthProvider()
        google.setCustomParameters({ prompt: 'select_account' })
        const { user } = await (teste && emulador ? emulador.entrarComo(auth, teste) : signInWithPopup(auth, google, browserPopupRedirectResolver))
        const p = pessoaDe(user)
        saindo = false
        gravarCopia(p)
        avisar(p)
        return p
      } catch (e) {
        throw e instanceof ErroDeLogin ? e : new ErroDeLogin(codigoDe(e))
      }
    },

    async sair() {
      saindo = true
      gravarCopia('saiu')
      const lido = avisada !== undefined
      avisar(null)
      const fim = signOut(auth)
      // com a rede parada o SDK só sai depois de desistir dela; a marca 'saiu' vale até lá
      if (lido) await fim
      else void fim.catch(() => undefined)
    },

    async consultar(p) {
      const limite = prazoDaAbertura === null ? TETO_MS : Math.max(prazoDaAbertura - Date.now(), TETO_DO_LOGIN_MS)
      prazoDaAbertura = null
      try {
        return (await noPrazo(perguntar(p), limite)) ?? { tipo: 'sem-resposta' }
      } catch (e) {
        return { tipo: LOGIN_RECUSADO.includes(codigoDe(e)) ? 'sem-login' : 'sem-resposta' }
      }
    },

    async pedirAcesso({ uid, nome, email }) {
      await setDoc(cadastro(uid), { nome, email, situacao: 'pendente', pedidoEm: serverTimestamp() })
    },

    async dossie(concurso) {
      const d = await getDoc(publicado(concurso))
      return d.exists() ? { arquivo: d.data().arquivo as string, publicadoEm: iso(d.data().publicadoEm as Timestamp) } : null
    },

    async listarPessoas() {
      const { docs } = await getDocs(collection(banco, 'pessoas'))
      return docs.map((d) => {
        const { nome, email, situacao, pedidoEm, decididoEm } = d.data()
        return { uid: d.id, nome, email, situacao, pedidoEm: iso(pedidoEm), decididoEm: decididoEm ? iso(decididoEm) : null }
      })
    },

    async decidir(uid, situacao) {
      await updateDoc(cadastro(uid), { situacao, decididoEm: serverTimestamp() })
    },
    async remover(uid) {
      await deleteDoc(cadastro(uid))
    },
    async publicarDossie(concurso, arquivo) {
      await setDoc(publicado(concurso), { arquivo, publicadoEm: serverTimestamp() })
    },
    async retirarDossie(concurso) {
      await deleteDoc(publicado(concurso))
    }
  }
}
