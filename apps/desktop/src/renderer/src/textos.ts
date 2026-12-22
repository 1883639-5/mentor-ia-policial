// Rótulos que mudam com o concurso (docs/plano-perfis.md, Etapa 2). Sem React: o que varia vem do perfil.json.
import type { MudancasDoDossie } from '@pf/core-engine'
import type { Perfil } from '@pf/database'

export const NOME_DO_APP = 'DelogoCon'

/** "I · Gerais e Direitos" quando o perfil dá nome ao bloco; senão "Bloco I". */
export const nomeDoBloco = (p: Perfil, id: string): string => (p.blocos?.[id] ? `${id} · ${p.blocos[id]}` : `Bloco ${id}`)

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

/** Pelo Windows, porque o menu da janela instalada muda de um navegador para o outro (SPEC 4.17). */
export const DESINSTALAR = 'Para desinstalar, abra as Configurações do Windows, entre em Aplicativos e procure o DelogoCon.'
