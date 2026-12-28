// A nuvem de verdade: Firebase Auth e Firestore Lite (desenho da etapa 2, seções 3 e 6). Fora daqui, só emulador.ts e edital/gemini.ts importam `firebase`.
import { BARALHO, PARTES_MAX, type ConcursoNaNuvem, type Conjunto, type Consulta, type CopiaNaNuvem, type Marca, type RegistroNaNuvem, type SituacaoDaPessoa, type Vez } from '@pf/core-engine'
import { initializeApp } from 'firebase/app'
import {
  browserPopupRedirectResolver,
  deleteUser,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  reauthenticateWithPopup,
  signInWithPopup,
  signOut,
  type Persistence,
  type User,
  type UserCredential
} from 'firebase/auth'
import {
  Bytes,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  setLogLevel,
  Timestamp,
  writeBatch,
  type DocumentReference,
  type Transaction
} from 'firebase/firestore/lite'
import type { Configuracao } from '../../configuracao'
import { carregarParte } from '../carregar'
import type { Motor } from '../edital/leitor'
import type { Baralhos } from '../nuvem/baralhos'
import { PerdeuAVez, type Aparelho, type Parte, type Registros } from '../nuvem/registros'
import type { ItemDoBaralho } from '../worker/baralho-local'
import { colegasDoFirestore } from './colegas-firebase'
import { ErroDaNuvem, ErroDeLogin, type Nuvem, type Pessoa } from './nuvem'
import type { PessoaDeTeste } from './pessoas-de-teste'

/** Rede que não responde: ler e pedir acesso desistem em 8 segundos (vale a regra dos 7 dias); o que se grava, e as partes dos registros, em 30. */
/** `vaga`: até 1,2 MB numa ida só; a 64 kbps, são dois minutos e meio. */
export const PRAZOS = { leitura: 8_000, escrita: 30_000, vaga: 180_000 }
/** O SDK descobre em até 1 segundo o login que outra aba gravou; passado isto, não vai descobrir mais. */
const ESPERA_DA_OUTRA_ABA_MS = 3_000
/** O Firebase respondeu que este login não vale mais. Qualquer outro erro é falta de resposta. */
const LOGIN_RECUSADO = [
  'auth/user-disabled',
  'auth/user-token-expired',
  'auth/user-not-found',
  'auth/invalid-user-token',
  // fora da lista do SDK: ele monta o código com o INVALID_REFRESH_TOKEN que veio no JSON do servidor
  'auth/invalid-refresh-token'
]
/** Só alcança as agendas que o próprio app criou. Nunca trocar por uma mais larga. */
const PERMISSAO_DA_AGENDA = 'https://www.googleapis.com/auth/calendar.app.created'
const CONJUNTOS: Conjunto[] = ['a', 'b', 'c']
/** O Firestore aceita até 500 mudanças por lote. */
const POR_LOTE = 240
/** O Firestore leu o pedido e disse não. Sem rede o código é `unknown`, que fica de fora. */
const PEDIDO_RECUSADO = [
  'permission-denied',
  'unauthenticated',
  'invalid-argument',
  'not-found',
  'already-exists',
  'failed-precondition',
  'out-of-range',
  'resource-exhausted'
]

const codigoDe = (e: unknown): string => (e as { code?: string } | null)?.code ?? ''
const iso = (t: Timestamp): string => t.toDate().toISOString()

/** Como a vez e as cópias ficam no Firestore: as horas dadas pelo servidor são Timestamp; o resto é igual. */
type VezGuardada = Omit<Vez, 'desde' | 'vistoEm'> & { desde: Timestamp; vistoEm: Timestamp; /** só para a regra do servidor (SPEC 6.29) */ depois?: Timestamp }
type CopiaGuardada = Omit<CopiaNaNuvem, 'salvoEm'> & { salvoEm: Timestamp }
type ConcursoGuardado = { atual: CopiaGuardada; guardada: CopiaGuardada | null; guardadaEm: string | null }

