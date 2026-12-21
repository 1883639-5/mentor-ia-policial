// docs/plano-perfis.md, Etapa 1 — uma pasta de dados por perfil (concurso):
//   <raiz>/perfis.json            último perfil usado e os já criados
//   <raiz>/perfis/<id>/pf-mentor.db
// Cada perfil é um banco inteiro, com o próprio plano, histórico e configurações.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { diaDeEstudo } from '@pf/core-engine'
import { copiaAntesDeMigrar } from './backup'
import { converterBizusAntigos } from './bizu'
import { abrirBanco, type Banco } from './conexao'
import { medidasDoBanco, type Medidas } from './mentoria'
import { MIGRACOES, migracoesPendentes, migrar } from './migrador'
import { lerConfig, salvarConfig } from './repositorios'
import { aplicarSeed, type Edital } from './seed'
import type { SqliteBruto } from './sqlite'

/** O perfil de quem já usava o app antes de existirem perfis. */
export const PERFIL_PADRAO = 'pf-agente'
const BANCO = 'pf-mentor.db'

/** data/perfis/<id>/perfil.json */
export type Perfil = {
  id: string
  ordem: number
  instituicao: string
  sigla: string
  cargo: string
  cargoCompleto: string
  /** null enquanto o edital do concurso não entrar no app */
  banca: string | null
  /** formato padrão das questões: Certo ou Errado, ou múltipla escolha */
  formato: 'ce' | 'me'
  /** nome curto de cada bloco da prova, para os painéis */
  blocos?: Record<string, string>
  /** frase da tela Edital sobre a origem dos tópicos e das questões */
  notaDoEdital?: string
}

export type RegistroDePerfis = { ultimo: string; criados: string[] }

export const caminhoDoBanco = (raiz: string, id: string): string => join(raiz, 'perfis', id, BANCO)

export function lerRegistroDePerfis(raiz: string): RegistroDePerfis {
  try {
    const r = JSON.parse(readFileSync(join(raiz, 'perfis.json'), 'utf8')) as RegistroDePerfis
    if (typeof r.ultimo === 'string' && Array.isArray(r.criados)) return r
  } catch {
    // sem arquivo, ou estragado: reconstrói pelas pastas
  }
  const pasta = join(raiz, 'perfis')
  const criados = existsSync(pasta) ? readdirSync(pasta).filter((id) => existsSync(caminhoDoBanco(raiz, id))) : []
  return { ultimo: PERFIL_PADRAO, criados }
}

/**
 * O Coruja no Escritório foi desativado (SPEC 9.6): apaga o arquivo de status que o app gravava na raiz dos dados,
 * para o Escritório não mostrar números parados. Devolve se havia algo a apagar.
 */
export function apagarStatusDoEscritorio(raiz: string): boolean {
  let havia = false
  for (const nome of ['coruja-status.json', 'coruja-status.json.tmp']) {
    const arquivo = join(raiz, nome)
    if (!existsSync(arquivo)) continue
    rmSync(arquivo, { force: true })
    havia = true
  }
  return havia
}

function salvarRegistro(raiz: string, id: string): void {
  const { criados } = lerRegistroDePerfis(raiz)
  const registro: RegistroDePerfis = { ultimo: id, criados: criados.includes(id) ? criados : [...criados, id] }
  const final = join(raiz, 'perfis.json')
  writeFileSync(`${final}.tmp`, JSON.stringify(registro, null, 2), 'utf8')
  renameSync(`${final}.tmp`, final)
}

function conferir(caminho: string): void {
  const d = new DatabaseSync(caminho)
  try {
    const r = d.prepare('pragma integrity_check').get() as { integrity_check: string }
    if (r.integrity_check !== 'ok') throw new Error(`Cópia do banco com defeito: ${r.integrity_check}`)
  } finally {
    d.close()
  }
}

/** Estudos, simulados e revisões da Arena: o que a pessoa registrou (o resto o app recria sozinho). */
function contarRegistros(caminho: string): number {
  const d = new DatabaseSync(caminho, { readOnly: true })
  try {
    const tem = new Set((d.prepare("select name from sqlite_master where type = 'table'").all() as { name: string }[]).map((t) => t.name))
    return ['study_sessions', 'simulados', 'arena_reviews'].filter((t) => tem.has(t)).reduce((s, t) => s + (d.prepare(`select count(*) as n from ${t}`).get() as { n: number }).n, 0)
  } finally {
    d.close()
  }
}

