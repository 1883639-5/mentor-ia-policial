// O que todo banco de concurso precisa ao abrir ou ao trocar, no Windows e na web. Sem node:*.
import { aplicarDossie, diaDeEstudo } from '@pf/core-engine'
import type { Banco } from './banco'
import { converterBizusAntigos } from './bizu'
import { lerDossieGuardado } from './dossie'
import { migrar } from './migrador'
import { lerConfig, salvarConfig } from './repositorios'
import { aplicarSeed, type Edital } from './seed'
import type { SqliteBruto } from './sqlite'

/** O concurso que abre quando ainda não há um último usado. */
export const PERFIL_PADRAO = 'pf-agente'

/** Deixa o banco pronto para uso: migrações, edital com o dossiê importado (6.26), Bizus antigos e o formato padrão das questões (6.21). */
export async function prepararBanco(b: Banco, { edital, formato, agora }: { edital: Edital; formato?: 'ce' | 'me'; agora: string }): Promise<{ migracoes: string[]; bizusConvertidos: number }> {
  const migracoes = migrar(b.raw)
  await aplicarSeed(b, aplicarDossie(edital, lerDossieGuardado(b)?.dossie ?? null))
  const bizusConvertidos = await converterBizusAntigos(b, agora)
  if (formato && (await lerConfig(b)).formatoPadrao !== formato) await salvarConfig(b, { formatoPadrao: formato })
  return { migracoes, bizusConvertidos }
}

export function contarDias(raw: SqliteBruto): number {
  const linhas = raw.prepare('select started_at as t from study_sessions').all() as { t: string }[]
  return new Set(linhas.map((l) => diaDeEstudo(l.t))).size
}

/** As preferências de tela acompanham a pessoa; o resto é de cada concurso. */
export async function copiarPreferencias(de: Banco, para: Banco): Promise<void> {
  const { tema, cor, barraRecolhida, versiculos, nome, avatar, fotoAvatar, nivelMentor, nivelMentorProximo, nivelMentorDesde, divisas } = await lerConfig(de)
  await salvarConfig(para, { tema, cor, barraRecolhida, versiculos, nome, avatar, fotoAvatar, nivelMentor, nivelMentorProximo, nivelMentorDesde, divisas: { ...(await lerConfig(para)).divisas, ...divisas } })
}
