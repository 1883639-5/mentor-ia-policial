// O catálogo de matérias extras (desenho de 2026-12-26, seção 4): só os nomes, em data/catalogo-materias.json. Os assuntos
// prontos são os dos editais embutidos, copiados ao acrescentar; nenhum é inventado.
import { chaveDoNome } from '@pf/core-engine'
import type { Edital } from '@pf/database/web'
import { EDITAIS, PERFIS } from './perfis'

type Arquivo = { areas: { nome: string; materias: { nome: string; disciplina?: string }[] }[] }

const arquivo = Object.values(import.meta.glob('../../../data/catalogo-materias.json', { eager: true, import: 'default' }))[0] as Arquivo

export type MateriaDoCatalogo = { nome: string; noEdital: boolean; fontes: { perfil: string; sigla: string; assuntos: number }[] }
export type CatalogoVisao = { nome: string; materias: MateriaDoCatalogo[] }[]

const assuntosDe = (perfil: string, disciplina: string | undefined) => EDITAIS[perfil]?.topicos.filter((t) => t.disciplina === disciplina) ?? []

/** `edital`: o do concurso aberto. A matéria está nele pelo id ou pelo nome. */
export function lerCatalogo(edital: Edital): CatalogoVisao {
  const doEdital = edital.disciplinas
  const ids = new Set(doEdital.map((d) => d.id))
  const nomes = new Set(doEdital.map((d) => chaveDoNome(d.nome)))
  return arquivo.areas.map((area) => ({
    nome: area.nome,
    materias: area.materias.map(({ nome, disciplina }) => ({
      nome,
      noEdital: (!!disciplina && ids.has(disciplina)) || nomes.has(chaveDoNome(nome)),
      fontes: PERFIS.flatMap((p) => {
        const assuntos = assuntosDe(p.id, disciplina).length
        return assuntos ? [{ perfil: p.id, sigla: p.sigla, assuntos }] : []
      })
    }))
  }))
}

/**
 * Recusa o nome que o edital aberto cobre com outro ("Direito Penal" na PF, que o chama de "Direito Penal e Processual
 * Penal"). O de nome igual fica para o banco, que responde "já está no edital".
 */
export function exigirForaDoEdital(edital: Edital, nome: string): void {
  const chave = chaveDoNome(nome)
  if (edital.disciplinas.some((d) => chaveDoNome(d.nome) === chave)) return
  const igual = lerCatalogo(edital)
    .flatMap((a) => a.materias)
    .find((m) => m.noEdital && chaveDoNome(m.nome) === chave)
  if (igual) throw new Error(`${igual.nome} já está no seu edital.`)
}

/** Só o título e a lei seca: incidência, fonte e pré-requisitos são do edital de origem. */
export function assuntosDaFonte(nome: string, perfil: string): { titulo: string; leiSeca: boolean }[] {
  const materia = arquivo.areas.flatMap((a) => a.materias).find((m) => chaveDoNome(m.nome) === chaveDoNome(nome))
  const assuntos = assuntosDe(perfil, materia?.disciplina)
  if (!assuntos.length) throw new Error(`Não há assuntos prontos de ${nome} nesse edital.`)
  return assuntos.map((t) => ({ titulo: t.titulo, leiSeca: t.leiSeca ?? false }))
}