/**
 * Leva o banco do lugar antigo (<raiz>/pf-mentor.db) para o perfil PF. A cópia é feita num arquivo ".parcial" e só
 * recebe o nome final depois de conferida; os originais nunca são apagados, vão para <raiz>/antes-de-perfis.
 * Interrompida em qualquer ponto, pode rodar de novo.
 *
 * Se o perfil PF já existe, o banco antigo reapareceu: a versão anterior do app foi aberta depois da migração e criou
 * um banco novo. Ele não é misturado ao perfil; vai para outra pasta de backup, e `registrosFora` diz quantos registros
 * da pessoa ficaram nele, para o app avisar.
 */
export function migrarDadosParaPerfis(raiz: string): { migrado: boolean; copia: string | null; registrosFora: number } {
  const antigo = join(raiz, BANCO)
  if (!existsSync(antigo)) return { migrado: false, copia: null, registrosFora: 0 }

  const destino = caminhoDoBanco(raiz, PERFIL_PADRAO)
  const migrado = !existsSync(destino)
  const registrosFora = migrado ? 0 : contarRegistros(antigo)
  if (migrado) {
    mkdirSync(dirname(destino), { recursive: true })
    const parcial = `${destino}.parcial`
    rmSync(parcial, { force: true })
    const origem = new DatabaseSync(antigo)
    try {
      // vacuum into junta num arquivo só o que está no .db e no -wal
      origem.prepare('vacuum into ?').run(parcial)
    } finally {
      origem.close()
    }
    conferir(parcial)
    renameSync(parcial, destino)
  }

  let pasta = join(raiz, 'antes-de-perfis')
  for (let n = 2; existsSync(join(pasta, BANCO)); n++) pasta = join(raiz, `antes-de-perfis-${n}`)
  mkdirSync(pasta, { recursive: true })
  // o .db vai por último: enquanto ele estiver no lugar antigo, a próxima abertura termina o serviço
  for (const sufixo of ['-wal', '-shm', '']) if (existsSync(antigo + sufixo)) renameSync(antigo + sufixo, join(pasta, BANCO + sufixo))
  return { migrado, copia: join(pasta, BANCO), registrosFora }
}

function contarDias(raw: SqliteBruto): number {
  const linhas = raw.prepare('select started_at as t from study_sessions').all() as { t: string }[]
  return new Set(linhas.map((l) => diaDeEstudo(l.t))).size
}

export type OpcoesDePerfis = {
  raiz: string
  /** edital de cada perfil disponível: perfil sem edital não abre */
  editais: Record<string, Edital>
  /** 6.21: formato padrão das questões de cada perfil (perfil.json); vai para settings ao abrir */
  formatos?: Record<string, 'ce' | 'me'>
  agora(): string
  anotar?(texto: string): void
}

export type GerenciadorDePerfis = {
  ativo(): { id: string; banco: Banco; pasta: string }
  /**
   * Abre o banco do outro perfil e só então fecha o atual; se não abrir, nada muda.
   * `antesDeFechar` encerra o que ainda usa o banco atual. Devolve false se o perfil já era o atual.
   */
  trocar(id: string, antesDeFechar?: () => Promise<void>): Promise<boolean>
  diasDeEstudo(id: string): number
  /** 6.24: o que cada concurso já criado soma para as conquistas */
  medidas(): Medidas[]
  /** O banco antigo que reapareceu nesta abertura com registros da pessoa fora do perfil PF, para o aviso. */
  bancoAntigoReaparecido(): { copia: string; registros: number } | null
  /** O PF continua direto na pasta escolhida; os outros usam uma subpasta, para um não apagar o backup do outro. */
  pastaDeBackup(base: string): string
  fechar(): void
}

