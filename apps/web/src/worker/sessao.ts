// O que o main faz no Windows, dentro do Worker: concurso aberto, motor, canais e gravação (desenho da versão web, 4.1 e 4.2).
// Tudo passa por uma fila só. Cada chamada ocupa a fila inteira: tratador, gravação, resposta.
import { abrirDossieGuardado, FORMATO_DOSSIE } from '@pf/core-engine'
import { guardarDossie, lerDossieGuardado, retirarDossie, type Banco, type MotorSqlite, type Perfil } from '@pf/database/web'
import {
  CANAIS,
  CANAIS_DO_WINDOWS,
  complementoEmbutido,
  criarTratadores,
  documentoDoBizu,
  documentoDoCaderno,
  EDITAIS,
  importarTextos,
  iniciarMotor,
  INTERNOS,
  PERFIS,
  responder,
  resumoDoConcurso,
  salvarFoto,
  type ArquivoDeCards,
  type Canal,
  type Motor,
  type PerfisVisao,
  type Resposta,
  type Tratadores
} from '@pf/servicos'
import type { Publicado } from '../acesso/nuvem'
import { carregarParte } from '../carregar'
import type { Armazem } from './armazem'
import { criarNuvemLocal, type NuvemLocal } from './nuvem-local'
import { abrirGerenciadorWeb, ConcursoEstragado, escolherConcurso, recomecarConcurso, type GerenciadorWeb } from './perfis-web'

export type EstadoInicial = { fase: 'pronto' } | { fase: 'estragado'; perfil: string }

/** O que é da nuvem vale com o banco aberto ou fechado, salvo quando NuvemLocal diz o contrário. */
export type Sessao = NuvemLocal & {
  /** Abre o último concurso usado. Rejeita com a mensagem para a pessoa se não der (sem espaço, por exemplo); dá para tentar de novo. */
  iniciar(): Promise<EstadoInicial>
  chamar(canal: string, args: unknown[]): Promise<Resposta<unknown>>
  /** A aba voltou à frente: o relógio pode ter ficado parado, então o motor roda agora. */
  acordar(): Promise<void>
  /** Põe um concurso vazio no lugar; o que está na nuvem vira a cópia guardada no próximo envio. */
  recomecar(perfil: string): Promise<void>
  abrirOutro(perfil: string): Promise<void>
  /** Grava e fecha; `iniciar` abre de novo. */
  encerrar(): Promise<void>
  /** Outra aba tomou a vez: fecha sem gravar, para não passar por cima dela. O que está na fila também não grava. */
  perder(): void
}

export type OpcoesDaSessao = {
  conta: string
  armazem: Armazem
  motor: MotorSqlite
  /** `mudou`: a pessoa mudou algo, e já está gravado neste navegador */
  avisar(e: 'motor' | 'mudou'): void
  agora?(): string
}

const SO_NO_WINDOWS: ReadonlySet<string> = new Set([...CANAIS_DO_WINDOWS, CANAIS.atualizacaoProcurar, CANAIS.atualizacaoInstalar])
const FORMATOS = Object.fromEntries(PERFIS.map((p) => [p.id, p.formato]))

/** Gravam sozinhos, sem a pessoa pedir: não contam como mudança dela (SPEC 6.28). */
const AUTOMATICOS: ReadonlySet<string> = new Set([CANAIS.desafiosLer, CANAIS.conquistasConferir, INTERNOS.dossie])

type Internos = Record<string, (...args: unknown[]) => unknown>

const AVISO_SEM_MATERIA = 'Escolha a matéria dos arquivos CSV e importe de novo.'

/** O que a página manda ao importar flashcards: o nome, o texto e, nos CSVs, a matéria escolhida. */
function arquivosDeCards(v: unknown): ArquivoDeCards[] {
  if (!Array.isArray(v) || v.length > 200) throw new Error('Não consegui ler os arquivos escolhidos.')
  return v.map((a: unknown) => {
    const x = a as Partial<ArquivoDeCards> | null
    if (!x || typeof x.arquivo !== 'string' || typeof x.texto !== 'string' || !(x.disciplinaId === null || typeof x.disciplinaId === 'string')) throw new Error('Não consegui ler os arquivos escolhidos.')
    return { arquivo: x.arquivo, disciplinaId: x.disciplinaId, texto: x.texto }
  })
}

