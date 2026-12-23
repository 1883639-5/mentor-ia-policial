// Dados apagados pela própria pessoa (SPEC 6.29). Regra pura: quem chama lê a marca no servidor e sabe o que há neste aparelho.
// Falha de rede nunca é tratada como marca, nem como falta dela.
import type { SituacaoDaPessoa } from './acesso'

/** `em` em ISO, UTC, com milissegundos: é o que o servidor grava. `login`: o login também foi apagado, ou ficou. */
export type Marca = { em: string; login: 'sai' | 'fica' }
export type LeituraDaMarca = { tipo: 'resposta'; marca: Marca | null } | { tipo: 'sem-resposta' }
/** `conhecida`: a data da marca que este aparelho já atendeu. `temRegistros`: há banco desta conta aqui. */
export type CopiaDaqui = { conhecida: string | null; temRegistros: boolean }
/**
 * - `aprender`: não há registros aqui; basta lembrar a data.
 * - `apagar-daqui`: a cópia deste aparelho é de antes de apagar.
 * - `terminar`: a limpeza parou antes de apagar o login.
 */
export type DecisaoDaMarca = 'seguir' | 'aprender' | 'apagar-daqui' | 'terminar'

export function decidirMarca(leitura: LeituraDaMarca, daqui: CopiaDaqui, logado: boolean): DecisaoDaMarca {
  if (leitura.tipo === 'sem-resposta' || !leitura.marca) return 'seguir'
  const { em, login } = leitura.marca
  if (login === 'sai' && logado) return 'terminar'
  // registros feitos depois de apagar: não são mais os antigos
  if (em === daqui.conhecida) return 'seguir'
  if (daqui.temRegistros) return 'apagar-daqui'
  return logado ? 'aprender' : 'seguir'
}

/** Sem o login, a pessoa bloqueada voltaria como outra, e o app ficaria sem quem administre. */
export function loginDaMarca({ administrador, situacao }: { administrador: boolean; situacao: SituacaoDaPessoa | null }): Marca['login'] {
  return administrador || situacao === 'bloqueada' ? 'fica' : 'sai'
}

/** A data a mostrar em Acesso bloqueado: só se apagou depois do bloqueio, porque antes dele pode ter registrado de novo. */
export function apagouBloqueada(marca: Marca | null, decididoEm: string | null): string | null {
  return marca && decididoEm !== null && Date.parse(marca.em) > Date.parse(decididoEm) ? marca.em : null
}
