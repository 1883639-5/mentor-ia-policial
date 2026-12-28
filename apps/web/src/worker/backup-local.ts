// O lado do computador no backup em arquivo (SPEC 6.35): monta o arquivo com todos os concursos e põe os de um arquivo no lugar.
import { identidadeDoConcurso, planejarBackup, type ConcursoAqui, type EditalDaPessoa, type EstadoLocal, type LinhaDoBackup, type ResumoDoBackup } from '@pf/core-engine'
import { abrirBancoWasm, CONFIG_PADRAO, lerConcursoDaPessoa, lerConfig, migrar, resumoDoBackup, salvarConfig } from '@pf/database/web'
import type { MotivoDaRecusa } from '@pf/servicos/canais'
import type { Gravacao } from './armazem'
import { abrirArquivo, montarArquivo, type ArquivoLido, type ConcursoParaGuardar } from './arquivo-de-backup'
import { chaveDoBanco, chaveDoEstado, ESTADO_NOVO, estadoEmBytes, gravar, lerEstado } from './estado'
import { resumir } from './pacote'
import { espiar, lerRegistro, nomeGuardado, prontoParaUso, registroEmBytes, type OpcoesDosBancos } from './perfis-web'
import { ehVaga, VAGAS } from './vagas'

export type VisaoDoArquivo = { recusa: null; feitoEm: string; outraConta: boolean; linhas: LinhaDoBackup[]; ficam: string[] }

/** `versao`: a do app. `ocupadas`: vagas que a nuvem tem e este navegador não. */
export type BackupLocal = {
  /** Rejeita se algum concurso não abrir: o arquivo não sai faltando um. */
  montarBackup(versao: string): Promise<{ arquivo: Uint8Array<ArrayBuffer>; feitoEm: string }>
  /** Só lê. */
  lerBackup(arquivo: Uint8Array, versao: string, ocupadas: string[]): Promise<VisaoDoArquivo | { recusa: MotivoDaRecusa }>
  /**
   * Põe os concursos `ids` do arquivo no lugar dos daqui, todos na mesma gravação, e fecha o banco: chame `iniciar` depois.
   * Rejeita sem trocar nenhum, com o app ainda aberto. `comCopia`: quantos têm na nuvem o que vai virar a cópia guardada.
   */
  trocarPorBackup(arquivo: Uint8Array, versao: string, ocupadas: string[], ids: string[]): Promise<{ trocados: number; comCopia: number }>
}

export type OpcoesDoBackupLocal = {
  bancos: OpcoesDosBancos
  /** A fila da sessão. O que é pesado (comprimir, conferir) fica fora dela. */
  emFila<T>(fn: () => Promise<T>): Promise<T>
  salvarAberto(): Promise<void>
  /** Fecha sem gravar. */
  fecharAberto(): Promise<void>
}

type Lido = Omit<ConcursoParaGuardar, 'banco'>