const lerVez = (v: VezGuardada | null): Vez | null => v && { aparelho: v.aparelho, nome: v.nome, desde: iso(v.desde), vistoEm: iso(v.vistoEm) }
const lerCopiaGuardada = (c: CopiaGuardada): CopiaNaNuvem => ({ ...c, salvoEm: iso(c.salvoEm) })
const lerConcurso = (c: ConcursoGuardado): ConcursoNaNuvem => ({ ...c, atual: lerCopiaGuardada(c.atual), guardada: c.guardada && lerCopiaGuardada(c.guardada) })
/** Cópia que acabou de subir chega sem hora: quem dá é o servidor. */
const paraGuardar = (c: CopiaNaNuvem) => ({ ...c, salvoEm: c.salvoEm ? Timestamp.fromDate(new Date(c.salvoEm)) : serverTimestamp() })
const lerRegistro = (d: Record<string, unknown>): RegistroNaNuvem => ({
  vez: lerVez(d.vez as VezGuardada | null),
  ultimo: d.ultimo as string,
  concursos: Object.fromEntries(Object.entries(d.concursos as Record<string, ConcursoGuardado>).map(([id, c]) => [id, lerConcurso(c)]))
})

/** No Firestore, um mapa pelo id: dois aparelhos que importam ao mesmo tempo não disputam uma posição da lista. */
const lerItens = (d: Record<string, unknown> | undefined): ItemDoBaralho[] => Object.entries((d?.itens ?? {}) as Record<string, Omit<ItemDoBaralho, 'id'>>).map(([id, i]) => ({ id, ...i }))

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

/** O mesmo pedido, que rejeita só com ErroDaNuvem (ou PerdeuAVez, que é resposta da nuvem) e nunca passa do prazo. */
async function pedir<T>(promessa: Promise<T>, ms: number): Promise<T> {
  // embrulhado, para um resultado null não parecer prazo esgotado
  const r = await noPrazo(
    promessa.then((valor) => ({ valor })),
    ms
  ).catch((e: unknown) => {
    if (e instanceof PerdeuAVez) throw e
    const codigo = codigoDe(e)
    throw new ErroDaNuvem(PEDIDO_RECUSADO.includes(codigo) || LOGIN_RECUSADO.includes(codigo) ? 'recusado' : 'sem-resposta', codigo)
  })
  if (!r) throw new ErroDaNuvem('prazo-esgotado')
  return r.valor
}

