// Colegas na página (SPEC 6.37): quando conferir a nuvem, o que é novo, o que avisar e a conversa aberta. Sem React e sem Firebase.
import { bichoDaFicha, conferirApelido, conferirFrase, conferirRecado, diaDeEstudo, lerNumeros, ordenarColegas, temRecadoNovo, tituloDoAviso } from '@pf/core-engine'
import type { CartaoDeColega, Colegas, ConteudoDaFicha, EstadoDeColegas, LinhaDeColega, PerfilDeColega, Resposta } from '@pf/servicos/canais'
import { ErroDaNuvem } from '../acesso/nuvem'
import { RECADOS_POR_VEZ, type Conversa, type DadosDaFicha, type Ficha, type NuvemDeColegas, type Recado } from './nuvem-de-colegas'

export const CONFERIR_MS = 60_000
export const CONVERSA_MS = 10_000
export const FICHA_MS = 10 * 60_000
export const RECADOS_POR_DIA = 200

export type OpcoesDeColegas = {
  uid: string
  nuvem: NuvemDeColegas
  memoria: Pick<Storage, 'getItem' | 'setItem'>
  agora(): string
  /** a página está à vista */
  visivel(): boolean
  /** devolve como cancelar */
  esperar(ms: number, fn: () => void): () => void
}
export type ColegasDaPagina = {
  api: Colegas
  comecar(): Promise<void>
  /** A pessoa voltou para a aba, ou a internet voltou. */
  voltou(): Promise<void>
  encerrar(): void
}

type NaTela = { outro: string; conversa: Conversa | null; recados: Recado[]; fase: 'carregando' | 'pronta' | 'sem-resposta'; meRecusou: boolean; temAnteriores: boolean }
type Pendente = { de: string; nome: string; texto: string; bicho: string; foto: string | null; em: string }

const SEM_INTERNET = 'Confira a internet e tente de novo.'
const recusou = (e: unknown): boolean => e instanceof ErroDaNuvem && e.codigo === 'recusado'
const semResposta = (e: unknown, oQue: string): string =>
  recusou(e) ? `O servidor recusou o pedido. ${oQue}` : `${oQue} ${SEM_INTERNET}`