export function criarBackupLocal({ bancos, emFila, salvarAberto, fecharAberto }: OpcoesDoBackupLocal): BackupLocal {
  const { conta, armazem, motor, editais, agora } = bancos
  const doApp = Object.keys(editais)

  /** Lê numa cópia na memória, já migrada; os bytes guardados não mudam. Lança se não for um banco do app. */
  function ler(bytes: Uint8Array): { meu: EditalDaPessoa | null; resumo: ResumoDoBackup } {
    const b = abrirBancoWasm(motor, bytes)
    try {
      migrar(b.raw)
      return { meu: lerConcursoDaPessoa(b.raw)?.edital ?? null, resumo: resumoDoBackup(b.raw) }
    } finally {
      b.fechar()
    }
  }
  const identidadeDe = (meu: EditalDaPessoa | null): string | null => meu && identidadeDoConcurso(meu.cargo, meu.instituicao)

  /** Para quando o banco não abre. */
  async function nomeDe(id: string): Promise<string> {
    const p = bancos.perfis.find((x) => x.id === id)
    return p ? `${p.sigla} · ${p.cargo}` : ((await nomeGuardado(armazem, conta, id)) ?? 'Concurso seu')
  }

  /** null: vaga sem concurso. */
  async function olhar(id: string, bytes: Uint8Array): Promise<Lido | null> {
    const { meu, resumo } = ler(bytes)
    if (!ehVaga(id)) return { id, nome: await nomeDe(id), identidade: null, resumo }
    return meu && { id, nome: meu.cargo, identidade: identidadeDe(meu), resumo }
  }

  async function daqui(): Promise<{ aqui: ConcursoAqui[]; livres: string[] }> {
    const aqui: ConcursoAqui[] = []
    const livres: string[] = []
    for (const id of [...doApp, ...VAGAS]) {
      const bytes = await armazem.ler(chaveDoBanco(conta, id))
      let lido: ConcursoAqui | null = null
      try {
        lido = bytes ? await olhar(id, bytes) : null
      } catch {
        // não abre, mas está ali: não é vaga livre
        lido = { id, nome: await nomeDe(id), identidade: null, resumo: null }
      }
      if (lido) aqui.push(lido)
      else if (ehVaga(id)) livres.push(id)
    }
    return { aqui, livres }
  }

  async function planejar({ cabecalho }: ArquivoLido, ocupadas: string[]): Promise<{ linhas: LinhaDoBackup[]; ficam: string[] }> {
    const { aqui, livres } = await daqui()
    return planejarBackup({ cabecalho, aqui, doApp, livres: livres.filter((v) => !ocupadas.includes(v)) })
  }

  /** Confere também se cada banco abre: o que chegar à pessoa como carregável, carrega. */
  async function abrir(arquivo: Uint8Array, versao: string): Promise<ArquivoLido | MotivoDaRecusa> {
    const lido = await abrirArquivo(arquivo, versao)
    if (typeof lido === 'string') return lido
    try {
      return lido.cabecalho.concursos.every((c, i) => c.identidade === identidadeDe(ler(lido.bancos[i]!).meu)) ? lido : 'incompleto'
    } catch {
      return 'incompleto'
    }
  }

  const codigoDaConta = async (): Promise<string> => (await resumir(new TextEncoder().encode(`delogocon/${conta}`))).slice(0, 16)

  /** O banco do arquivo, pronto para uso aqui. A ligação com a Google Agenda é a de agora: a do arquivo pode já não existir. */
  async function preparar(id: string, bytes: Uint8Array): Promise<Uint8Array> {
    const agenda = (await espiar(bancos, id, async (b) => (await lerConfig(b)).agenda)) ?? CONFIG_PADRAO.agenda
    const banco = await prontoParaUso(bancos, id, bytes)
    try {
      await salvarConfig(banco, { agenda })
      return await banco.exportar()
    } finally {
      banco.fechar()
    }
  }

  return {
    async montarBackup(versao) {
      const concursos = await emFila(async () => {
        await salvarAberto()
        const lista: ConcursoParaGuardar[] = []
        for (const id of [...doApp, ...VAGAS]) {
          const banco = await armazem.ler(chaveDoBanco(conta, id))
          if (!banco) continue
          try {
            const lido = await olhar(id, banco)
            if (lido) lista.push({ ...lido, banco })
          } catch (e) {
            throw new Error(`Não consegui ler os registros de ${await nomeDe(id)}. O backup não foi feito.`, { cause: e })
          }
        }
        return lista
      })
      const feitoEm = agora()
      const arquivo = await montarArquivo({ versao, feitoEm, conta: await codigoDaConta() }, concursos)
      // o arquivo pronto, lido como quem vai carregar
      if (typeof (await abrir(arquivo, versao)) === 'string') throw new Error('Não consegui montar o backup. Tente de novo.')
      return { arquivo, feitoEm }
    },

    async lerBackup(arquivo, versao, ocupadas) {
      const lido = await abrir(arquivo, versao)
      if (typeof lido === 'string') return { recusa: lido }
      const plano = await emFila(async () => {
        await salvarAberto()
        return planejar(lido, ocupadas)
      })
      return { recusa: null, feitoEm: lido.cabecalho.feitoEm, outraConta: lido.cabecalho.conta !== (await codigoDaConta()), ...plano }
    },

    async trocarPorBackup(arquivo, versao, ocupadas, ids) {
      const lido = await abrir(arquivo, versao)
      if (typeof lido === 'string') throw new Error('Não consegui ler o arquivo de novo. Nada foi trocado.')
      return emFila(async () => {
        await salvarAberto()
        const { linhas } = await planejar(lido, ocupadas)
        const escolhidas = linhas.filter((l) => ids.includes(l.id))
        if (!escolhidas.length || escolhidas.length !== ids.length || escolhidas.some((l) => l.destino === null)) throw new Error('Os concursos do app mudaram. Escolha o arquivo de novo.')

        const gravacoes: Gravacao[] = []
        const { ultimo, criados, nomes } = await lerRegistro(armazem, conta)
        const novosNomes = { ...nomes }
        let comCopia = 0
        for (const l of escolhidas) {
          const id = l.destino!
          const existe = (await armazem.ler(chaveDoBanco(conta, id))) !== undefined
          const antes: EstadoLocal = existe ? await lerEstado(armazem, conta, id) : ESTADO_NOVO
          // o que está na nuvem é o que vira a cópia guardada: tem de ser o que a pessoa vê agora
          if (antes.sujo) throw new Error('Algo mudou no app enquanto o backup era carregado. Nada foi trocado. Tente de novo.')
          const guardarAnterior = l.estaAqui || antes.guardarAnterior
          if (l.estaAqui && antes.base !== null) comCopia++
          const banco = await preparar(id, lido.bancos[linhas.indexOf(l)]!)
          gravacoes.push(
            { chave: chaveDoBanco(conta, id), dados: banco },
            { chave: chaveDoEstado(conta, id), dados: estadoEmBytes({ base: antes.base, sujo: true, alteradoEm: agora(), mudancas: antes.mudancas + 1, guardarAnterior, enviando: null }) }
          )
          if (ehVaga(id)) novosNomes[id] = l.nome
        }
        const chegaram = escolhidas.map((l) => l.destino!).filter((id) => !criados.includes(id))
        const [primeira, ...resto] = [...gravacoes, registroEmBytes(conta, { ultimo, criados: [...chegaram, ...criados], ...(Object.keys(novosNomes).length > 0 && { nomes: novosNomes }) })]
        await gravar(armazem, primeira!.chave, primeira!.dados, ...resto)
        // o que está na memória é de antes da troca: não pode ser gravado por cima
        await fecharAberto()
        return { trocados: escolhidas.length, comCopia }
      })
    }
  }
}
