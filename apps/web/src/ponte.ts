// window.pf na web: cada chamada vira uma mensagem para o Worker, e a resposta volta pelo número do pedido.
import { juntarNovidades, lerNovidades } from '@pf/core-engine'
import type { Documento } from '@pf/servicos'
import { CANAIS, INTERNOS, type ApiPf, type AtualizacaoVisao, type EstadoDaInstalacao, type EstadoDaNuvem, type Recursos, type Colegas, type Resposta } from '@pf/servicos/canais'
import novidades from '../novidades.json'
import type { Pessoa, Publicado } from './acesso/nuvem'
import { criarAgenda, type OpcoesDaAgenda } from './agenda/agenda'
import { escolherArquivos, fotoQuadrada } from './arquivos'
import { criarBackup } from './backup'
import { criarBaralhoAnki } from './baralho'
import { criarConcursoDaPessoa } from './edital/api'
import type { Motor } from './edital/leitor'
import { imprimir } from './imprimir'
import type { Instalacao } from './instalacao'
import type { EnvioDoBaralho } from './nuvem/envio-do-baralho'
import type { BackupLocal } from './worker/backup-local'
import type { BaralhoLocal } from './worker/baralho-local'
import type { NuvemLocal } from './worker/nuvem-local'
import type { EstadoInicial } from './worker/sessao'

export type TipoDePedido = 'pegar' | 'iniciar' | 'chamar' | 'acordar' | 'recomecar' | 'abrirOutro' | 'encerrar' | keyof NuvemLocal | keyof BackupLocal | keyof BaralhoLocal
export type Pedido = { id: number; tipo: TipoDePedido; canal?: string; args: unknown[] }
export type Retorno = { id: number; valor?: unknown; erro?: string }
/** `pediram`: outra aba quer a vez e espera esta gravar. `perdeu`: ela já tomou, sem esperar. `mudou`: a pessoa mudou algo, e já está gravado. */
export type Aviso = { aviso: 'motor' | 'mudou' | 'pediram' | 'perdeu' }
export type VezDaAba = 'minha' | 'outra-aba'

export type ContaAberta = Pessoa & { administrador: boolean }
/** O que `window.pf` oferece da nuvem; quem faz é a página (`nuvem/app-aberto.ts`). */
export type NuvemDaPagina = {
  ler(): EstadoDaNuvem
  aoMudar(fn: (e: EstadoDaNuvem) => void): () => void
  enviar(): Promise<void>
  /** Rejeita sem trocar nada. */
  voltarCopia(): Promise<void>
  /** Confere a nuvem e devolve os concursos que estão nela e não aqui. Rejeita se ela mudou: o app abre de novo antes. */
  antesDeCriar(): Promise<string[]>
  /** Os concursos que a nuvem tem e este navegador não, pelo que se leu dela por último. */
  soNaNuvem(): Promise<string[]>
  /** Os concursos com cópia guardada, e até quando ela vai. */
  guardadas(): Record<string, string>
  /** Envia o que falta. true: a nuvem respondeu agora e tem tudo. Rejeita se ela mudou: o app abre de novo. */
  guardarTudo(): Promise<boolean>
  /** Fecha o app e abre de novo, com o que dizer quando ele aparecer. */
  reabrirCom(aviso: string): void
  /** O dos baralhos do Anki. */
  envio(): EnvioDoBaralho
  /** O que dizer de um baralho que ainda não está todo na conta. */
  avisoDaSaida(): Promise<string | null>
}
/** `sair`: false quando falta enviar e nada mudou. */
export type OpcoesDaPonte = {
  conta: ContaAberta
  sair(mesmoAssim: boolean): Promise<boolean>
  nuvem: NuvemDaPagina
  instalacao: Instalacao
  agenda: Pick<OpcoesDaAgenda, 'pedirChave' | 'google' | 'endereco'>
  /** Quem lê o edital. null: este site não tem a leitura configurada. */
  leitura: (() => Promise<Motor>) | null
  colegas: Colegas
  recarregar?(): void
}