export function criarColegas({ uid, nuvem, memoria, agora, visivel, esperar }: OpcoesDeColegas): ColegasDaPagina {
  const chave = (nome: string): string => `${uid}/colegas-${nome}`
  const ouvintes = new Set<() => void>()
  let fim = false

  /** undefined: ainda não se sabe */
  let minha: Ficha | null | undefined
  let falhou = false
  let conteudo: ConteudoDaFicha | null = null
  let enviadaEm: number | null = null
  const fichas = new Map<string, Ficha>()
  let listou = false
  let conversas = new Map<string, Conversa>()
  let conheceTodas = false
  let recusados = new Set<string>()
  const pendentes = new Map<string, Pendente>()
  let naTela: NaTela | null = null
  let cancelarRonda: (() => void) | null = null
  let cancelarConversa: (() => void) | null = null
  let conferindo: Promise<void> | null = null

  function lembrar<T>(nome: string, padrao: T): T {
    try {
      return (JSON.parse(memoria.getItem(chave(nome)) ?? 'null') as T | null) ?? padrao
    } catch {
      return padrao
    }
  }
  function guardar(nome: string, v: unknown): void {
    try {
      memoria.setItem(chave(nome), JSON.stringify(v))
    } catch {
      // sem espaço: o pior é avisar de novo
    }
  }

  const novas = (): Conversa[] => [...conversas.values()].filter((c) => temRecadoNovo(c, uid))
  const perfilDe = (f: Ficha): PerfilDeColega => ({ uid: f.uid, apelido: f.apelido, frase: f.frase, bicho: bichoDaFicha(f.bicho), foto: f.foto, foco: f.foco, numeros: lerNumeros(f.numeros) })

  function montar(): EstadoDeColegas {
    const pessoas = new Set([...fichas.keys(), ...[...conversas.values()].filter((c) => c.quantos > 0).map((c) => c.outro)])
    const linhas = [...pessoas].map((outro): LinhaDeColega & { apelido: string } => {
      const f = fichas.get(outro)
      const c = conversas.get(outro)
      return { uid: outro, perfil: f ? perfilDe(f) : null, apelido: f?.apelido ?? '', novo: !!c && temRecadoNovo(c, uid), ultimoEm: c?.ultimoEm ?? null, recusado: recusados.has(outro) }
    })
    const avisos = [...pendentes.values()]
    const um = avisos.length === 1 ? avisos[0]! : null
    return {
      fase: minha ? 'dentro' : minha === null ? 'fora' : falhou ? 'sem-resposta' : 'carregando',
      meu: minha ? { apelido: minha.apelido, frase: minha.frase, comFoto: minha.comFoto, comFoco: minha.comFoco } : null,
      lista: listou ? ordenarColegas(linhas).map(({ apelido: _apelido, ...l }) => l) : null,
      conversas: [...conversas.values()].filter((c) => c.quantos > 0).length,
      novos: novas().length,
      aviso: avisos.length
        ? {
            chave: avisos.map((a) => `${a.de}:${a.em}`).join(' '),
            de: um?.de ?? null,
            titulo: tituloDoAviso(avisos.map((a) => a.nome)),
            texto: um?.texto ?? `${new Intl.ListFormat('pt-BR').format(avisos.map((a) => a.nome))}.`,
            bicho: avisos.at(-1)!.bicho,
            foto: avisos.at(-1)!.foto
          }
        : minha && lembrar('estreia', false)
          ? { chave: 'estreia', de: null, titulo: 'Você aparece para os colegas', texto: `Como ${minha.apelido}. Em Colegas, no Seu cartão, você muda ou sai.`, bicho: bichoDaFicha(minha.bicho), foto: minha.foto }
          : null,
      avisarNaTela: lembrar('avisar', true),
      conversa: naTela && {
        outro: naTela.outro,
        fase: naTela.fase,
        recados: naTela.recados.map(({ n, de, texto, em }) => ({ n, meu: de === uid, texto, em })),
        temAnteriores: naTela.temAnteriores,
        meRecusou: naTela.meRecusou
      }
    }
  }
  // o mesmo objeto até algo mudar: é o que o React compara
  let estado = montar()
  function mudou(): void {
    if (fim) return
    estado = montar()
    for (const fn of [...ouvintes]) fn()
  }

  function sairDeColegas(): void {
    minha = null
    fichas.clear()
    listou = false
    conversas = new Map()
    conheceTodas = false
    recusados = new Set()
    pendentes.clear()
    fecharConversa()
  }

  async function lerMinha(): Promise<void> {
    try {
      const f = await nuvem.minhaFicha()
      falhou = false
      if (f) minha = f
      else {
        const saiu = await nuvem.saiu()
        if (minha) sairDeColegas()
        // sem a marca de saída, ela ainda vai aparecer
        minha = saiu ? null : undefined
      }
    } catch (e) {
      falhou = true
      throw e
    } finally {
      mudou()
    }
  }

  /** Quem tem acesso aparece sozinho (EX-253). Só cria com o servidor confirmando que não há ficha nem saída. */
  let entrando: Promise<void> | null = null
  function entrar(): Promise<void> {
    return (entrando ??= (async () => {
      await lerMinha()
      if (minha !== undefined || !conteudo) return
      const dados = paraGravar({ apelido: conteudo.nome, frase: '', comFoto: false, comFoco: true }, conteudo)
      await nuvem.aparecer(dados)
      minha = { ...dados, uid }
      enviadaEm = Date.parse(agora())
      guardar('estreia', true)
    })().finally(() => {
      entrando = null
      mudou()
    }))
  }

  const paraGravar = (cartao: CartaoDeColega, c: ConteudoDaFicha): DadosDaFicha => ({
    ...cartao,
    bicho: c.bicho,
    foto: cartao.comFoto ? c.foto : null,
    foco: cartao.comFoco ? c.foco : null,
    numeros: JSON.stringify(c.numeros)
  })

  async function atualizarFicha(): Promise<void> {
    if (!minha || !conteudo) return
    const { bicho, foto, foco, numeros } = paraGravar(minha, conteudo)
    if (minha.bicho === bicho && minha.foto === foto && minha.foco === foco && minha.numeros === numeros) return
    const ms = Date.parse(agora())
    if (enviadaEm !== null && ms - enviadaEm < FICHA_MS) return
    enviadaEm = ms
    try {
      await nuvem.atualizar({ bicho, foto, foco, numeros })
      if (minha) minha = { ...minha, bicho, foto, foco, numeros }
    } catch (e) {
      // recusado: ela deixou de aparecer em outro aparelho
      if (recusou(e)) await lerMinha().catch(() => undefined)
    }
  }

  /** O que mudou nas conversas. Só pede tudo na primeira vez e quando a tela abre: o resto do tempo, uma leitura por conferência. */
  async function lerConversas(todas: boolean): Promise<void> {
    if (todas || !conheceTodas) {
      const lidas = await nuvem.conversas()
      conversas = new Map(lidas.map((c) => [c.outro, c]))
      conheceTodas = true
      // apagada por alguém que não terminou a limpeza (EX-242)
      for (const c of lidas) if (c.porLimpar) void nuvem.limpar(c.outro).catch(() => undefined)
      return
    }
    // desde a mais antiga ainda não lida: ela pode ter sido lida em outro aparelho
    const horas = [...conversas.values()].flatMap((c) => c.ultimoEm ?? [])
    const naoLidas = novas().map((c) => c.ultimoEm!)
    const desde = naoLidas.length ? naoLidas.reduce((a, b) => (a < b ? a : b)) : horas.reduce((a, b) => (a > b ? a : b), '1970-01-01T00:00:00.000Z')
    const lidas = await nuvem.conversas(desde)
    // o que devia ter vindo e não veio foi apagado
    for (const c of [...conversas.values()]) if (c.ultimoEm && c.ultimoEm >= desde) conversas.delete(c.outro)
    for (const c of lidas) conversas.set(c.outro, c)
  }

  const abertaNaTela = (outro: string): boolean => naTela?.outro === outro && visivel()

  async function montarAvisos(): Promise<void> {
    const avisados = lembrar<Record<string, string>>('avisados', {})
    const aindaNovas = novas()
    for (const de of [...pendentes.keys()]) if (!aindaNovas.some((c) => c.outro === de)) pendentes.delete(de)
    for (const c of aindaNovas) {
      const em = c.ultimoEm!
      if (abertaNaTela(c.outro) || pendentes.get(c.outro)?.em === em || (avisados[c.outro] ?? '') >= em) continue
      const [ultimo] = await nuvem.recados(c.outro, c.caderno, { quantos: 1 })
      if (!ultimo || ultimo.de === uid || ultimo.em <= (c.lido[uid] ?? '')) {
        // quem escreveu apagou antes de ser lido: não há novidade nenhuma
        await marcarLida(c)
        continue
      }
      if (!fichas.has(c.outro)) {
        const f = await nuvem.ficha(c.outro)
        if (f) fichas.set(c.outro, f)
      }
      const f = fichas.get(c.outro)
      if (!lembrar('avisar', true)) {
        avisados[c.outro] = em
        guardar('avisados', avisados)
        continue
      }
      // abriu a conversa enquanto isto lia
      if (abertaNaTela(c.outro)) continue
      pendentes.set(c.outro, { de: c.outro, nome: f?.apelido ?? 'um colega', texto: ultimo.texto, bicho: bichoDaFicha(f?.bicho ?? ''), foto: f?.foto ?? null, em })
    }
  }

  async function marcarLida(c: Conversa): Promise<void> {
    if (!c.ultimoEm) return
    await nuvem.ler(c.outro, c.ultimoEm)
    const atual = conversas.get(c.outro)
    if (atual) conversas.set(c.outro, { ...atual, lido: { ...atual.lido, [uid]: c.ultimoEm } })
  }

  /** Uma por vez; quem pede durante uma espera a mesma. */
  function conferir(todas = false): Promise<void> {
    if (conferindo) return todas ? conferindo.catch(() => undefined).then(() => conferir(true)) : conferindo
    conferindo = (async () => {
      if (minha === undefined) await entrar()
      if (!minha) return
      await lerConversas(todas)
      await montarAvisos()
      await atualizarFicha()
    })().finally(() => {
      conferindo = null
      mudou()
    })
    return conferindo
  }

  function ronda(): void {
    cancelarRonda?.()
    if (fim) return
    cancelarRonda = esperar(CONFERIR_MS, () => {
      // sem resposta, a próxima tenta de novo; quem não aparece não gasta leitura nenhuma
      const vez = visivel() && minha !== null ? conferir().catch(() => undefined) : Promise.resolve()
      void vez.then(ronda)
    })
  }

  function fecharConversa(): void {
    cancelarConversa?.()
    cancelarConversa = null
    naTela = null
  }

  async function lerNaTela(): Promise<void> {
    const t = naTela
    if (!t) return
    try {
      const c = await nuvem.conversa(t.outro)
      if (naTela !== t) return
      const antes = t.conversa
      if (!c || c.quantos === 0) {
        t.recados = []
        t.temAnteriores = false
        if (c?.porLimpar) void nuvem.limpar(t.outro).catch(() => undefined)
      } else if (c.caderno !== antes?.caderno || c.quantos !== antes.quantos || c.tirados !== antes.tirados || t.fase !== 'pronta') {
        const lidos = await nuvem.recados(t.outro, c.caderno)
        if (naTela !== t) return
        const primeiro = lidos[0]?.n ?? 0
        // os anteriores já trazidos só valem se nenhum foi apagado
        const guardados = c.caderno === antes?.caderno && c.tirados === antes.tirados ? t.recados.filter((r) => r.n < primeiro) : []
        if (!guardados.length) t.temAnteriores = lidos.length === RECADOS_POR_VEZ && primeiro > 0
        t.recados = [...guardados, ...lidos]
      }
      t.conversa = c
      t.fase = 'pronta'
      if (c) conversas.set(t.outro, c)
      else conversas.delete(t.outro)
      if (c && temRecadoNovo(c, uid) && visivel()) await marcarLida(c)
      pendentes.delete(t.outro)
    } catch (e) {
      if (naTela !== t) return
      // apagada entre uma leitura e a outra: a próxima vez mostra vazia
      if (recusou(e)) {
        t.conversa = null
        t.recados = []
      } else if (t.fase === 'carregando') t.fase = 'sem-resposta'
    } finally {
      if (naTela === t) mudou()
    }
  }

  function rondaDaConversa(): void {
    cancelarConversa?.()
    const t = naTela
    if (!t || fim) return
    cancelarConversa = esperar(CONVERSA_MS, () => {
      const vez = visivel() ? lerNaTela() : Promise.resolve()
      void vez.then(() => {
        if (naTela === t) rondaDaConversa()
      })
    })
  }

  const certo: Resposta<null> = { ok: true, valor: null }
  const errado = (erro: string): Resposta<null> => ({ ok: false, erro })

  function enviadosHoje(): { dia: string; quantos: number } {
    const dia = diaDeEstudo(agora())
    const v = lembrar('enviados', { dia, quantos: 0 })
    return v.dia === dia ? v : { dia, quantos: 0 }
  }

  /** Por que o servidor não aceitou o recado. */
  async function porQueNao(outro: string, e: unknown): Promise<string> {
    if (!(e instanceof ErroDaNuvem) || e.codigo === 'sem-resposta') return `Não consegui enviar. ${SEM_INTERNET}`
    if (e.codigo === 'prazo-esgotado') return 'Não consegui confirmar o envio. Veja se o recado apareceu na conversa antes de mandar de novo.'
    try {
      if (await nuvem.meRecusou(outro)) {
        if (naTela?.outro === outro) naTela.meRecusou = true
        mudou()
        return 'Esta pessoa não está recebendo os seus recados.'
      }
      if (!(await nuvem.ficha(outro))) {
        fichas.delete(outro)
        mudou()
        return 'Esta pessoa não aparece mais em Colegas.'
      }
    } catch {
      // sem resposta: fica o motivo geral
    }
    return 'O servidor recusou o recado. Tente de novo.'
  }

  const api: Colegas = {
    ler: () => estado,
    aoMudar(fn) {
      const ouvinte = (): void => fn()
      ouvintes.add(ouvinte)
      return () => void ouvintes.delete(ouvinte)
    },
    oferecer(c) {
      conteudo = c
      // a primeira leitura pode ter passado antes de os números chegarem
      const vez = minha === undefined ? entrar().then(() => (minha === undefined ? entrar() : undefined)).then(() => conferir(true)) : atualizarFicha()
      void vez.catch(() => undefined).then(mudou)
    },

    async carregar() {
      try {
        await (minha === undefined ? entrar() : lerMinha())
        if (!minha) return certo
        const [lidas, naoRecebe] = await Promise.all([nuvem.fichas(), nuvem.recusados()])
        fichas.clear()
        for (const f of lidas) fichas.set(f.uid, f)
        recusados = new Set(naoRecebe)
        await conferir(true)
        listou = true
        mudou()
        return certo
      } catch (e) {
        return errado(semResposta(e, 'Não consegui carregar os colegas.'))
      }
    },

    async salvarCartao(cartao) {
      const apelido = conferirApelido(cartao.apelido)
      if ('erro' in apelido) return errado(apelido.erro)
      const frase = conferirFrase(cartao.frase)
      if ('erro' in frase) return errado(frase.erro)
      if (!conteudo) return errado('Os seus números ainda estão carregando. Tente de novo.')
      const dados = paraGravar({ comFoto: cartao.comFoto, comFoco: cartao.comFoco, ...apelido, ...frase }, conteudo)
      try {
        await nuvem.aparecer(dados)
      } catch (e) {
        return errado(semResposta(e, 'Não consegui salvar o seu cartão.'))
      }
      minha = { ...dados, uid }
      enviadaEm = Date.parse(agora())
      guardar('estreia', false)
      mudou()
      return certo
    },

    async deixarDeAparecer() {
      try {
        await nuvem.deixarDeAparecer()
      } catch (e) {
        return errado(semResposta(e, 'Não terminei de apagar, e você ainda pode estar aparecendo.'))
      }
      sairDeColegas()
      mudou()
      return certo
    },

    abrir(outro) {
      if (naTela?.outro === outro) return
      fecharConversa()
      if (outro !== null) {
        const t: NaTela = { outro, conversa: null, recados: [], fase: 'carregando', meRecusou: false, temAnteriores: false }
        naTela = t
        pendentes.delete(outro)
        void lerNaTela()
        void nuvem.meRecusou(outro).then(
          (sim) => {
            if (naTela !== t || !sim) return
            t.meRecusou = true
            mudou()
          },
          () => undefined
        )
        rondaDaConversa()
      }
      mudou()
    },

    async anteriores() {
      const t = naTela
      const primeiro = t?.recados[0]
      if (!t?.conversa || !primeiro) return certo
      try {
        const lidos = await nuvem.recados(t.outro, t.conversa.caderno, { antesDe: primeiro.n })
        if (naTela !== t || t.recados[0] !== primeiro) return certo
        t.recados = [...lidos, ...t.recados]
        t.temAnteriores = lidos.length === RECADOS_POR_VEZ
        mudou()
        return certo
      } catch (e) {
        return errado(semResposta(e, 'Não consegui trazer os recados anteriores.'))
      }
    },

    async enviar(texto) {
      const t = naTela
      if (!t) return errado('Abra uma conversa antes de enviar.')
      const recado = conferirRecado(texto)
      if ('erro' in recado) return errado(recado.erro)
      const hoje = enviadosHoje()
      if (hoje.quantos >= RECADOS_POR_DIA) return errado(`Você já mandou ${RECADOS_POR_DIA} recados hoje. Amanhã dá para mandar mais.`)
      try {
        await nuvem.escrever(t.outro, recado.texto)
      } catch (e) {
        const erro = await porQueNao(t.outro, e)
        void lerNaTela()
        return errado(erro)
      }
      guardar('enviados', { ...hoje, quantos: hoje.quantos + 1 })
      t.meRecusou = false
      if (naTela === t) await lerNaTela()
      return certo
    },

    async tirar(n) {
      const t = naTela
      if (!t?.conversa) return certo
      try {
        await nuvem.tirar(t.outro, t.conversa.caderno, n)
      } catch (e) {
        return errado(semResposta(e, 'Não consegui apagar o recado.'))
      }
      if (naTela === t) await lerNaTela()
      return certo
    },

    async apagarConversa() {
      const t = naTela
      if (!t) return certo
      try {
        await nuvem.apagarConversa(t.outro)
      } catch (e) {
        return errado(semResposta(e, 'Não consegui apagar a conversa.'))
      }
      // daqui em diante o servidor já não entrega nada; se a limpeza parar, ela termina na próxima abertura
      void nuvem.limpar(t.outro).catch(() => undefined)
      conversas.delete(t.outro)
      t.conversa = null
      t.recados = []
      t.temAnteriores = false
      mudou()
      return certo
    },

    async recusar(outro, sim) {
      try {
        await nuvem.recusar(outro, sim)
      } catch (e) {
        return errado(semResposta(e, 'Não consegui mudar isso.'))
      }
      if (sim) recusados.add(outro)
      else recusados.delete(outro)
      mudou()
      return certo
    },

    avisoMostrado() {
      if (!pendentes.size) return
      const avisados = lembrar<Record<string, string>>('avisados', {})
      for (const p of pendentes.values()) avisados[p.de] = p.em
      guardar('avisados', avisados)
    },
    fecharAviso() {
      api.avisoMostrado()
      // o recado vem antes do de estreia: fechar tira o que está na tela
      if (pendentes.size) pendentes.clear()
      else guardar('estreia', false)
      mudou()
    },
    avisarNaTela(sim) {
      guardar('avisar', sim)
      if (!sim) api.fecharAviso()
      mudou()
    }
  }

  return {
    api,
    async comecar() {
      ronda()
      if (visivel()) await conferir().catch(() => undefined)
    },
    async voltou() {
      if (minha === null) return
      ronda()
      await Promise.all([conferir().catch(() => undefined), lerNaTela()])
    },
    encerrar() {
      fim = true
      cancelarRonda?.()
      fecharConversa()
      ouvintes.clear()
    }
  }
}
