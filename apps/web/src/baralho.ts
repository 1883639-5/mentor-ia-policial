// O lado da página no baralho do Anki (SPEC 6.36): escolhe o arquivo, confere o espaço e pede. Quem lê e guarda é o Worker.
import { BARALHO, espacoDoBaralho } from '@pf/core-engine'
import type { BaralhoAnki, Resposta } from '@pf/servicos/canais'
import { escolherArquivos } from './arquivos'
import type { EnvioDoBaralho } from './nuvem/envio-do-baralho'
import type { BaralhoLocal } from './worker/baralho-local'

export type OpcoesDoBaralhoAnki = {
  local: Pick<BaralhoLocal, 'conferirApkg' | 'importarApkg' | 'descartarApkg' | 'imagem'>
  envio(): EnvioDoBaralho
  /** Dos testes. */
  escolher?: typeof escolherArquivos
}

/** Em pedaços: `fromCharCode` com a imagem inteira passaria do limite de argumentos. */
function enderecoDeDados(dados: Uint8Array, mime: string): string {
  let texto = ''
  for (let i = 0; i < dados.length; i += 0x8000) texto += String.fromCharCode(...dados.subarray(i, i + 0x8000))
  return `data:${mime};base64,${btoa(texto)}`
}

export function criarBaralhoAnki({ local, envio, escolher = escolherArquivos }: OpcoesDoBaralhoAnki): BaralhoAnki {
  /** O último que serviu: é ele que `importar` usa. */
  let escolhido: { jaExiste: string | null; bytes: number } | null = null

  async function responder<T>(fn: () => Promise<T>): Promise<Resposta<T>> {
    try {
      return { ok: true, valor: await fn() }
    } catch (e) {
      return { ok: false, erro: (e as Error).message }
    }
  }

  /** O espaço vem da conta: outro aparelho pode ter importado. */
  async function espaco({ jaExiste, bytes }: { jaExiste: string | null; bytes: number }) {
    const { usado, vagas, em } = await envio().ocupacao(jaExiste)
    return { ...espacoDoBaralho({ usado, vagasUsadas: vagas.length, bytes }), vagas, em }
  }

  return {
    escolher: () => {
      // antes de qualquer espera: o navegador só abre o seletor dentro do clique. Sem filtro: o iPhone esconderia um tipo que não conhece
      const seletor = escolher({ aceitar: '', varios: false })
      return responder(async () => {
        const [f] = await seletor
        if (!f) return null
        escolhido = null
        if (f.size > BARALHO.arquivoMax) throw new Error('Este arquivo tem mais de 200 MB. Escolha um baralho menor.')
        // sem internet não dá para importar: melhor dizer antes de ler o arquivo todo
        await envio().ocupacao(null)
        const lido = await local.conferirApkg(new Uint8Array(await f.arrayBuffer()), f.name)
        const { cabe, faltamMb } = await espaco(lido)
        escolhido = lido
        return { ...lido, cabe, faltamMb }
      })
    },

    importar: (ligacoes) =>
      responder(async () => {
        if (!escolhido) throw new Error('Escolha o arquivo de novo.')
        const { cabe, vagas, em } = await espaco(escolhido)
        if (!cabe) throw new Error('Não há espaço para este baralho.')
        const { id } = await local.importarApkg(ligacoes, vagas, em)
        escolhido = null
        void envio().acertar()
        return { id }
      }),

    async descartar() {
      escolhido = null
      await local.descartarApkg()
    },

    remover: (id) => responder(async () => (await envio().remover(id), null)),

    async imagem(id, m) {
      try {
        // no aparelho novo podem faltar o texto, que diz onde ela está, e depois ela
        for (let i = 0; i < 3; i++) {
          const r = await local.imagem(id, m)
          if (!('faltam' in r)) return enderecoDeDados(r.dados, r.mime)
          await envio().buscar(id, r.faltam)
        }
      } catch (e) {
        console.error(e)
      }
      return null
    },

    situacao: () => envio().situacao(),
    aoMudar: (fn) => envio().aoMudar(fn)
  }
}
