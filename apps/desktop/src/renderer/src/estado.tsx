import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AlvoJanela } from './componentes/bizu/janela'
import { pausarEstudo, type BateriaAnotada, type EditalDaPessoa, type RelogioGuardado } from '@pf/core-engine'
import type { AtualizacaoVisao, Config, Disciplina, ResumoBriefing, TipoSessao } from '../../shared/canais'
import { pf } from './api'
import { chaveLocal } from './recursos'
import { marcaDoRelogio, novoBloco, tipoInicial } from './cronometro'
import { lerPreferencias, PREFERENCIAS_PADRAO, type PreferenciasCronometro } from './preferencias-cronometro'

export type Tela = 'briefing' | 'semana' | 'foco' | 'arena' | 'paineis' | 'materiais' | 'historico' | 'bateria' | 'caderno' | 'simulados' | 'concurso' | 'edital' | 'config' | 'avaliacao' | 'ajuda' | 'atualizacoes' | 'conquistas' | 'colegas' | 'perfil' | 'administracao' | 'mais'

export type AbaPaineis = 'benchmark' | 'desempenho' | 'erros' | 'jornada' | 'favoritas' | 'avaliacoes'

/** Dados que chegam preenchidos ao registro de bateria: do cronômetro ou de um card do calendário (metaItemId). */
export type PreBateria = { disciplinaId: string; duracaoMin: number; iniciadaEm: string; source: 'cronometro' | 'manual'; topicoId?: string | null; metaItemId?: string | null; blocoId?: string | null; /** 6.43: revisão a concluir depois de salvar o estudo misto */ revisaoId?: string; tipo?: TipoSessao; /** 6.42: teoria + questões; `duracaoMin` é o tempo total */ misto?: boolean; /** o que já foi anotado no cronômetro */ placar?: BateriaAnotada; /** 6.43: depois de salvar, volta ao Mural */ voltarAoMural?: boolean }

export type Cronometro = RelogioGuardado & {
  disciplinaId: string
  arquivo: string | null
  abrirBateria: boolean
  tipo: TipoSessao
  /** 6.42: teoria + questões, com as baterias anotadas durante o estudo */
  misto: boolean
  baterias: BateriaAnotada[]
  /** 6.45: meta de questões do estudo; null = sem meta */
  metaQuestoes: number | null
  /** card de reforço que recebe o tempo, quando o tipo é Reforço */
  reforcoId: string | null
  /** minutos que faltavam do card que abriu o cronômetro; null = avulso */
  blocoMin: number | null
  /** 6.38: bloco do cronograma que abriu o cronômetro e recebe o tempo */
  blocoId: string | null
  /** 6.43: revisão marcada que abriu o cronômetro, concluída junto com o bloco */
  revisaoId: string | null
}

/** `sem-resposta`: foi enviado e não se sabe se valeu (versão web). */
export type AcaoDoAviso = { rotulo: string; fazer(): void }
export type Aviso = { id: number; tipo: 'ok' | 'erro' | 'sem-resposta'; texto: string; acao?: AcaoDoAviso }

