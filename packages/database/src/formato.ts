// SPEC 6.21 — formato de questão nas consultas.

/** Pontos de uma sessão em SQL: C na múltipla escolha, C − E no Certo ou Errado. `a` é o apelido da tabela study_sessions. */
export const pontosSql = (a = 's'): string => `(case when ${a}.formato = 'me' then ${a}.correct else ${a}.correct - ${a}.wrong end)`
