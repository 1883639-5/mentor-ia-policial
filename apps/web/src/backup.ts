// O lado da página no backup em arquivo (SPEC 6.35): escolhe e entrega o arquivo. Quem monta, confere e troca é o Worker.
import { hojeISO } from '../../desktop/src/renderer/src/formato'
import type { BackupEmArquivo, Resposta } from '@pf/servicos/canais'
import { entregarArquivo, escolherArquivos } from './arquivos'
import type { NuvemDaPagina } from './ponte'
import type { BackupLocal, VisaoDoArquivo } from './worker/backup-local'

export type OpcoesDoBackup = {
  montar(): ReturnType<BackupLocal['montarBackup']>
  ler(arquivo: Uint8Array, ocupadas: string[]): ReturnType<BackupLocal['lerBackup']>
  trocar(arquivo: Uint8Array, ocupadas: string[], ids: string[]): ReturnType<BackupLocal['trocarPorBackup']>
  /** A troca não aconteceu: a agenda volta a acompanhar. */
  naoTrocou(): void
  nuvem: Pick<NuvemDaPagina, 'soNaNuvem' | 'guardadas' | 'guardarTudo' | 'reabrirCom'>
  /** Dos testes. */
  escolher?: typeof escolherArquivos
  entregar?: typeof entregarArquivo
}

/** Bem mais que qualquer backup: um arquivo destes, escolhido por engano, encheria a memória. */
const MAIOR_ARQUIVO = 200 * 1024 * 1024

export function avisoDaTroca(feitoEm: string, trocados: number, comCopia: number): string {
  const [, mes, dia] = hojeISO(new Date(feitoEm)).split('-')
  const feito = `Backup de ${dia}/${mes} carregado em ${trocados} ${trocados === 1 ? 'concurso' : 'concursos'}.`
  return comCopia > 0 ? `${feito} Para desfazer: Configurações, Conta, Cópia guardada.` : feito
}

export function criarBackup({ montar, ler, trocar, naoTrocou, nuvem, escolher = escolherArquivos, entregar = entregarArquivo }: OpcoesDoBackup): BackupEmArquivo {
  /** O último que serviu: é ele que `carregar` usa. */
  let escolhido: { arquivo: Uint8Array; feitoEm: VisaoDoArquivo['feitoEm'] } | null = null

  async function responder<T>(fn: () => Promise<T>): Promise<Resposta<T>> {
    try {
      return { ok: true, valor: await fn() }
    } catch (e) {
      return { ok: false, erro: (e as Error).message }
    }
  }

  return {
    baixar: () =>
      responder(async () => {
        const { arquivo, feitoEm } = await montar()
        const nome = `DelogoCon-backup-${hojeISO(new Date(feitoEm))}.delogocon`
        return (await entregar(arquivo, nome)) ? { nome, tamanho: arquivo.length, feitoEm } : null
      }),

    escolher: () => {
      // antes de qualquer espera: o navegador só abre o seletor dentro do clique. Sem filtro: o iPhone esconderia um tipo que não conhece
      const seletor = escolher({ aceitar: '', varios: false })
      return responder(async () => {
        const [f] = await seletor
        if (!f) return null
        escolhido = null
        if (f.size > MAIOR_ARQUIVO) return { recusa: 'outro-arquivo' as const }
        const arquivo = new Uint8Array(await f.arrayBuffer())
        const visao = await ler(arquivo, await nuvem.soNaNuvem())
        if (visao.recusa !== null) return visao
        escolhido = { arquivo, feitoEm: visao.feitoEm }
        const guardadas = nuvem.guardadas()
        return { ...visao, linhas: visao.linhas.map((l) => ({ ...l, guardadaDe: (l.estaAqui && l.destino && guardadas[l.destino]) || null })) }
      })
    },

    guardar: () => responder(async () => ({ guardou: await nuvem.guardarTudo() })),

    carregar: (ids) =>
      responder(async () => {
        if (!escolhido) throw new Error('Escolha o arquivo de novo.')
        const { arquivo, feitoEm } = escolhido
        try {
          const { trocados, comCopia } = await trocar(arquivo, await nuvem.soNaNuvem(), ids)
          escolhido = null
          nuvem.reabrirCom(avisoDaTroca(feitoEm, trocados, comCopia))
        } catch (e) {
          naoTrocou()
          throw e
        }
        return null
      })
  }
}