type Estado = {
  config: Config | null
  disciplinas: Disciplina[]
  resumo: ResumoBriefing | null
  tela: Tela
  navegar(t: Tela): void
  salvarConfig(p: Partial<Config>): Promise<void>
  recarregar(): Promise<void>
  alternarTema(): void
  /** Pausa o cronômetro deste perfil e abre o outro; a janela recarrega. */
  trocarPerfil(id: string): Promise<void>
  /** Subir edital: cobre o app inteiro, também antes do primeiro uso. null = fechada */
  outroConcurso: 'subir' | 'corrigir' | null
  abrirOutroConcurso(modo: 'subir' | 'corrigir' | null): void
  /** Os dois abrem o app de novo quando dão certo; se não, devolvem o motivo. */
  criarConcurso(e: EditalDaPessoa): Promise<string | null>
  excluirConcurso(): Promise<string | null>
  avisos: Aviso[]
  avisar(tipo: Aviso['tipo'], texto: string, acao?: AcaoDoAviso): void
  tirarAviso(id: number): void
  preBateria: PreBateria | null
  setPreBateria(p: PreBateria | null): void
  crono: Cronometro
  setCrono(f: (c: Cronometro) => Cronometro): void
  /** modo, mostrador, tempos e som do cronômetro neste aparelho */
  prefCrono: PreferenciasCronometro
  setPrefCrono(mudanca: Partial<PreferenciasCronometro>): void
  paletaAberta: boolean
  setPaletaAberta(v: boolean): void
  /** Pedido para abrir o assistente "Novo planejamento" no Cronograma (paleta, Configurações). */
  planejamentoAberto: boolean
  setPlanejamentoAberto(v: boolean): void
  /** Sobe a cada mudança do motor (prazo, meta, alerta): telas que leem a semana recarregam. */
  versaoMotor: number
  /** avaliação aberta; null = a mais recente */
  avaliacaoId: string | null
  abrirAvaliacao(id?: string): void
  /** artigo aberto na Ajuda (null = o primeiro) */
  artigoAjuda: string | null
  abrirAjuda(id?: string): void
  abaPaineis: AbaPaineis
  setAbaPaineis(a: AbaPaineis): void
  abaConquistas: 'insignias' | 'desafios'
  setAbaConquistas(a: 'insignias' | 'desafios'): void
  atualizacao: AtualizacaoVisao | null
  /** "Depois": a versão baixada fica para quando o app fechar. */
  atualizacaoAdiada: boolean
  adiarAtualizacao(): void
  /** Janela do Bizu (4.8): fica fora das telas, para a Semana poder se atualizar sem fechá-la. */
  bizu: AlvoJanela | null
  abrirBizu(alvo: AlvoJanela): void
  fecharBizu(): void
  /** Sobe quando a janela fecha: quem mostra o Bizu lê de novo. */
  versaoBizu: number
}

const Ctx = createContext<Estado | null>(null)

/** Vale só até a janela recarregar na troca de perfil: quem acabou de escolher o concurso não o escolhe de novo. */
export const CHAVE_ESCOLHIDO = 'pf.concurso-escolhido'

const CRONO_VAZIO: Cronometro = novoBloco({ disciplinaId: '', abrirBateria: true, tipo: 'questoes', reforcoId: null, misto: false } as Cronometro, PREFERENCIAS_PADRAO)
const CHAVE_CRONO = 'pf.cronometro'

/** Um cronômetro por perfil; o do PF continua na chave de antes. */
const chaveDoCrono = (perfil: string): string => chaveLocal(perfil === 'pf-agente' ? CHAVE_CRONO : `${CHAVE_CRONO}.${perfil}`)

const chaveDasPreferencias = (): string => chaveLocal('pf.mostrador')

function lerCrono(chave: string, prefs: PreferenciasCronometro): Cronometro {
  try {
    const s = localStorage.getItem(chave)
    if (!s) return novoBloco(CRONO_VAZIO, prefs)
    const salvo = JSON.parse(s) as Partial<Cronometro>
    const tipo = tipoInicial({ ...(salvo.tipo ? { tipo: salvo.tipo } : {}), abrirBateria: salvo.abrirBateria ?? CRONO_VAZIO.abrirBateria })
    const c = { ...CRONO_VAZIO, ...salvo, tipo }
    // parado e sem card: não traz o modo nem os tempos de outro dia
    return !c.iniciadaEm && c.blocoMin === null ? { ...novoBloco(c, prefs), arquivo: c.arquivo } : c
  } catch {
    return novoBloco(CRONO_VAZIO, prefs)
  }
}

