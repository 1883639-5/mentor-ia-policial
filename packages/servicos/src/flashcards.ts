// SPEC 6.9 — importação dos CSVs de flashcards (pergunta,resposta; a disciplina vem de quem chama)
// e dos arquivos .json de cards da IA (a disciplina vem dentro do arquivo; entram como rascunho).
import { importarCardsIA, importarCsv, type Banco, type ResultadoImportacao } from '@pf/database/web'

export type ArquivoDeCards = { arquivo: string; disciplinaId: string | null; texto: string }

export async function importarTextos(b: Banco, arquivos: ArquivoDeCards[], agora: string): Promise<ResultadoImportacao[]> {
  const resultados: ResultadoImportacao[] = []
  for (const { arquivo, disciplinaId, texto } of arquivos) {
    // na web a pessoa pode escolher qualquer arquivo: um texto solto viraria card a cada linha com vírgula
    if (!/\.(csv|json)$/i.test(arquivo)) {
      resultados.push({ arquivo, disciplinaId: null, novos: 0, repetidos: 0, ignoradas: [], erros: ['Este arquivo não é CSV nem JSON.'] })
      continue
    }
    if (!arquivo.toLowerCase().endsWith('.json')) {
      resultados.push(await importarCsv(b, { arquivo, disciplinaId, texto }, agora))
      continue
    }
    try {
      resultados.push(await importarCardsIA(b, { arquivo, texto }, agora))
    } catch (e) {
      resultados.push({ arquivo, disciplinaId: null, novos: 0, repetidos: 0, ignoradas: [], erros: [(e as Error).message] })
    }
  }
  return resultados
}
