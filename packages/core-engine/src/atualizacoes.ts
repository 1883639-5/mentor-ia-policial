// Atualizações do app (docs/plano-perfis.md, "Atualizações"). Puro: sem I/O, o "agora" chega por parâmetro.
// Este arquivo não importa nada: o script de lançamento o carrega direto pelo Node.

export type TipoNovidade = 'novidade' | 'melhoria' | 'correcao'
export type Novidade = { tipo: TipoNovidade; texto: string }
/** data = 'AAAA-MM-DD'; null enquanto a versão não foi lançada */
export type VersaoApp = { versao: string; data: string | null; itens: Novidade[] }
export type VersaoListada = VersaoApp & { nova: boolean }

const GRUPOS: [TipoNovidade, string][] = [
  ['novidade', 'Novidades'],
  ['melhoria', 'Melhorias'],
  ['correcao', 'Correções']
]

export function compararVersoes(a: string, b: string): number {
  const x = a.split('.').map(Number)
  const y = b.split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

/** Valida o conteúdo de novidades.json e devolve da versão mais nova para a mais antiga. */
export function lerNovidades(dados: unknown): VersaoApp[] {
  const recusar = (motivo: string): never => {
    throw new Error(`Lista de novidades inválida: ${motivo}.`)
  }
  if (!Array.isArray(dados)) return recusar('não é uma lista')

  const vistas = new Set<string>()
  const versoes = dados.map((bruto): VersaoApp => {
    const { versao, data = null, itens } = (bruto ?? {}) as Partial<VersaoApp>
    if (typeof versao !== 'string' || !/^\d+\.\d+\.\d+$/.test(versao)) return recusar(`versão "${String(versao)}" fora do formato 1.2.3`)
    if (vistas.has(versao)) return recusar(`versão ${versao} repetida`)
    vistas.add(versao)
    if (data !== null && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return recusar(`data da ${versao} fora do formato AAAA-MM-DD`)
    if (!Array.isArray(itens) || itens.length === 0) return recusar(`versão ${versao} sem itens`)
    for (const i of itens) {
      if (!GRUPOS.some(([tipo]) => tipo === i?.tipo)) return recusar(`tipo desconhecido na ${versao}`)
      if (typeof i.texto !== 'string' || !i.texto.trim()) return recusar(`item sem texto na ${versao}`)
    }
    return { versao, data, itens: itens.map((i) => ({ tipo: i.tipo, texto: i.texto.trim() })) }
  })
  return versoes.sort((a, b) => compararVersoes(b.versao, a.versao))
}

/** O que a página mostra: as versões até a instalada (do próprio app) mais as baixadas que são maiores. */
export function juntarNovidades(doApp: VersaoApp[], baixadas: VersaoApp[], atual: string): VersaoListada[] {
  const instaladas = doApp.filter((v) => compararVersoes(v.versao, atual) <= 0).map((v) => ({ ...v, nova: false }))
  const novas = baixadas.filter((v) => compararVersoes(v.versao, atual) > 0).map((v) => ({ ...v, nova: true }))
  return [...novas, ...instaladas].sort((a, b) => compararVersoes(b.versao, a.versao))
}

/** A versão a lançar é a do topo da lista; ganha a data de hoje se ainda não tiver. */
export function prepararLancamento(versoes: VersaoApp[], atual: string, hoje: string): { versao: VersaoApp; todas: VersaoApp[] } {
  const [topo, ...resto] = lerNovidades(versoes)
  if (!topo || compararVersoes(topo.versao, atual) <= 0) {
    throw new Error(`Escreva em novidades.json a próxima versão, maior que ${atual}.`)
  }
  const versao = { ...topo, data: topo.data ?? hoje }
  return { versao, todas: [versao, ...resto] }
}

/** Texto da versão no GitHub. */
export function notasDaVersao(v: VersaoApp): string {
  return (
    GRUPOS.map(([tipo, titulo]) => {
      const itens = v.itens.filter((i) => i.tipo === tipo)
      return itens.length ? `## ${titulo}\n${itens.map((i) => `- ${i.texto}`).join('\n')}\n` : ''
    })
      .filter(Boolean)
      .join('\n')
  )
}

export type EstadoAtualizacao = { procuradoEm: string | null } & (
  | { fase: 'indisponivel' | 'parado' | 'procurando' | 'em-dia' }
  | { fase: 'baixando'; versao: string; percentual: number }
  | { fase: 'pronta'; versao: string }
  | { fase: 'erro'; mensagem: string }
)

export type EventoAtualizacao =
  | { tipo: 'procurando' }
  | { tipo: 'em-dia'; quando: string }
  | { tipo: 'disponivel'; versao: string; quando: string }
  | { tipo: 'progresso'; percentual: number }
  | { tipo: 'baixada'; versao: string }
  | { tipo: 'erro'; mensagem: string }

export const ESTADO_INICIAL: EstadoAtualizacao = { fase: 'parado', procuradoEm: null }

function traduzirErro(mensagem: string): string {
  if (/net::|ENOTFOUND|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EAI_AGAIN/i.test(mensagem)) return 'Não foi possível procurar atualizações. Verifique a internet.'
  if (/No published versions/i.test(mensagem)) return 'Nenhuma versão publicada ainda.'
  return 'Não foi possível atualizar agora. Tente de novo mais tarde.'
}

export function proximoEstado(estado: EstadoAtualizacao, evento: EventoAtualizacao): EstadoAtualizacao {
  // versão já baixada: nada a tira da tela até o app reiniciar
  if (estado.fase === 'pronta') return estado
  const { procuradoEm } = estado
  switch (evento.tipo) {
    case 'procurando':
      return { fase: 'procurando', procuradoEm }
    case 'em-dia':
      return { fase: 'em-dia', procuradoEm: evento.quando }
    case 'disponivel':
      return { fase: 'baixando', versao: evento.versao, percentual: 0, procuradoEm: evento.quando }
    case 'progresso':
      return estado.fase === 'baixando' ? { ...estado, percentual: Math.floor(evento.percentual) } : estado
    case 'baixada':
      return { fase: 'pronta', versao: evento.versao, procuradoEm }
    case 'erro':
      return { fase: 'erro', mensagem: traduzirErro(evento.mensagem), procuradoEm }
  }
}

export function podeProcurar(estado: EstadoAtualizacao): boolean {
  return estado.fase === 'parado' || estado.fase === 'em-dia' || estado.fase === 'erro'
}