export function ProvedorEstado({ perfilId, children }: { perfilId: string; children: ReactNode }) {
  const chaveCrono = chaveDoCrono(perfilId)
  const [config, setConfig] = useState<Config | null>(null)
  const [disciplinas, setDisciplinas] = useState<Disciplina[]>([])
  const [resumo, setResumo] = useState<ResumoBriefing | null>(null)
  const [tela, setTela] = useState<Tela>('briefing')
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const [preBateria, setPreBateria] = useState<PreBateria | null>(null)
  const [prefCrono, setPrefCronoState] = useState<PreferenciasCronometro>(() => lerPreferencias(localStorage.getItem(chaveDasPreferencias())))
  const [crono, setCronoState] = useState<Cronometro>(() => lerCrono(chaveCrono, prefCrono))
  const setPrefCrono = useCallback((mudanca: Partial<PreferenciasCronometro>) => {
    setPrefCronoState((p) => {
      const n = { ...p, ...mudanca }
      localStorage.setItem(chaveDasPreferencias(), JSON.stringify(n))
      return n
    })
  }, [])
  // 6.43: o pedido de bateria do cronômetro não sobrevive a mudança no relógio de que saiu (retomar, zerar, placar, tipo, matéria, gravar)
  const relogioDoPedido = useRef<{ pre: PreBateria; marca: string } | null>(null)
  useEffect(() => {
    if (preBateria?.source !== 'cronometro') return
    const marca = marcaDoRelogio(crono)
    if (relogioDoPedido.current?.pre !== preBateria) relogioDoPedido.current = { pre: preBateria, marca }
    else if (relogioDoPedido.current.marca !== marca) setPreBateria(null)
  }, [preBateria, crono])
  const [paletaAberta, setPaletaAberta] = useState(false)
  const [planejamentoAberto, setPlanejamentoAberto] = useState(false)
  const [versaoMotor, setVersaoMotor] = useState(0)
  const [avaliacaoId, setAvaliacaoId] = useState<string | null>(null)
  const [abaPaineis, setAbaPaineis] = useState<AbaPaineis>('benchmark')
  const [abaConquistas, setAbaConquistas] = useState<'insignias' | 'desafios'>('insignias')
  const abrirAvaliacao = useCallback((id?: string) => {
    setAvaliacaoId(id ?? null)
    setTela('avaliacao')
  }, [])
  const [artigoAjuda, setArtigoAjuda] = useState<string | null>(null)
  const abrirAjuda = useCallback((id?: string) => {
    if (id) setArtigoAjuda(id)
    setTela('ajuda')
  }, [])
  const [outroConcurso, abrirOutroConcurso] = useState<Estado['outroConcurso']>(null)
  const [bizu, setBizu] = useState<AlvoJanela | null>(null)
  const [versaoBizu, setVersaoBizu] = useState(0)
  const fecharBizu = useCallback(() => {
    setBizu(null)
    setVersaoBizu((v) => v + 1)
  }, [])
  const idAviso = useRef(0)

  const tirarAviso = useCallback((id: number) => setAvisos((a) => a.filter((x) => x.id !== id)), [])
  const avisar = useCallback((tipo: Aviso['tipo'], texto: string, acao?: AcaoDoAviso) => {
    const id = ++idAviso.current
    setAvisos((a) => [...a, { id, tipo, texto, ...(acao ? { acao } : {}) }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), acao ? 10_000 : tipo === 'ok' ? 4000 : 7000)
  }, [])

  const recarregar = useCallback(async () => {
    try {
      const [c, e, r] = await Promise.all([pf('configLer'), pf('editalLer'), pf('briefing')])
      setConfig(c)
      setDisciplinas(e.disciplinas)
      setResumo(r)
    } catch (err) {
      avisar('erro', (err as Error).message)
    }
  }, [avisar])

  useEffect(() => {
    void recarregar()
  }, [recarregar])

  useEffect(
    () =>
      window.pf.aoMudarMotor(() => {
        setVersaoMotor((v) => v + 1)
        void pf('briefing').then(setResumo).catch(() => undefined)
        // nunca troca de perfil por baixo da tela: quem recarrega para o perfil novo é o main
        void pf('configLer')
          .then((novo) => setConfig((atual) => (atual && atual.onboardingConcluido === novo.onboardingConcluido ? novo : atual)))
          .catch(() => undefined)
      }),
    []
  )

  const [atualizacao, setAtualizacao] = useState<AtualizacaoVisao | null>(null)
  const [atualizacaoAdiada, setAtualizacaoAdiada] = useState(false)
  const adiarAtualizacao = useCallback(() => setAtualizacaoAdiada(true), [])
  useEffect(() => {
    const ler = (): void => void pf('atualizacaoLer').then(setAtualizacao).catch(() => undefined)
    ler()
    return window.pf.aoMudarAtualizacao(ler)
  }, [])
  const versaoPronta = atualizacao?.estado.fase === 'pronta' ? atualizacao.estado.versao : null
  useEffect(() => {
    if (versaoPronta) avisar('ok', `Versão ${versaoPronta} pronta para instalar: veja em Atualizações.`)
  }, [versaoPronta, avisar])

  // O resumo muda com a hora (dia de estudo, sequência): atualiza a cada minuto.
  useEffect(() => {
    const t = setInterval(() => void pf('briefing').then(setResumo).catch(() => undefined), 60_000)
    return () => clearInterval(t)
  }, [])

  const tema = config?.tema ?? 'escuro'
  const cor = config?.cor ?? 'amarelo'
  useEffect(() => {
    document.documentElement.dataset.cor = cor
  }, [cor])
  useEffect(() => {
    document.documentElement.dataset.tema = tema
    window.pf.temaMudou(tema)
  }, [tema])

  const salvarConfig = useCallback(
    async (p: Partial<Config>) => {
      try {
        setConfig(await pf('configSalvar', p))
      } catch (err) {
        avisar('erro', (err as Error).message)
      }
    },
    [avisar]
  )

  const alternarTema = useCallback(() => {
    void salvarConfig({ tema: tema === 'escuro' ? 'claro' : 'escuro' })
  }, [salvarConfig, tema])

  const setCrono = useCallback(
    (f: (c: Cronometro) => Cronometro) => {
      setCronoState((c) => {
        const n = f(c)
        localStorage.setItem(chaveCrono, JSON.stringify(n))
        return n
      })
    },
    [chaveCrono]
  )

  const trocarPerfil = useCallback(
    async (id: string) => {
      // o tempo não continua correndo num perfil enquanto se estuda no outro
      const pausado = pausarEstudo(crono, Date.now())
      if (pausado !== crono) setCrono(() => pausado)
      sessionStorage.setItem(CHAVE_ESCOLHIDO, id)
      try {
        await pf('perfilTrocar', id)
      } catch (err) {
        sessionStorage.removeItem(CHAVE_ESCOLHIDO)
        // a troca não aconteceu: o cronômetro volta a correr como estava
        if (pausado !== crono) setCrono(() => crono)
        avisar('erro', (err as Error).message)
      }
    },
    [crono, setCrono, avisar]
  )

  const criarConcurso = useCallback(
    async (e: EditalDaPessoa) => {
      const pausado = pausarEstudo(crono, Date.now())
      if (pausado !== crono) setCrono(() => pausado)
      const r = await window.pf.concursoDaPessoa!.criar(e, (id) => {
        // a vaga pode ter sido de um concurso excluído em outro aparelho: o cronômetro dele não vale aqui
        localStorage.removeItem(chaveDoCrono(id))
        sessionStorage.setItem(CHAVE_ESCOLHIDO, id)
      })
      if (!r.ok) {
        if (pausado !== crono) setCrono(() => crono)
        return r.erro
      }
      return null
    },
    [crono, setCrono]
  )
  const excluirConcurso = useCallback(async () => {
    const r = await window.pf.concursoDaPessoa!.excluir(() => localStorage.removeItem(chaveCrono))
    return r.ok ? null : r.erro
  }, [chaveCrono])

  const valor = useMemo<Estado>(
    () => ({
      config,
      disciplinas,
      resumo,
      tela,
      navegar: setTela,
      salvarConfig,
      recarregar,
      alternarTema,
      trocarPerfil,
      outroConcurso,
      abrirOutroConcurso,
      criarConcurso,
      excluirConcurso,
      avisos,
      avisar,
      tirarAviso,
      preBateria,
      setPreBateria,
      crono,
      setCrono,
      prefCrono,
      setPrefCrono,
      paletaAberta,
      setPaletaAberta,
      planejamentoAberto,
      setPlanejamentoAberto,
      versaoMotor,
      avaliacaoId,
      abrirAvaliacao,
      artigoAjuda,
      abrirAjuda,
      abaPaineis,
      setAbaPaineis,
      abaConquistas,
      setAbaConquistas,
      atualizacao,
      atualizacaoAdiada,
      adiarAtualizacao,
      bizu,
      abrirBizu: setBizu,
      fecharBizu,
      versaoBizu
    }),
    [config, disciplinas, resumo, tela, salvarConfig, recarregar, alternarTema, trocarPerfil, outroConcurso, criarConcurso, excluirConcurso, avisos, avisar, tirarAviso, preBateria, crono, setCrono, prefCrono, setPrefCrono, paletaAberta, planejamentoAberto, versaoMotor, avaliacaoId, abrirAvaliacao, artigoAjuda, abrirAjuda, abaPaineis, abaConquistas, atualizacao, atualizacaoAdiada, adiarAtualizacao, bizu, fecharBizu, versaoBizu]
  )
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useEstado(): Estado {
  const v = useContext(Ctx)
  if (!v) throw new Error('useEstado fora do ProvedorEstado')
  return v
}

export const CRONOMETRO_VAZIO = CRONO_VAZIO

