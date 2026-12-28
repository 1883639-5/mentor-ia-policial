// SPEC 6.28 — o que a barra do topo e o cartão Conta dizem da nuvem (prévia nuvem, 1a a 1e e 5a a 6a). Sem React.
import type { EstadoDaNuvem } from '../../shared/canais'
import { dataBR, hojeISO, horaSP, quandoFoi } from './formato'

export type IconeDaNuvem = 'salvo' | 'subindo' | 'sem'

/** "14h32" se foi hoje; null se foi em outro dia. */
function horaDeHoje(iso: string, agora: string): string | null {
  const quando = quandoFoi(iso, agora)
  return quando.startsWith('hoje') ? quando.slice('hoje, às '.length) : null
}

/** " depois das 14h32": o que vem depois do último envio confirmado. Vazio se nunca houve um. */
export function depoisDe(salvoEm: string | null, agora: string): string {
  if (!salvoEm) return ''
  const hora = horaDeHoje(salvoEm, agora)
  return hora ? ` depois das ${hora}` : ` depois de ${quandoFoi(salvoEm, agora)}`
}

/** Para a cópia guardada, que mostra o dia mesmo quando é o de hoje. */
/** O que a janela "Voltar a esta cópia?" diz antes e depois da data. A cópia de um concurso da pessoa pode ser de outro, que ela excluiu (6.34). */
export const voltaDaCopia = (concurso: string, daPessoa: boolean): { antes: string; depois: string } =>
  daPessoa
    ? { antes: `No lugar de ${concurso}, volta o que estava guardado em`, depois: ' Se era de um concurso que você excluiu, é ele que volta.' }
    : { antes: `${concurso} volta a ficar como estava em`, depois: '' }

export const dataDaCopia = (iso: string): { dia: string; hora: string } => ({ dia: dataBR(hojeISO(new Date(iso))).slice(0, 5), hora: horaSP(iso).replace(':', 'h') })

export type AvisoDaNuvem = { icone: IconeDaNuvem; rotulo: string; frase: string; ruim: boolean }

export function avisoDaNuvem({ fase, salvoEm }: EstadoDaNuvem, agora: string): AvisoDaNuvem {
  switch (fase) {
    case 'salvo': {
      if (!salvoEm) return { icone: 'salvo', rotulo: 'Salvo', frase: 'Tudo salvo na nuvem', ruim: false }
      const hora = horaDeHoje(salvoEm, agora)
      // de outro dia, só a hora pareceria de hoje
      return hora
        ? { icone: 'salvo', rotulo: `Salvo às ${hora}`, frase: `Tudo salvo na nuvem às ${hora}`, ruim: false }
        : { icone: 'salvo', rotulo: 'Salvo', frase: `Tudo salvo na nuvem ${quandoFoi(salvoEm, agora)}`, ruim: false }
    }
    case 'falta':
      return { icone: 'subindo', rotulo: 'Falta enviar', frase: 'O que você acabou de fazer sobe em poucos minutos', ruim: false }
    case 'enviando':
      return { icone: 'subindo', rotulo: 'Enviando…', frase: 'Enviando para a nuvem', ruim: false }
    case 'offline':
      return { icone: 'sem', rotulo: 'Sem internet', frase: `Sem internet: o que você fez${depoisDe(salvoEm, agora)} está só neste aparelho`, ruim: true }
    case 'recusado':
      return { icone: 'sem', rotulo: 'Não enviou', frase: 'A nuvem não aceitou o envio. O app tenta de novo sozinho', ruim: true }
  }
}

export type SituacaoDaNuvem = { icone: IconeDaNuvem; titulo: string; detalhe: string; ruim: boolean; tentar: boolean }

const comMaiuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

export function situacaoDaNuvem({ fase, salvoEm }: EstadoDaNuvem, agora: string): SituacaoDaNuvem {
  switch (fase) {
    case 'salvo':
      return { icone: 'salvo', titulo: 'Tudo salvo na nuvem', detalhe: salvoEm ? comMaiuscula(quandoFoi(salvoEm, agora)) : '', ruim: false, tentar: false }
    case 'falta':
      return { icone: 'subindo', titulo: 'Falta enviar', detalhe: 'O que você acabou de fazer sobe em poucos minutos.', ruim: false, tentar: true }
    case 'enviando':
      return { icone: 'subindo', titulo: 'Enviando para a nuvem…', detalhe: salvoEm ? `Última vez: ${quandoFoi(salvoEm, agora)}` : '', ruim: false, tentar: false }
    case 'offline':
      return {
        icone: 'sem',
        titulo: 'Sem internet',
        detalhe: `O que você fez${depoisDe(salvoEm, agora)} está só neste aparelho. Sobe sozinho quando a internet voltar.`,
        ruim: true,
        tentar: true
      }
    case 'recusado':
      return {
        icone: 'sem',
        titulo: 'A nuvem não aceitou o envio',
        detalhe: `O que você fez${depoisDe(salvoEm, agora)} está só neste aparelho. O app tenta de novo sozinho.`,
        ruim: true,
        tentar: true
      }
  }
}