export type Ponte = NuvemLocal & {
  api: ApiPf
  baralhoLocal: BaralhoLocal
  /** Uma aba por vez. Vem antes de tudo; com `encerrar`, a aba cede a vez a quem pediu. */
  pegar(tomar: boolean): Promise<VezDaAba>
  /** Só depois de `pegar`. Rejeita com a mensagem para a pessoa se o app não puder abrir. */
  iniciar(): Promise<EstadoInicial>
  acordar(): Promise<void>
  recomecar(perfil: string): Promise<void>
  abrirOutro(perfil: string): Promise<void>
  /** O dossiê publicado do concurso, ou null se não há. Só vale para o concurso aberto; rejeita se não der para gravar. */
  entregarDossie(concurso: string, publicado: Publicado | null): Promise<{ mudou: boolean }>
  /** Resolve quando passam 50 ms sem nenhuma chamada esperando resposta. */
  ociosa(): Promise<void>
  /** Com o banco aberto, depois de trocar os registros por outra cópia (SPEC 6.32). */
  duvidarDaAgenda(): Promise<void>
  encerrar(): Promise<void>
  /** Devolve a função que cancela. */
  quando(aviso: Aviso['aviso'], fn: () => void): () => void
}

const QUIETO_MS = 50

/** Uma ponte por conta aberta, como o Worker do outro lado. */
export function criarPonte(
  porta: Pick<Worker, 'postMessage' | 'addEventListener'>,
  { conta, sair, nuvem, instalacao, agenda: daAgenda, leitura, colegas, recarregar = () => location.reload() }: OpcoesDaPonte
): Ponte {
  const pendentes = new Map<number, { ok(valor: unknown): void; falhou(e: Error): void }>()
  const ouvintes: Record<Aviso['aviso'], Set<() => void>> = { motor: new Set(), mudou: new Set(), pediram: new Set(), perdeu: new Set() }
  /** quem espera a ponte ficar ociosa: conferem de novo a cada pedido e a cada resposta */
  const aoMexer = new Set<() => void>()
  let ultimo = 0

  porta.addEventListener('message', ({ data }: MessageEvent<Retorno | Aviso>) => {
    if ('aviso' in data) {
      for (const fn of [...ouvintes[data.aviso]]) fn()
      return
    }
    const p = pendentes.get(data.id)
    pendentes.delete(data.id)
    if (data.erro === undefined) p?.ok(data.valor)
    else p?.falhou(new Error(data.erro))
    for (const fn of aoMexer) fn()
  })

  function pedir<T>(tipo: TipoDePedido, args: unknown[], canal?: string): Promise<T> {
    return new Promise<T>((ok, falhou) => {
      const id = ++ultimo
      const pedido: Pedido = { id, tipo, args, ...(canal === undefined ? {} : { canal }) }
      porta.postMessage(pedido) // se lançar (argumento que não dá para copiar), a promessa rejeita e nada fica pendente
      pendentes.set(id, { ok: ok as (v: unknown) => void, falhou })
      for (const fn of aoMexer) fn()
    })
  }

  function quando(aviso: Aviso['aviso'], fn: () => void): () => void {
    const ouvinte = (): void => fn() // a mesma função pode ouvir duas vezes, e cada uma cancela a sua
    ouvintes[aviso].add(ouvinte)
    return () => void ouvintes[aviso].delete(ouvinte)
  }

  const chamar = (canal: string, args: unknown[]): Promise<Resposta<unknown>> =>
    pedir<Resposta<unknown>>('chamar', args, canal).catch((e: Error) => ({ ok: false, erro: e.message }))

  const agenda = criarAgenda({
    ...daAgenda,
    chamar,
    agora: () => Date.now(),
    depois(ms, fn) {
      const timer = setTimeout(fn, ms)
      return () => clearTimeout(timer)
    }
  })
  // a virada do dia chega pelo motor
  for (const aviso of ['mudou', 'motor'] as const) quando(aviso, agenda.mudou)
  for (const aviso of ['pediram', 'perdeu'] as const) quando(aviso, agenda.interromper)

  const baralhoLocal: BaralhoLocal = {
    conferirApkg: (arquivo, nome) => pedir('conferirApkg', [arquivo, nome]),
    importarApkg: (ligacoes, ocupadas, emNaConta) => pedir('importarApkg', [ligacoes, ocupadas, emNaConta]),
    descartarApkg: () => pedir('descartarApkg', []),
    itensLocais: () => pedir('itensLocais', []),
    parteLocal: (id, n, em) => pedir('parteLocal', [id, n, em]),
    anotarEnvio: (id, em, m) => pedir('anotarEnvio', [id, em, m]),
    receberItem: (item) => pedir('receberItem', [item]),
    receberParte: (id, n, dados) => pedir('receberParte', [id, n, dados]),
    imagem: (id, m) => pedir('imagem', [id, m]),
    removerLocal: (id, como) => pedir('removerLocal', [id, como])
  }

  const doApp = lerNovidades(novidades)
  const versaoAtual = doApp[0]!.versao
  const atualizacao: AtualizacaoVisao = { versaoAtual, estado: { fase: 'em-dia', procuradoEm: null }, versoes: juntarNovidades(doApp, [], versaoAtual) }

  const semAvisos = () => () => undefined
  const mensagem = (e: unknown): string => (e instanceof Error ? e.message : String(e))

  const responder = async <T>(fn: () => Promise<T>): Promise<Resposta<T>> => {
    try {
      return { ok: true, valor: await fn() }
    } catch (e) {
      return { ok: false, erro: mensagem(e) }
    }
  }

  /** O Worker monta o documento; a página abre a impressão. Não há pasta nem arquivo gravado. */
  const exportar = async (canal: string, args: unknown[]): Promise<Resposta<{ arquivo: string }>> => {
    const r = await chamar(canal, args)
    if (!r.ok) return r
    try {
      await imprimir(r.valor as Documento)
    } catch (e) {
      return { ok: false, erro: mensagem(e) }
    }
    return { ok: true, valor: { arquivo: '' } }
  }
  const api = {
    ...Object.fromEntries(Object.entries(CANAIS).map(([nome, canal]) => [nome, (...args: unknown[]) => chamar(canal, args)])),
    recursos: {
      materiais: false,
      pastas: false,
      abrirArquivo: false,
      atualizacao: false,
      fechaJanela: false,
      importarDossie: false,
      nuvem: true,
      agenda: true,
      extras: true,
      assuntos: true,
      detalhesCronograma: true,
      outroConcurso: leitura !== null,
      backupEmArquivo: true,
      baralhoAnki: true,
      colegas: true,
      bizuCheia: true,
      mural: true,
      conta: { nome: conta.nome, email: conta.email },
      administracao: conta.administrador,
      prefixoLocal: `${conta.uid}/`
    } satisfies Recursos,
    agenda: agenda.api,
    concursoDaPessoa: criarConcursoDaPessoa({
      chamar,
      agenda,
      antesDeCriar: () => nuvem.antesDeCriar(),
      recarregar,
      motor: leitura ?? (() => Promise.reject(new Error('A leitura de editais não está disponível.')))
    }),
    backupEmArquivo: criarBackup({
      montar: () => pedir('montarBackup', [versaoAtual]),
      ler: (arquivo, ocupadas) => pedir('lerBackup', [arquivo, versaoAtual, ocupadas]),
      async trocar(arquivo, ocupadas, ids) {
        // o que é do cronograma de agora não pode ir para a agenda no meio da troca
        agenda.interromper()
        return pedir('trocarPorBackup', [arquivo, versaoAtual, ocupadas, ids])
      },
      naoTrocou: agenda.mudou,
      nuvem
    }),
    colegas,
    baralhoAnki: criarBaralhoAnki({ local: baralhoLocal, envio: () => nuvem.envio() }),
    contaSair: (mesmoAssim = false) =>
      responder(async () => {
        const saiu = await sair(mesmoAssim)
        const aviso = saiu ? null : await nuvem.avisoDaSaida()
        return aviso ? { saiu, aviso } : { saiu }
      }),
    nuvemLer: () => nuvem.ler(),
    aoMudarNuvem: (fn: (e: EstadoDaNuvem) => void) => nuvem.aoMudar(fn),
    instalacaoLer: () => instalacao.ler(),
    aoMudarInstalacao: (fn: (e: EstadoDaInstalacao) => void) => instalacao.aoMudar(fn),
    instalar: () => responder(async () => (await instalacao.instalar(), null)),
    nuvemEnviar: () => responder(async () => (await nuvem.enviar(), null)),
    nuvemVoltarCopia: () => responder(async () => (await nuvem.voltarCopia(), null)),
    // o seletor de arquivo abre antes de qualquer await: o navegador só deixa dentro do clique
    fotoEscolher: async () => {
      const [arquivo] = await escolherArquivos({ aceitar: 'image/png,image/jpeg', varios: false })
      if (!arquivo) return chamar(CANAIS.configLer, [])
      try {
        return await chamar(INTERNOS.foto, [await fotoQuadrada(arquivo)])
      } catch (e) {
        return { ok: false, erro: mensagem(e) }
      }
    },
    flashcardsImportar: async (disciplinaId: string | null = null) => {
      const escolhidos = await escolherArquivos({ aceitar: '.csv,.json', varios: true })
      if (!escolhidos.length) return { ok: true, valor: { pasta: '', resultados: [] } }
      try {
        const arquivos = await Promise.all(
          escolhidos.map(async (f) => ({ arquivo: f.name, disciplinaId: f.name.toLowerCase().endsWith('.json') ? null : disciplinaId, texto: await f.text() }))
        )
        const r = await chamar(INTERNOS.cards, [arquivos])
        return r.ok ? { ok: true, valor: { pasta: '', resultados: r.valor } } : r
      } catch (e) {
        return { ok: false, erro: mensagem(e) }
      }
    },
    bizuExportarPdf: (topicoId: string, opcoes: unknown) => exportar(INTERNOS.bizu, [topicoId, opcoes]),
    errosExportarPdf: (disciplinaId: string, topicoId: string | null) => exportar(INTERNOS.erros, [disciplinaId, topicoId]),
    // recarregar a página já traz a versão nova: não há o que procurar
    atualizacaoLer: async () => ({ ok: true, valor: atualizacao }),
    perfilTrocar: async (id: string) => {
      // antes de o banco trocar: o que é deste concurso não pode ir para a agenda do outro
      agenda.interromper()
      const r = await chamar(CANAIS.perfilTrocar, [id])
      if (r.ok) recarregar()
      else agenda.mudou()
      return r
    },
    aoMudarMotor: (fn: () => void) => quando('motor', fn),
    aoMudarMateriais: semAvisos,
    aoMudarAtualizacao: semAvisos,
    temaMudou: () => undefined
  } as unknown as ApiPf

  return {
    api,
    baralhoLocal,
    pegar: (tomar) =>
      Promise.race([
        pedir<VezDaAba>('pegar', [conta.uid, tomar]),
        // Worker que nem carregou não responde nada
        new Promise<never>((_ok, falhou) => porta.addEventListener('error', () => falhou(new Error('Não consegui carregar o app neste navegador.'))))
      ]),
    iniciar: () => pedir('iniciar', []),
    estados: () => pedir('estados', []),
    exportar: (concurso) => pedir('exportar', [concurso]),
    enviado: (concurso, versao, mudancas) => pedir('enviado', [concurso, versao, mudancas]),
    receber: (concurso, partes, copia) => pedir('receber', [concurso, partes, copia]),
    comparar: (concurso, partes, sha256) => pedir('comparar', [concurso, partes, sha256]),
    trazerDeNovo: (concurso) => pedir('trazerDeNovo', [concurso]),
    escolherUltimo: (concurso) => pedir('escolherUltimo', [concurso]),
    esquecer: () => pedir('esquecer', []),
    acordar: () => pedir('acordar', []),
    recomecar: (perfil) => pedir('recomecar', [perfil]),
    abrirOutro: (perfil) => pedir('abrirOutro', [perfil]),
    entregarDossie: async (concurso, publicado) => {
      const r = await chamar(INTERNOS.dossie, [concurso, publicado])
      if (!r.ok) throw new Error(r.erro)
      return r.valor as { mudou: boolean }
    },
    encerrar: () => {
      agenda.interromper()
      return pedir('encerrar', [])
    },
    quando,
    duvidarDaAgenda: agenda.duvidar,
    ociosa: () =>
      new Promise((ok) => {
        let timer: ReturnType<typeof setTimeout> | undefined
        const conferir = (): void => {
          clearTimeout(timer)
          if (pendentes.size > 0) return
          timer = setTimeout(() => {
            aoMexer.delete(conferir)
            ok()
          }, QUIETO_MS)
        }
        aoMexer.add(conferir)
        conferir()
      })
  }
}
