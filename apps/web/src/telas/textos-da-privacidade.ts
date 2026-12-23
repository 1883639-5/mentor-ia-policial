// O que as telas da privacidade dizem (SPEC 6.29; prévia privacidade). Sem React, para os testes.
import type { QuemApaga } from '../acesso/controle'

const REGISTROS = 'Os seus registros de todos os concursos, na nuvem e neste aparelho'

/** O que a janela "Apagar meus dados?" lista. */
export const oQueSome: Record<QuemApaga, { some: string[]; fica: string | null; nota: string | null }> = {
  comum: {
    some: [REGISTROS, 'O seu cadastro (nome e e-mail) e o login no app'],
    fica: null,
    nota: 'Para voltar a usar, você entra de novo e espera a liberação, começando do zero.'
  },
  bloqueada: { some: [REGISTROS], fica: 'O seu nome, o seu e-mail e o bloqueio. Apagar os registros não libera o acesso.', nota: null },
  admin: { some: [REGISTROS], fica: 'O seu login e a administração do app. As outras pessoas não são afetadas.', nota: null }
}

export const confirma = (digitado: string): boolean => digitado.trim().toUpperCase() === 'APAGAR'

/** "22/12/2026" */
export const diaDe = (iso: string): string =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso))
