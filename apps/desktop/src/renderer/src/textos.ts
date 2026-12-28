// Rótulos que mudam com o concurso (docs/plano-perfis.md, Etapa 2). Sem React: o que varia vem do perfil.json.
import { formatarNumero, type MudancasDoDossie } from '@pf/core-engine'
import type { FaltaNaProva, Perfil } from '@pf/database'

/** Os dias como o banco os guarda: 0 = segunda. A tela os mostra de domingo a sábado (`paraOrdemDaTela`). */
export const DIAS_SEMANA = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo']

export const NOME_DO_APP = 'DelogoCon'

/** "I · Gerais e Direitos" quando o perfil dá nome ao bloco; senão "Bloco I". */
export const nomeDoBloco = (p: Perfil, id: string): string => (p.blocos?.[id] ? `${id} · ${p.blocos[id]}` : `Bloco ${id}`)

/** O que o edital enviado pela pessoa pode não dizer. Nos concursos do app, nunca falta. */
const NAO_INFORMA: Record<NonNullable<FaltaNaProva>, string> = {
  total: 'O edital não informa o total de questões.',
  blocos: 'O edital não informa as questões de cada bloco.'
}

/** Por que ainda não há nota projetada. `blocos`: quantos a prova tem. */
export function faltaParaProjecao(p: { id?: string; daPessoa?: boolean }, falta: FaltaNaProva, blocos: number): string {
  if (falta) return NAO_INFORMA[falta]
  const quem = !p.daPessoa ? 'os três blocos tiverem' : blocos === 1 ? 'a prova tiver' : 'todos os blocos tiverem'
  return `A projeção aparece quando ${quem} baterias ou simulados. Hoje ela usa só o que já foi lançado.`
}

export function faltaParaProntidao(p: { id?: string; daPessoa?: boolean }, falta: FaltaNaProva, blocos: number): string {
  if (falta) return `Falta a nota projetada. ${NAO_INFORMA[falta]}`
  return `Falta a nota projetada ${!p.daPessoa ? 'dos três blocos' : blocos === 1 ? 'da prova' : 'de todos os blocos'}.`
}

/** O cartão da nota projetada no Panorama do Briefing. */
export function projecaoNoPanorama(p: { falta: FaltaNaProva; total: number; itensProva: number; porBloco: { AL: number | null; antigo: boolean }[] }): { v: string; u: string; n: string } {
  if (p.falta) return { v: '—', u: '', n: p.falta === 'total' ? 'o edital não informa o total' : 'o edital não informa os blocos' }
  const semDado = p.porBloco.filter((b) => b.AL === null).length
  if (semDado === p.porBloco.length) return { v: '—', u: '', n: 'sem baterias nos blocos' }
  return {
    v: formatarNumero(p.total),
    u: `de ${p.itensProva}`,
    n: semDado ? `${semDado} bloco(s) sem dados` : p.porBloco.some((b) => b.antigo) ? 'há dado antigo' : 'últimos 28 dias'
  }
}

export type EstiloDoBloco = { id: string; cor: string; traco: string | undefined }
const ESTILO_FIXO: Record<string, Omit<EstiloDoBloco, 'id'>> = {
  I: { cor: 'var(--gold)', traco: undefined },
  II: { cor: 'var(--fed)', traco: '8 5' },
  III: { cor: 'var(--ok)', traco: '2 5' }
}
/** Cor e traço de cada bloco no gráfico. São três cores; do quarto bloco em diante, o que distingue é o traço. */
export function estilosDosBlocos(ids: string[]): EstiloDoBloco[] {
  let n = 0
  return ids.map((id) => {
    const fixo = ESTILO_FIXO[id]
    if (fixo) return { id, ...fixo }
    const k = n++
    return { id, cor: Object.values(ESTILO_FIXO)[k % 3]!.cor, traco: `${12 + 4 * k} 4 2 4` }
  })
}

export const exemploDeSimulado = (p: Perfil): string => `Ex.: Simulado 4 · ${p.cargo} ${p.sigla}`

/** Banca dona da nota líquida (Certo ou Errado): só a de um perfil de Certo ou Errado. FGV e AOCP não descontam erro. */
export const bancaDoCertoOuErrado = (p: Perfil): string | null => (p.formato === 'ce' ? p.banca : null)

export const nomeDaCalculadora = (p: Perfil): string => `Calculadora ${bancaDoCertoOuErrado(p) ?? 'de nota líquida'}`

/** 6.26: quantos tópicos o dossiê muda, por tipo; o que não aconteceu fica de fora. */
export function resumoDasMudancas(m: MudancasDoDossie): { n: number; rotulo: string }[] {
  const parte = (n: number, um: string, varios: string) => ({ n, rotulo: n === 1 ? um : varios })
  return [
    parte(m.novos.length, 'novo', 'novos'),
    parte(m.alterados.length, 'alterado', 'alterados'),
    parte(m.retirados.length, 'retirado', 'retirados'),
    parte(m.semMudanca, 'sem mudança', 'sem mudança')
  ].filter((p) => p.n > 0)
}

/** Instalar pelo menu do navegador (SPEC 4.17), conferido na ajuda do Chrome e do Edge. */
export const CAMINHOS: Record<'Chrome' | 'Edge', string[]> = {
  Chrome: ['Mais (⋮), no alto à direita', 'Transmitir, salvar e compartilhar', 'Instalar esta página como um app…'],
  Edge: ['Configurações e muito mais (…), no alto à direita', 'Mais ferramentas', 'Aplicativos', 'Instale este site como um aplicativo']
}

/** O cartão de instalar no celular e no tablet (SPEC 4.18). O que vai entre `**` sai em negrito. */
export const INSTALAR_NO_APARELHO = {
  titulo: 'Instalar no aparelho',
  oferta: 'O DelogoCon ganha ícone na tela inicial e abre sem a barra do navegador. É o mesmo app, com a mesma conta e os mesmos registros.',
  android: 'Se você já instalou, abra o DelogoCon pelo ícone. Se não, instale pelo menu do navegador:',
  passosAndroid: ['Abra o menu do navegador', 'Toque em **Instalar app** ou em **Adicionar à tela inicial**'],
  apple: 'Toque em **Compartilhar** e depois em **Adicionar à Tela de Início**. No app instalado, entre de novo com a sua conta: os registros descem da nuvem. Antes, espere aparecer **Salvo** no alto.',
  instalado: '**Instalado.** Abra o DelogoCon pelo ícone na tela inicial.',
  naJanela: '**Você está no app instalado.** Para desinstalar, segure o ícone na tela inicial. Antes, espere aparecer **Salvo** no alto: o que não subiu se perde.'
}

/** Pelo Windows, porque o menu da janela instalada muda de um navegador para o outro (SPEC 4.17). */
export const DESINSTALAR = 'Para desinstalar, abra as Configurações do Windows, entre em Aplicativos e procure o DelogoCon.'