/** As fontes pesam: entram só na hora de exportar. */
const fontesDoPdf = async (): Promise<string> => (await carregarParte(() => import('@pf/servicos/pdf-fontes'))).FONTES_PDF

/** Troca ou retira o dossiê do concurso aberto. O que não serve é ignorado, e o guardado continua. */
async function receberDossie(banco: Banco, ativo: string, concurso: unknown, publicado: unknown): Promise<boolean> {
  if (concurso !== ativo) return false
  const edital = EDITAIS[ativo]!
  const guardado = lerDossieGuardado(banco)
  if (publicado === null) {
    if (guardado) await retirarDossie(banco, edital)
    return guardado !== null
  }
  const { arquivo, publicadoEm } = publicado as Partial<Publicado>
  if (typeof arquivo !== 'string' || typeof publicadoEm !== 'string' || publicadoEm === guardado?.guardadoEm) return false
  // e não lerDossie, que recusaria o arquivo inteiro se o edital deste app for mais novo que o de quem publicou
  const dossie = abrirDossieGuardado(arquivo)
  if (dossie?.formato !== FORMATO_DOSSIE || dossie.concurso !== ativo) return false
  await guardarDossie(banco, edital, dossie, publicadoEm)
  return true
}

function internosDoApp(banco: Banco, motor: Motor, ativo: string, agora: () => string): Internos {
  const perfil = (): Perfil => PERFIS.find((p) => p.id === ativo)!
  return {
    [INTERNOS.foto]: (dataUrl) => salvarFoto(banco, dataUrl),
    [INTERNOS.cards]: async (arquivos) => {
      await motor.mudou()
      const r = await importarTextos(banco, arquivosDeCards(arquivos), agora())
      await motor.mudou()
      // CSV sem matéria escolhida não entra: a tela diz o que fazer
      return r.map((x) => (x.disciplinaId || x.arquivo.toLowerCase().endsWith('.json') ? x : { ...x, erros: [AVISO_SEM_MATERIA] }))
    },
    [INTERNOS.dossie]: async (concurso, publicado) => {
      const mudou = await receberDossie(banco, ativo, concurso, publicado)
      if (mudou) await motor.mudou()
      return { mudou }
    },
    [INTERNOS.bizu]: async (id, o) => documentoDoBizu(banco, perfil(), id, o, await fontesDoPdf()),
    [INTERNOS.erros]: async (d, t) => documentoDoCaderno(banco, perfil(), d, t, await fontesDoPdf(), agora())
  }
}