/**
 * Cópia de quem entrou, no localStorage. Ao abrir a página, o SDK só entrega o login guardado depois de conferi-lo no servidor,
 * e espera 30 segundos por uma rede que não responde. 'saiu' é a saída que o SDK ainda não gravou pelo mesmo motivo; vale para
 * todas as abas, e qualquer uma que consiga termina a saída.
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
    // apaga antes: se a nova não couber, a da pessoa anterior não pode ficar
    localStorage.removeItem(CHAVE_DO_LOGIN)
    if (v !== null) localStorage.setItem(CHAVE_DO_LOGIN, JSON.stringify(v))
  } catch {
    // sem localStorage (ou cheio) o login funciona igual; só a abertura com a rede parada demora mais
  }
}

let quantas = 0

/** Cada chamada cria um app do Firebase com nome próprio, para o teste ter várias pessoas ao mesmo tempo. */
export async function nuvemDoFirebase(
  c: Configuracao,
  opcoes: { emulador?: boolean; persistencia?: Persistence; portaDoFirestore?: number; prazos?: Partial<typeof PRAZOS> } = {}
): Promise<Nuvem & { registros: Registros; baralhos: Baralhos }> {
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
  // lê a marca de dados apagados sem login nenhum: no outro aparelho, o login apagado já não consegue pedir nada
  const semLogin = getFirestore(initializeApp(c, `${app.name}-sem-login`))
  emulador?.ligar(auth, [banco, semLogin], opcoes.portaDoFirestore)

  /** o App Check só pode ser ligado uma vez: se a parte não chegar, a próxima tentativa pede de novo */
  let motor: Promise<Motor> | null = null
  const ligarMotor = (abrir: () => Promise<Motor>) => (): Promise<Motor> =>
    (motor ??= carregarParte(abrir).catch((e: unknown) => {
      motor = null
      throw e
    }))
  let lerEdital: (() => Promise<Motor>) | null = null
  const { recaptcha } = c
  if (recaptcha) lerEdital = ligarMotor(async () => (await import('../edital/gemini')).motorDoGemini(app, recaptcha))
  if (import.meta.env.MODE === 'emulador') lerEdital = ligarMotor(async () => (await import('../edital/gravado')).motorGravado())

  const { leitura, escrita, vaga: prazoDaVaga } = { ...PRAZOS, ...opcoes.prazos }

  const cadastro = (uid: string) => doc(banco, 'pessoas', uid)
  const publicado = (concurso: string) => doc(banco, 'dossies', concurso)
  const principal = (uid: string) => doc(banco, 'registros', uid)
  const ficha = (uid: string) => doc(banco, 'fichas', uid)
  const daParte = (uid: string, { concurso, conjunto, n }: Parte) => doc(banco, 'registros', uid, 'partes', `${concurso}-${conjunto}-${n}`)

  const indice = (uid: string) => doc(banco, 'baralhos', uid)
  const daVaga = (uid: string, vaga: number) => doc(banco, 'baralhos', uid, 'vagas', String(vaga))

  /** Confere, dentro da transação, que a vez ainda é deste computador. */
  async function comAVez(t: Transaction, onde: DocumentReference, aparelho: string): Promise<RegistroNaNuvem> {
    const d = await t.get(onde)
    const registro = d.exists() ? lerRegistro(d.data()) : null
    if (!registro || registro.vez?.aparelho !== aparelho) throw new PerdeuAVez(registro?.vez ?? null)
    return registro
  }

  /**
   * Uma fila de gravações, uma por vez. A que passou do prazo ainda pode chegar ao servidor: a seguinte só sai depois que ela
   * termina, ou uma parte antiga cairia por cima da nova e a cópia da nuvem não abriria mais. A que desiste na espera não sai.
   */
  function umaPorVez() {
    let anterior: Promise<unknown> = Promise.resolve()
    return async <T>(fazer: () => Promise<T>, prazo = escrita): Promise<T> => {
      let desistiu = false
      const esta = anterior.then(() => {
        if (desistiu) throw new Error('Passou do prazo antes de sair.')
        return fazer()
      })
      anterior = esta.catch(() => undefined)
      try {
        return await pedir(esta, prazo)
      } finally {
        desistiu = true
      }
    }
  }
  const gravar = umaPorVez()

  const registros: Registros = {
    async ler(uid) {
      const d = await pedir(getDoc(principal(uid)), leitura)
      return d.exists() ? lerRegistro(d.data()) : null
    },

    async tomarVez(uid, { id, nome }: Aparelho, depois) {
      const tomar = async (t: Transaction): Promise<RegistroNaNuvem> => {
        const d = await t.get(principal(uid))
        const antes: RegistroNaNuvem = d.exists() ? lerRegistro(d.data()) : { vez: null, ultimo: '', concursos: {} }
        const desde = d.exists() && antes.vez?.aparelho === id ? (d.data().vez as VezGuardada).desde : null
        const vez = { aparelho: id, nome, desde: desde ?? serverTimestamp(), vistoEm: serverTimestamp(), ...(depois && { depois: Timestamp.fromDate(new Date(depois)) }) }
        if (d.exists()) t.update(principal(uid), { vez })
        else t.set(principal(uid), { ...antes, vez })
        // a hora do servidor só se sabe depois de gravar; ninguém decide por ela neste computador
        const agora = new Date().toISOString()
        return { ...antes, vez: { aparelho: id, nome, desde: desde ? iso(desde) : agora, vistoEm: agora } }
      }
      return gravar(() => runTransaction(banco, tomar))
    },

    async renovarVez(uid, aparelho) {
      const renovar = async (t: Transaction): Promise<void> => {
        await comAVez(t, principal(uid), aparelho)
        t.update(principal(uid), { 'vez.vistoEm': serverTimestamp() })
      }
      await gravar(() => runTransaction(banco, renovar))
    },

    async liberarVez(uid, aparelho) {
      const liberar = async (t: Transaction): Promise<void> => {
        const d = await t.get(principal(uid))
        if (d.exists() && lerRegistro(d.data()).vez?.aparelho === aparelho) t.update(principal(uid), { vez: null })
      }
      // uma tentativa só: atrasada, ela soltaria a vez de quem entrou de novo neste computador; e, sem ninguém, a vez vence sozinha
      await gravar(() => runTransaction(banco, liberar, { maxAttempts: 1 }))
    },

    async gravarParte(uid, aparelho, onde, dados) {
      await gravar(() => setDoc(daParte(uid, onde), { dados: Bytes.fromUint8Array(dados), aparelho }))
    },

    async lerParte(uid, onde) {
      const d = await pedir(getDoc(daParte(uid, onde)), escrita)
      if (!d.exists()) throw new ErroDaNuvem('recusado', 'not-found')
      return (d.data().dados as Bytes).toUint8Array()
    },

    async trocar(uid, aparelho, concurso, mudar) {
      const aplicar = async (t: Transaction): Promise<ConcursoNaNuvem | null> => {
        const { concursos } = await comAVez(t, principal(uid), aparelho)
        const novo = mudar(concursos[concurso] ?? null)
        if (!novo) return null
        const { atual, guardada, guardadaEm } = novo
        const gravado = { atual: paraGuardar(atual), guardada: guardada && paraGuardar(guardada), guardadaEm }
        t.update(principal(uid), { [`concursos.${concurso}`]: gravado, ultimo: concurso, 'vez.vistoEm': serverTimestamp() })
        // reler só para saber a hora do servidor custaria uma leitura por envio: na tela, vale a deste computador
        const comHora = (c: CopiaNaNuvem): CopiaNaNuvem => ({ ...c, salvoEm: c.salvoEm || new Date().toISOString() })
        return { atual: comHora(atual), guardada: guardada && comHora(guardada), guardadaEm }
      }
      return gravar(() => runTransaction(banco, aplicar))
    }
  }

  // fila própria: com a internet lenta, uma parte leva minutos, e o envio do estudo não pode esperar por ela
  const gravarBaralho = umaPorVez()
  const baralhos: Baralhos = {
    ler: async (uid) => lerItens((await pedir(getDoc(indice(uid)), leitura)).data()),

    trocar(uid, depois, mudar) {
      const aplicar = async (t: Transaction): Promise<ItemDoBaralho[]> => {
        const antes = lerItens((await t.get(indice(uid))).data())
        const novos = mudar(antes)
        if (!novos) return antes
        const itens = Object.fromEntries(novos.map(({ id, ...i }) => [id, i]))
        t.set(indice(uid), { itens, ...(depois && { depois: Timestamp.fromDate(new Date(depois)) }) })
        return novos
      }
      return gravarBaralho(() => runTransaction(banco, aplicar))
    },

    gravarVaga(uid, vaga, dados, { id, em }) {
      const aplicar = async (t: Transaction): Promise<boolean> => {
        const item = lerItens((await t.get(indice(uid))).data()).find((i) => i.id === id)
        if (item?.em !== em || item.pronto || !item.partes.some((p) => p.vaga === vaga)) return false
        t.set(daVaga(uid, vaga), { dados: Bytes.fromUint8Array(dados) })
        return true
      }
      return gravarBaralho(() => runTransaction(banco, aplicar), prazoDaVaga)
    },

    async lerVaga(uid, vaga) {
      const d = await pedir(getDoc(daVaga(uid, vaga)), prazoDaVaga)
      if (!d.exists()) throw new ErroDaNuvem('recusado', 'not-found')
      return (d.data().dados as Bytes).toUint8Array()
    },

    async apagarVagas(uid, vagas) {
      if (!vagas.length) return
      const aplicar = async (t: Transaction): Promise<void> => {
        const emUso = new Set(lerItens((await t.get(indice(uid))).data()).flatMap((i) => i.partes.map((p) => p.vaga)))
        for (const v of vagas) if (!emUso.has(v)) t.delete(daVaga(uid, v))
      }
      await gravarBaralho(() => runTransaction(banco, aplicar))
    }
  }

  const ouvintes = new Set<(p: Pessoa | null) => void>()
  /** o último aviso dado; undefined enquanto o SDK não leu o login guardado */
  let avisada: Pessoa | null | undefined
  /** a cópia que esta aba encontrou ao abrir */
  const naAbertura = lerCopia()
  /** alguém saiu, nesta aba ou em outra, mas o SDK desta ainda pode falar da pessoa de antes */
  let saindo = naAbertura === 'saiu'
  let saida: Promise<void> | null = null
  /** a janela do Google está aberta: quem entrar decide tudo no fim */
  let entrando = false
  /** o SDK avisou enquanto a janela estava aberta */
  let avisoPerdido = false
  /** o SDK já leu o login guardado */
  let lido = false
  let esperaDaOutraAba: ReturnType<typeof setTimeout> | undefined
  /** fim do prazo de quem está abrindo a página */
  let prazoDaAbertura: number | null = null

  function avisar(p: Pessoa | null): void {
    if (avisada !== undefined && avisada?.uid === p?.uid) return
    avisada = p
    for (const fn of ouvintes) fn(p)
  }

  /** Apaga o login guardado. Com a rede parada, o SDK só faz isso depois de desistir dela. */
  function terminarSaida(): Promise<void> {
    saida ??= signOut(auth)
      .then(() => {
        saindo = false
        if (lerCopia() === 'saiu') gravarCopia(null)
      })
      .finally(() => (saida = null))
    return saida
  }
  function deixar(): Promise<void> {
    saindo = true
    avisar(null)
    return terminarSaida()
  }

  let ficarPronto: () => void
  const pronto = new Promise<void>((ok) => (ficarPronto = ok))

  /** Junta o que o SDK diz com a cópia, que as outras abas também escrevem. */
  function acertar(desistir = false): void {
    if (entrando) {
      avisoPerdido = true
      return
    }
    avisoPerdido = false
    const primeira = !lido
    lido = true
    clearTimeout(esperaDaOutraAba)
    esperaDaOutraAba = undefined
    const u = auth.currentUser
    const copia = lerCopia()

    if (!u) {
      const conhecida = avisada === undefined ? naAbertura : avisada
      // cópia de outra pessoa é de um login mais novo, feito em outra aba
      if (copia === 'saiu' || (copia && conhecida !== 'saiu' && copia.uid === conhecida?.uid)) gravarCopia(null)
      saindo = false
      avisar(null)
    } else if (copia === 'saiu' || (!copia && (saindo || (primeira && naAbertura)))) {
      // saíram: aqui, em outra aba, ou em outra aba enquanto esta esperava a rede. Se falhar, a marca fica para a próxima vez
      deixar().catch(() => undefined)
    } else if (copia && copia.uid !== u.uid) {
      // outra aba trocou de conta, e o SDK e a cópia não chegam juntos. Se nunca concordarem, ninguém está logado
      if (!desistir) {
        lido = !primeira
        esperaDaOutraAba = setTimeout(() => acertar(true), ESPERA_DA_OUTRA_ABA_MS)
        return
      }
      gravarCopia('saiu')
      deixar().catch(() => undefined)
    } else {
      saindo = false
      const p = pessoaDe(u)
      if (JSON.stringify(p) !== JSON.stringify(copia)) gravarCopia(p)
      avisar(p)
    }
    ficarPronto()
  }
  onAuthStateChanged(auth, () => acertar())
  // `storage` só chega às outras abas
  addEventListener('storage', (e) => {
    if ((e.key !== null && e.key !== CHAVE_DO_LOGIN) || entrando) return
    if (esperaDaOutraAba !== undefined) acertar()
    else if (lerCopia() !== 'saiu') return
    else if (lido) acertar()
    else {
      saindo = true
      avisar(null)
    }
  })

  async function perguntar(p: Pessoa): Promise<Consulta> {
    if (saindo) return { tipo: 'sem-login' }
    await pronto
    const u = saindo ? null : auth.currentUser
    if (!u) return { tipo: 'sem-login' }
    // outra aba trocou de conta: quandoMudar avisa, e isto não diz nada sobre `p`
    if (u.uid !== p.uid) return { tipo: 'sem-resposta' }
    await u.getIdToken()
    const [adm, pessoa] = await Promise.all([getDoc(doc(banco, 'administradores', p.uid)), getDoc(cadastro(p.uid))])
    return {
      tipo: 'resposta',
      administrador: adm.exists(),
      situacao: pessoa.exists() ? (pessoa.data().situacao as SituacaoDaPessoa) : null,
      decididoEm: pessoa.data()?.decididoEm ? iso(pessoa.data()!.decididoEm as Timestamp) : null
    }
  }

  /** A janela do Google para quem já está logado, sem que o aviso do SDK sobre ela pareça troca de conta. */
  async function reautenticar(teste?: PessoaDeTeste, permissao?: string): Promise<UserCredential> {
    const u = saindo ? null : auth.currentUser
    if (!u) throw new ErroDeLogin('auth/no-current-user')
    entrando = true
    try {
      const google = new GoogleAuthProvider()
      google.setCustomParameters({ login_hint: u.email ?? '' })
      if (permissao) google.addScope(permissao)
      return await (emulador ? emulador.confirmarComo(u, teste) : reauthenticateWithPopup(u, google, browserPopupRedirectResolver))
    } catch (e) {
      throw new ErroDeLogin(codigoDe(e))
    } finally {
      entrando = false
      if (avisoPerdido) acertar()
    }
  }

  async function sair(): Promise<void> {
    gravarCopia('saiu')
    const fim = deixar()
    if (lido) await fim
    else fim.catch(() => undefined)
  }

  return {
    leitura: lerEdital,
    registros,
    baralhos,
    colegas: (uid) => colegasDoFirestore({ banco, uid, ler: (p) => pedir(p, leitura), gravar: (p) => pedir(p, escrita) }),
    async usuario() {
      prazoDaAbertura = Date.now() + leitura
      // sem cópia não dá para saber quem é, e dizer "sem login" seria errado: espera o SDK
      if (!saindo) await (lerCopia() ? noPrazo(pronto, leitura / 2) : pronto)
      if (saindo) return null
      if (avisada !== undefined) return avisada
      // relida: outra aba pode ter saído ou trocado de conta durante a espera
      const copia = lerCopia()
      return copia === 'saiu' ? null : copia
    },

    quandoMudar(fn) {
      ouvintes.add(fn)
      return () => void ouvintes.delete(fn)
    },

    async entrar(teste) {
      prazoDaAbertura = null
      entrando = true
      try {
        if (teste && !emulador) throw new ErroDeLogin('auth/operation-not-allowed')
        const google = new GoogleAuthProvider()
        google.setCustomParameters({ prompt: 'select_account' })
        const { user } = await (teste && emulador ? emulador.entrarComo(auth, teste) : signInWithPopup(auth, google, browserPopupRedirectResolver))
        const p = pessoaDe(user)
        saindo = false
        lido = true
        gravarCopia(p)
        avisar(p)
        ficarPronto()
        return p
      } catch (e) {
        throw e instanceof ErroDeLogin ? e : new ErroDeLogin(codigoDe(e))
      } finally {
        entrando = false
        // o que o SDK e as outras abas fizeram com a janela aberta
        if (lido || avisoPerdido) acertar()
      }
    },

    sair,

    async consultar(p) {
      const resta = prazoDaAbertura === null ? 0 : prazoDaAbertura - Date.now()
      prazoDaAbertura = null
      try {
        return (await noPrazo(perguntar(p), resta > 0 ? Math.max(resta, leitura / 2) : leitura)) ?? { tipo: 'sem-resposta' }
      } catch (e) {
        return { tipo: LOGIN_RECUSADO.includes(codigoDe(e)) ? 'sem-login' : 'sem-resposta' }
      }
    },

    async pedirAcesso({ uid, nome, email }) {
      await pedir(setDoc(cadastro(uid), { nome, email, situacao: 'pendente', pedidoEm: serverTimestamp() }), leitura)
    },

    async dossie(concurso) {
      const d = await pedir(getDoc(publicado(concurso)), leitura)
      return d.exists() ? { arquivo: d.data().arquivo as string, publicadoEm: iso(d.data().publicadoEm as Timestamp) } : null
    },

    async listarPessoas() {
      const [{ docs }, fichas] = await Promise.all([pedir(getDocs(collection(banco, 'pessoas')), leitura), pedir(getDocs(collection(banco, 'fichas')), leitura)])
      const apelidos = new Map(fichas.docs.map((d) => [d.id, d.data().apelido as string]))
      return docs.map((d) => {
        const { nome, email, situacao, pedidoEm, decididoEm } = d.data()
        return { uid: d.id, nome, email, situacao, pedidoEm: iso(pedidoEm), decididoEm: decididoEm ? iso(decididoEm) : null, apelido: apelidos.get(d.id) ?? null }
      })
    },

    async decidir(uid, situacao) {
      const lote = writeBatch(banco)
      lote.update(cadastro(uid), { situacao, decididoEm: serverTimestamp() })
      if (situacao === 'bloqueada') lote.delete(ficha(uid))
      await pedir(lote.commit(), escrita)
    },
    async remover(uid) {
      const lote = writeBatch(banco)
      lote.delete(cadastro(uid))
      lote.delete(ficha(uid))
      await pedir(lote.commit(), escrita)
    },
    async publicarDossie(concurso, arquivo) {
      await pedir(setDoc(publicado(concurso), { arquivo, publicadoEm: serverTimestamp() }), escrita)
    },
    async retirarDossie(concurso) {
      await pedir(deleteDoc(publicado(concurso)), escrita)
    },

    async marca(uid) {
      const d = await pedir(getDoc(doc(semLogin, 'apagados', uid)), leitura)
      return d.exists() ? { em: iso(d.data().em as Timestamp), login: d.data().login as Marca['login'] } : null
    },

    confirmarConta: async (teste) => void (await reautenticar(teste)),
    async chaveDaAgenda(teste) {
      const r = await reautenticar(teste, PERMISSAO_DA_AGENDA)
      const chave = emulador ? await emulador.chaveDaAgenda() : GoogleAuthProvider.credentialFromResult(r)?.accessToken
      if (!chave) throw new ErroDeLogin('')
      return chave
    },

    async marcar(uid, login, aoAssentar) {
      let saiu = false
      await gravar(() => {
        saiu = true
        const lote = writeBatch(banco)
        lote.set(doc(banco, 'apagados', uid), { em: serverTimestamp(), login })
        lote.delete(principal(uid))
        lote.delete(indice(uid))
        lote.delete(ficha(uid))
        if (login === 'sai') lote.delete(cadastro(uid))
        return lote.commit().finally(aoAssentar)
      }).catch((e: unknown) => {
        // desistiu na espera: não sai mais
        if (!saiu) aoAssentar?.()
        throw e
      })
    },

    async limparPartes(uid, concursos) {
      // pelo nome: listar traria os dados junto, até 20 MB por concurso
      const dosRegistros = concursos.flatMap((concurso) => CONJUNTOS.flatMap((conjunto) => Array.from({ length: PARTES_MAX }, (_, n) => daParte(uid, { concurso, conjunto, n }))))
      const todas = [...dosRegistros, ...Array.from({ length: BARALHO.vagas }, (_, v) => daVaga(uid, v))]
      const apagar = (quais: typeof todas) =>
        gravar(() => {
          const lote = writeBatch(banco)
          for (const onde of quais) lote.delete(onde)
          return lote.commit()
        })
      // a primeira vai só: a regra responde igual para todas, e a recusa de um lote cheio chega grande demais para se ler
      await apagar(todas.slice(0, 1))
      for (let i = 1; i < todas.length; i += POR_LOTE) await apagar(todas.slice(i, i + POR_LOTE))
    },

    async apagarLogin(uid) {
      const apagar = async (): Promise<true> => {
        await pronto
        const u = saindo ? null : auth.currentUser
        if (u?.uid !== uid) throw new ErroDeLogin(u ? 'auth/user-mismatch' : 'auth/no-current-user')
        await deleteUser(u)
        return true
      }
      try {
        if (!(await noPrazo(apagar(), escrita))) throw new ErroDeLogin('auth/timeout')
      } catch (e) {
        if (!LOGIN_RECUSADO.includes(codigoDe(e))) throw e instanceof ErroDeLogin ? e : new ErroDeLogin(codigoDe(e))
      }
      // o login já não existe no servidor: tira o que sobrou dele aqui. Outra aba pode já ter entrado com outra conta
      const copia = lerCopia()
      if (auth.currentUser?.uid === uid || (copia && copia !== 'saiu' && copia.uid === uid)) await sair()
    }
  }
}