export async function abrirGerenciadorDePerfis({ raiz, editais, formatos = {}, agora, anotar = () => undefined }: OpcoesDePerfis): Promise<GerenciadorDePerfis> {
  mkdirSync(raiz, { recursive: true })
  const m = migrarDadosParaPerfis(raiz)
  if (m.copia) anotar(`${m.migrado ? 'dados levados para o perfil PF' : `banco antigo encontrado de novo, com ${m.registrosFora} registro(s)`}; cópia do original em ${m.copia}`)
  const reaparecido = !m.migrado && m.copia && m.registrosFora > 0 ? { copia: m.copia, registros: m.registrosFora } : null

  async function abrir(id: string): Promise<Banco> {
    const caminho = caminhoDoBanco(raiz, id)
    mkdirSync(dirname(caminho), { recursive: true })
    const b = abrirBanco(caminho)
    try {
      const pendentes = migracoesPendentes(b.raw)
      const jaTinhaDados = pendentes.length > 0 && pendentes.length < MIGRACOES.length
      if (jaTinhaDados) anotar(`cópia antes de migrar: ${copiaAntesDeMigrar(b.raw, dirname(caminho), agora())}`)
      const aplicadas = migrar(b.raw)
      if (aplicadas.length) anotar(`migrações aplicadas (${id}): ${aplicadas.join(', ')}`)
      await aplicarSeed(b, editais[id]!)
      const convertidos = await converterBizusAntigos(b, agora())
      if (convertidos) anotar(`Bizus em Markdown convertidos em páginas (${id}): ${convertidos}`)
      const formato = formatos[id]
      if (formato && (await lerConfig(b)).formatoPadrao !== formato) await salvarConfig(b, { formatoPadrao: formato })
      return b
    } catch (e) {
      b.fechar()
      throw e
    }
  }

  const { ultimo } = lerRegistroDePerfis(raiz)
  let id = Object.hasOwn(editais, ultimo) ? ultimo : PERFIL_PADRAO
  let banco: Banco
  try {
    banco = await abrir(id)
  } catch (e) {
    if (id === PERFIL_PADRAO) throw e
    anotar(`o perfil ${id} não abriu (${(e as Error).message}); abrindo o PF`)
    id = PERFIL_PADRAO
    banco = await abrir(id)
  }
  salvarRegistro(raiz, id)

  let trocando = false
  return {
    ativo: () => ({ id, banco, pasta: dirname(caminhoDoBanco(raiz, id)) }),

    async trocar(outro, antesDeFechar) {
      if (!Object.hasOwn(editais, outro)) throw new Error('Este concurso ainda não tem edital no app.')
      if (outro === id) return false
      if (trocando) throw new Error('A troca de perfil já está em andamento.')
      trocando = true
      try {
        const novo = await abrir(outro).catch((e) => {
          throw new Error(`Não foi possível abrir este perfil; você continua no atual. (${(e as Error).message})`)
        })
        try {
          // preferências de tela acompanham a pessoa; o resto é de cada perfil
          const { tema, cor, barraRecolhida, versiculos, nome, avatar, fotoAvatar, nivelMentor, nivelMentorProximo, nivelMentorDesde, divisas } = await lerConfig(banco)
          await salvarConfig(novo, { tema, cor, barraRecolhida, versiculos, nome, avatar, fotoAvatar, nivelMentor, nivelMentorProximo, nivelMentorDesde, divisas: { ...(await lerConfig(novo)).divisas, ...divisas } })
          await antesDeFechar?.()
          salvarRegistro(raiz, outro)
        } catch (e) {
          novo.fechar()
          throw e
        }
        banco.fechar()
        banco = novo
        id = outro
        return true
      } finally {
        trocando = false
      }
    },

    diasDeEstudo(outro) {
      if (outro === id) return contarDias(banco.raw)
      const caminho = caminhoDoBanco(raiz, outro)
      if (!existsSync(caminho)) return 0
      try {
        const d = new DatabaseSync(caminho)
        try {
          return contarDias(d)
        } finally {
          d.close()
        }
      } catch {
        return 0 // banco que não abre não impede a lista de perfis
      }
    },

    medidas: () => {
      return lerRegistroDePerfis(raiz).criados.flatMap((outro) => {
        if (outro === id) return [medidasDoBanco(banco.raw)]
        const caminho = caminhoDoBanco(raiz, outro)
        if (!existsSync(caminho)) return []
        try {
          const d = new DatabaseSync(caminho, { readOnly: true })
          try {
            return [medidasDoBanco(d)]
          } finally {
            d.close()
          }
        } catch {
          return [] // banco que não abre não impede as conquistas
        }
      })
    },

    bancoAntigoReaparecido: () => reaparecido,

    pastaDeBackup: (base) => (id === PERFIL_PADRAO ? base : join(base, id)),

    fechar: () => banco.fechar()
  }
}