export function criarSessao({ conta, armazem, motor: sqlite, avisar, agora = () => new Date().toISOString() }: OpcoesDaSessao): Sessao {
  /** O concurso aberto e quem usa o banco dele. */
  let aberto: { g: GerenciadorWeb; motor: Motor; tratadores: Tratadores; internos: Internos } | null = null
  /** Outra aba tomou a vez, e esta ainda não abriu de novo. */
  let perdida = false

  let fila: Promise<unknown> = Promise.resolve()
  function emFila<T>(fn: () => Promise<T>): Promise<T> {
    const p = fila.then(fn)
    fila = p.catch(() => undefined)
    return p
  }

  const bancos = { conta, armazem, motor: sqlite, editais: EDITAIS, formatos: FORMATOS, agora }
  const nuvem = criarNuvemLocal({ conta, armazem, motor: sqlite, concursos: Object.keys(EDITAIS), agora, emFila, aberto: () => aberto !== null })

  /** Motor e tratadores do banco ativo. Chamado de novo sempre que o banco ativo muda; o motor anterior para. */
  function ligar(g: GerenciadorWeb, cicloInicial: boolean): void {
    // não espera: quem chama está na fila, então nenhum ciclo do anterior está em andamento
    void aberto?.motor.parar()
    const { id, banco } = g.ativo()
    const motor = iniciarMotor(banco, {
      notificar: () => undefined,
      emPrimeiroPlano: () => true,
      avisarTela: () => avisar('motor'),
      registrarErro: (texto) => console.error(texto),
      emFila: (fn) =>
        emFila(async () => {
          const r = await fn()
          if (!perdida) await aberto?.g.salvar(false)
          return r
        }),
      agora,
      cicloInicial
    })
    aberto = { g, motor, tratadores: { ...criarTratadores({ b: banco, motor, medidas: g.medidas, concurso: { id, edital: EDITAIS[id]!, sigla: PERFIS.find((p) => p.id === id)!.sigla }, exigePastaDeBackup: false, agora }), ...doApp(g, id) }, internos: internosDoApp(banco, motor, id, agora) }
  }

  async function fechar(): Promise<void> {
    if (!aberto) return
    const { g, motor } = aberto
    aberto = null
    await motor.parar()
    g.fechar()
  }

  const doApp = (g: GerenciadorWeb, ativo: string): Tratadores => ({
    [CANAIS.perfisLer]: async (): Promise<PerfisVisao> => ({
      ativo,
      disponiveis: await Promise.all(PERFIS.filter((p) => EDITAIS[p.id]).map(async (p) => ({ ...p, diasDeEstudo: await g.diasDeEstudo(p.id) }))),
      instituicoes: PERFIS.map((p) => p.instituicao)
    }),
    [CANAIS.concursoLer]: () => resumoDoConcurso(ativo, EDITAIS[ativo] ?? null, complementoEmbutido(ativo), lerDossieGuardado(g.ativo().banco)?.dossie ?? null),
    [CANAIS.perfilTrocar]: async (id) => {
      try {
        // sem ciclo inicial: a página recarrega em seguida
        if (await g.trocar(String(id))) ligar(g, false)
      } catch (e) {
        // ele já ficou como o último escolhido: a página recarrega e abre na tela dele
        if (!(e instanceof ConcursoEstragado)) throw e
      }
    }
  })

  function tratar(tratadores: Tratadores, internos: Internos, canal: string, args: unknown[]): unknown {
    if (Object.hasOwn(internos, canal)) return internos[canal]!(...args)
    if (SO_NO_WINDOWS.has(canal)) throw new Error('Disponível só no programa do Windows.')
    const fn = Object.hasOwn(tratadores, canal) ? tratadores[canal as Canal] : undefined
    if (!fn) throw new Error(`Canal desconhecido: ${canal}`)
    return fn(...args)
  }

  return {
    ...nuvem,

    iniciar: () =>
      emFila(async (): Promise<EstadoInicial> => {
        if (aberto) return { fase: 'pronto' }
        perdida = false
        try {
          const g: GerenciadorWeb = await abrirGerenciadorWeb({
            ...bancos,
            // sem ciclo inicial: ele tentaria gravar logo depois de uma gravação falhar, e de novo a cada reabertura, sem parar
            aoReabrir: () => ligar(g, false)
          })
          ligar(g, true)
          return { fase: 'pronto' }
        } catch (e) {
          if (e instanceof ConcursoEstragado) return { fase: 'estragado', perfil: e.perfil }
          throw e
        }
      }),

    chamar: (canal, args) =>
      emFila(async () => {
        if (!aberto || perdida) return { ok: false, erro: 'O DelogoCon não está aberto nesta aba. Recarregue a página.' }
        const { g, tratadores, internos } = aberto
        const r = await responder(() => tratar(tratadores, internos, canal, args))
        try {
          // mesmo com erro: o que o tratador chegou a mudar antes de falhar está no banco, como no Windows
          if ((await g.salvar(!AUTOMATICOS.has(canal))) && !AUTOMATICOS.has(canal)) avisar('mudou')
        } catch (e) {
          return r.ok ? { ok: false, erro: (e as Error).message } : r
        }
        return r
      }),

    acordar: () =>
      emFila(async () => {
        if (perdida) return
        await aberto?.motor.mudou()
        await aberto?.g.salvar(false)
      }),

    recomecar: (perfil) => emFila(() => recomecarConcurso(bancos, perfil)),
    abrirOutro: (perfil) => emFila(() => escolherConcurso(armazem, conta, perfil)),

    encerrar: () =>
      emFila(async () => {
        try {
          if (!perdida) await aberto?.g.salvar(false)
        } finally {
          await fechar()
        }
      }),

    perder() {
      perdida = true
      void emFila(fechar)
    }
  }
}
