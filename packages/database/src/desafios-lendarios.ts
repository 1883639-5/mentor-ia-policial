// SPEC 6.25 — os lendários: sem aceite; valem os registros com data e gravação dentro do prazo.
import { LENDARIOS, diaDeEstudo, medirLendario, somarDias, type Desafio, type Lendario, type Parte } from '@pf/core-engine'
import type { Banco } from './conexao'

export const idDoLendario = (l: Lendario): string => `lendario:${l.id}`

export function medirNoBanco(b: Banco, l: Lendario): { partes: Parte[]; cumprido: boolean } {
  // o que foi lançado depois do último dia não entra, mesmo com data de dentro
  const vale = (criado: string): boolean => diaDeEstudo(criado) <= l.fim
  const sessoes = (b.raw.prepare('select dia_estudo as dia, duration_min as min, coalesce(correct + wrong + blank, 0) as q, created_at as criado from study_sessions where dia_estudo between ? and ?').all(l.inicio, l.fim) as { dia: string; min: number; q: number; criado: string }[]).filter((s) => vale(s.criado))
  const minutosPorDia: Record<string, number> = {}
  for (const s of sessoes) minutosPorDia[s.dia] = (minutosPorDia[s.dia] ?? 0) + s.min
  const simulados = (b.raw.prepare('select created_at as criado from simulados where data between ? and ?').all(l.inicio, l.fim) as { criado: string }[]).filter((s) => vale(s.criado))
  return medirLendario(l, { minutosPorDia, questoes: sessoes.reduce((a, s) => a + s.q, 0), simulados: simulados.length })
}

/** O lendário no formato dos outros desafios: `alvo` e `unidade` guardam a primeira parte; a dificuldade 3 é só para caber onde os outros cabem. */
function desafioDoLendario(l: Lendario, primeira: Parte): Desafio {
  let prazoDias = 1
  while (somarDias(l.inicio, prazoDias - 1) < l.fim) prazoDias++
  return { chave: idDoLendario(l), tipo: 'lendario', lendario: l.id, nome: l.nome, texto: l.meta, porque: l.texto, dificuldade: 3, alvo: primeira.alvo, unidade: primeira.unidade, acerto: null, formato: 'ce', hora: null, prazoDias, extraMin: 0, disciplinaId: null }
}

/** Cria a linha do lendário aberto, ou do que já fechou e foi cumprido sem ninguém ter visto. */
export function criarLendarios(b: Banco, agora: string): void {
  const hoje = diaDeEstudo(agora)
  for (const l of LENDARIOS) {
    if (hoje < l.inicio || b.raw.prepare('select 1 from desafios where id = ?').get(idDoLendario(l))) continue
    const m = medirNoBanco(b, l)
    if (hoje > l.fim && !m.cumprido) continue
    b.raw
      .prepare("insert into desafios (id, vaga, semana, dados_json, status, trocou, criado_em, aceito_em, termina_em) values (?, 'lendario', ?, ?, 'aceito', 0, ?, ?, ?)")
      .run(idDoLendario(l), l.inicio, JSON.stringify(desafioDoLendario(l, m.partes[0]!)), agora, l.inicio, l.fim)
  }
}
