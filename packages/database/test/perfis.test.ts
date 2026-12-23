// docs/plano-perfis.md, Etapa 1 — uma pasta de dados por perfil: migração dos dados antigos e troca de perfil.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import edital from './edital-teste.json'
import {
  abrirBanco,
  abrirGerenciadorDePerfis,
  aplicarSeed,
  caminhoDoBanco,
  lerConfig,
  lerRegistroDePerfis,
  migrar,
  migrarDadosParaPerfis,
  registrarBateria,
  salvarConfig,
  type Banco,
  type Edital,
  type GerenciadorDePerfis,
  type Perfil
} from '../src/index'

const AGORA = '2026-12-14T13:00:00.000Z'
const E = edital as Edital
const EDITAIS = { 'pf-agente': E, prf: E }

let raiz: string
let gerenciador: GerenciadorDePerfis | null = null
const abertos: DatabaseSync[] = []

beforeEach(() => {
  raiz = mkdtempSync(join(tmpdir(), 'pf-perfis-'))
})
afterEach(() => {
  gerenciador?.fechar()
  gerenciador = null
  for (const d of abertos.splice(0)) d.close()
  rmSync(raiz, { recursive: true, force: true })
})

const bateria = (b: Banco, certas: number, em = AGORA) =>
  registrarBateria(
    b,
    { disciplinaId: 'portugues', certas, erradas: 0, brancos: 0, revisouAntes: false, gabarito: 'ao_final', causas: {}, duracaoMin: 30, source: 'manual', iniciadaEm: em },
    em
  )

const baterias = (b: Banco): number[] => (b.raw.prepare('select correct as c from study_sessions order by correct').all() as { c: number }[]).map((r) => r.c)

/** Banco no lugar antigo (raiz/pf-mentor.db), com os dados ainda no WAL, como fica depois de o app ser encerrado à força. */
async function criarDadosAntigos(certas = 17): Promise<void> {
  const origem = join(raiz, 'origem')
  mkdirSync(origem)
  const b = abrirBanco(join(origem, 'pf-mentor.db'))
  migrar(b.raw)
  await aplicarSeed(b, E)
  await bateria(b, certas)
  // copia com o banco ainda aberto: o -wal não foi descarregado no .db
  for (const sufixo of ['', '-wal', '-shm']) writeFileSync(join(raiz, `pf-mentor.db${sufixo}`), readFileSync(join(origem, `pf-mentor.db${sufixo}`)))
  b.fechar()
  rmSync(origem, { recursive: true })
}

function certasEm(caminho: string): number[] {
  const d = new DatabaseSync(caminho)
  abertos.push(d)
  return (d.prepare('select correct as c from study_sessions order by correct').all() as { c: number }[]).map((r) => r.c)
}

const destino = () => caminhoDoBanco(raiz, 'pf-agente')

describe('migração dos dados antigos para o perfil PF', () => {
  it('leva o banco, com o que estava no WAL, para perfis/pf-agente', async () => {
    await criarDadosAntigos(17)
    const r = migrarDadosParaPerfis(raiz)
    expect(r.migrado).toBe(true)
    expect(certasEm(destino())).toEqual([17])
    for (const sufixo of ['', '-wal', '-shm']) expect(existsSync(join(raiz, `pf-mentor.db${sufixo}`)), sufixo).toBe(false)
  })

  it('guarda os arquivos originais como backup em antes-de-perfis', async () => {
    await criarDadosAntigos(17)
    const r = migrarDadosParaPerfis(raiz)
    expect(r.copia).toBe(join(raiz, 'antes-de-perfis', 'pf-mentor.db'))
    expect(certasEm(r.copia!)).toEqual([17])
  })

  it('sem banco antigo não faz nada', () => {
    expect(migrarDadosParaPerfis(raiz)).toEqual({ migrado: false, copia: null, registrosFora: 0 })
    expect(readdirSync(raiz)).toEqual([])
  })

  it('rodar de novo não muda nada', async () => {
    await criarDadosAntigos(17)
    migrarDadosParaPerfis(raiz)
    expect(migrarDadosParaPerfis(raiz)).toEqual({ migrado: false, copia: null, registrosFora: 0 })
    expect(certasEm(destino())).toEqual([17])
  })

  it('retoma uma migração interrompida no meio da cópia', async () => {
    await criarDadosAntigos(17)
    mkdirSync(join(raiz, 'perfis', 'pf-agente'), { recursive: true })
    writeFileSync(`${destino()}.parcial`, 'cópia pela metade')
    migrarDadosParaPerfis(raiz)
    expect(certasEm(destino())).toEqual([17])
    expect(existsSync(`${destino()}.parcial`)).toBe(false)
  })

  it('se o banco antigo não puder ser lido, falha sem mexer nele', () => {
    writeFileSync(join(raiz, 'pf-mentor.db'), 'isto não é um banco sqlite, é um arquivo estragado de teste')
    expect(() => migrarDadosParaPerfis(raiz)).toThrow()
    expect(readFileSync(join(raiz, 'pf-mentor.db'), 'utf8')).toContain('arquivo estragado')
    expect(existsSync(destino())).toBe(false)
  })

  it('nunca sobrescreve o perfil: um banco antigo que reapareça vai para outra pasta de backup', async () => {
    await criarDadosAntigos(17)
    migrarDadosParaPerfis(raiz)
    await criarDadosAntigos(5) // a versão anterior do app rodou de novo
    const r = migrarDadosParaPerfis(raiz)
    expect(r.migrado).toBe(false)
    expect(certasEm(destino())).toEqual([17])
    expect(r.copia).toBe(join(raiz, 'antes-de-perfis-2', 'pf-mentor.db'))
    expect(certasEm(r.copia!)).toEqual([5])
    expect(certasEm(join(raiz, 'antes-de-perfis', 'pf-mentor.db'))).toEqual([17])
    expect(r.registrosFora).toBe(1)
  })

  it('banco antigo que reaparece vazio não conta registros', async () => {
    await criarDadosAntigos(17)
    migrarDadosParaPerfis(raiz)
    const b = abrirBanco(join(raiz, 'pf-mentor.db')) // a versão anterior só abriu, sem registrar nada
    migrar(b.raw)
    await aplicarSeed(b, E)
    b.fechar()
    expect(migrarDadosParaPerfis(raiz).registrosFora).toBe(0)
  })

  it('o gerenciador informa os registros que ficaram fora do perfil', async () => {
    await criarDadosAntigos(17)
    migrarDadosParaPerfis(raiz)
    await criarDadosAntigos(5)
    gerenciador = await abrirGerenciadorDePerfis({ raiz, editais: EDITAIS, agora: () => AGORA })
    expect(gerenciador.bancoAntigoReaparecido()).toEqual({ copia: join(raiz, 'antes-de-perfis-2', 'pf-mentor.db'), registros: 1 })
  })

  it('na migração normal não há aviso de banco antigo', async () => {
    await criarDadosAntigos(17)
    gerenciador = await abrirGerenciadorDePerfis({ raiz, editais: EDITAIS, agora: () => AGORA })
    expect(gerenciador.bancoAntigoReaparecido()).toBeNull()
  })
})

describe('troca de perfil', () => {
  const abrir = async (editais: Record<string, Edital> = EDITAIS) => (gerenciador = await abrirGerenciadorDePerfis({ raiz, editais, agora: () => AGORA }))

  it('abre o PF na primeira vez e grava o registro', async () => {
    const g = await abrir()
    expect(g.ativo().id).toBe('pf-agente')
    expect(lerRegistroDePerfis(raiz)).toEqual({ ultimo: 'pf-agente', criados: ['pf-agente'] })
    expect(existsSync(destino())).toBe(true)
  })

  it('cada perfil tem o próprio histórico, e voltar não perde nada', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    expect(await g.trocar('prf')).toBe(true)
    expect(g.ativo().id).toBe('prf')
    expect(baterias(g.ativo().banco)).toEqual([])
    await bateria(g.ativo().banco, 5)
    await g.trocar('pf-agente')
    expect(baterias(g.ativo().banco)).toEqual([17])
    await g.trocar('prf')
    expect(baterias(g.ativo().banco)).toEqual([5])
    expect(lerRegistroDePerfis(raiz)).toEqual({ ultimo: 'prf', criados: ['pf-agente', 'prf'] })
  })

  it('o perfil novo começa sem o primeiro uso feito e herda só o tema, a cor e a barra', async () => {
    const g = await abrir()
    await salvarConfig(g.ativo().banco, { tema: 'claro', cor: 'azul', barraRecolhida: true, onboardingConcluido: true, pastaBackup: 'X:\\backup', regua: 0.7 })
    await g.trocar('prf')
    const cfg = await lerConfig(g.ativo().banco)
    expect(cfg).toMatchObject({ tema: 'claro', cor: 'azul', barraRecolhida: true, onboardingConcluido: false, pastaBackup: '', regua: 0.6 })
  })

  it('versículos ligados por padrão; desligados num concurso, continuam desligados no outro', async () => {
    const g = await abrir()
    expect((await lerConfig(g.ativo().banco)).versiculos).toBe(true)
    await salvarConfig(g.ativo().banco, { versiculos: false })
    await g.trocar('prf')
    expect((await lerConfig(g.ativo().banco)).versiculos).toBe(false)
  })

  it('abre de novo no último perfil usado', async () => {
    const g = await abrir()
    await g.trocar('prf')
    g.fechar()
    expect((await abrir()).ativo().id).toBe('prf')
  })

  it('volta para o PF se o último perfil não tiver mais edital ou o registro estiver estragado', async () => {
    const g = await abrir()
    await g.trocar('prf')
    g.fechar()
    expect((await abrir({ 'pf-agente': E })).ativo().id).toBe('pf-agente')
    gerenciador!.fechar()
    writeFileSync(join(raiz, 'perfis.json'), '{ estragado')
    expect((await abrir()).ativo().id).toBe('pf-agente')
    expect(lerRegistroDePerfis(raiz).criados.sort()).toEqual(['pf-agente', 'prf'])
  })

  it('se o banco do último perfil usado não abrir na inicialização, cai no PF', async () => {
    const g = await abrir()
    await g.trocar('prf')
    g.fechar()
    writeFileSync(caminhoDoBanco(raiz, 'prf'), 'isto não é um banco sqlite, é um arquivo estragado de teste')
    for (const s of ['-wal', '-shm']) rmSync(caminhoDoBanco(raiz, 'prf') + s, { force: true })
    expect((await abrir()).ativo().id).toBe('pf-agente')
  })

  it('escolher o perfil atual não faz nada', async () => {
    const g = await abrir()
    const antes = g.ativo().banco
    expect(await g.trocar('pf-agente')).toBe(false)
    expect(g.ativo().banco).toBe(antes)
  })

  it('recusa um concurso sem edital e continua no atual', async () => {
    const g = await abrir()
    await expect(g.trocar('pmpr-cadete')).rejects.toThrow('ainda não tem edital')
    await expect(g.trocar('../fora')).rejects.toThrow('ainda não tem edital')
    expect(g.ativo().id).toBe('pf-agente')
    expect(await lerConfig(g.ativo().banco)).toBeTruthy()
  })

  it('se o banco do outro perfil não abrir, o atual continua aberto e nada é encerrado', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 17)
    mkdirSync(join(raiz, 'perfis', 'prf'), { recursive: true })
    writeFileSync(caminhoDoBanco(raiz, 'prf'), 'isto não é um banco sqlite, é um arquivo estragado de teste')
    let encerrou = false
    await expect(g.trocar('prf', async () => void (encerrou = true))).rejects.toThrow()
    expect(encerrou).toBe(false)
    expect(g.ativo().id).toBe('pf-agente')
    expect(baterias(g.ativo().banco)).toEqual([17])
    expect(lerRegistroDePerfis(raiz).ultimo).toBe('pf-agente')
  })

  it('encerra o que usa o banco atual antes de fechá-lo', async () => {
    const g = await abrir()
    const atual = g.ativo().banco
    let abertoNaHora = false
    await g.trocar('prf', async () => void (abertoNaHora = atual.raw.isOpen))
    expect(abertoNaHora).toBe(true)
    expect(atual.raw.isOpen).toBe(false)
  })

  it('conta os dias de estudo de cada perfil, no fuso de São Paulo', async () => {
    const g = await abrir()
    await bateria(g.ativo().banco, 1, '2026-12-10T13:00:00.000Z')
    await bateria(g.ativo().banco, 2, '2026-12-11T02:00:00.000Z') // ainda é dia 10 em São Paulo
    await bateria(g.ativo().banco, 3, '2026-12-12T13:00:00.000Z')
    expect(g.diasDeEstudo('pf-agente')).toBe(2)
    expect(g.diasDeEstudo('prf')).toBe(0)
    await g.trocar('prf')
    expect(g.diasDeEstudo('pf-agente')).toBe(2)
  })

  it('a pasta de backup de um perfil novo não se mistura com a do PF', async () => {
    const g = await abrir()
    expect(g.pastaDeBackup('X:\\backup')).toBe('X:\\backup')
    await g.trocar('prf')
    expect(g.pastaDeBackup('X:\\backup')).toBe(join('X:\\backup', 'prf'))
  })
})

describe('perfis embutidos (data/perfis)', () => {
  const pasta = join(import.meta.dirname, '../../../data/perfis')

  it('cada pasta tem perfil.json com o mesmo id, formato válido e brasão', () => {
    const ids = readdirSync(pasta)
    expect(ids.sort()).toEqual(['pcpr-delegado', 'pf-agente', 'pmpr-cadete', 'prf'])
    for (const id of ids) {
      const p = JSON.parse(readFileSync(join(pasta, id, 'perfil.json'), 'utf8')) as Perfil
      expect(p.id).toBe(id)
      for (const campo of ['instituicao', 'sigla', 'cargo', 'cargoCompleto'] as const) expect(p[campo], `${id}.${campo}`).toBeTruthy()
      expect(['ce', 'me']).toContain(p.formato)
      expect(existsSync(join(pasta, id, 'brasao.png')), `${id}/brasao.png`).toBe(true)
    }
  })

  // o brasão aparece com no máximo 112 px de altura e desce pela rede na web
  it('nenhum brasão passa de 400 KB', () => {
    for (const id of readdirSync(pasta)) expect(statSync(join(pasta, id, 'brasao.png')).size, id).toBeLessThanOrEqual(400 * 1024)
  })

  // Etapa 5: o conteúdo de cada perfil vem do edital oficial.
  const comEdital = readdirSync(pasta).filter((id) => existsSync(join(pasta, id, 'edital.json')))
  it('todos os perfis têm edital', () => {
    expect(comEdital.sort()).toEqual(['pcpr-delegado', 'pf-agente', 'pmpr-cadete', 'prf'])
  })

  for (const id of comEdital) {
    const ed = (): Edital => JSON.parse(readFileSync(join(pasta, id, 'edital.json'), 'utf8')) as Edital
    const perfil = (): Perfil => JSON.parse(readFileSync(join(pasta, id, 'perfil.json'), 'utf8')) as Perfil

    it(`${id}: blocos, disciplinas e tópicos fecham entre si`, () => {
      const e = ed()
      expect(e.blocos.reduce((s, b) => s + b.itens, 0)).toBe(e.itensProva)
      for (const b of e.blocos) expect(e.disciplinas.filter((d) => d.bloco === b.id).reduce((s, d) => s + d.itensEstimados, 0), `bloco ${b.id}`).toBe(b.itens)
      const disc = new Set(e.disciplinas.map((d) => d.id))
      expect(disc.size).toBe(e.disciplinas.length)
      expect(new Set(e.topicos.map((t) => t.id)).size).toBe(e.topicos.length)
      for (const t of e.topicos) {
        expect(disc.has(t.disciplina), t.id).toBe(true)
        expect(t.titulo.trim(), t.id).toBeTruthy()
      }
      for (const d of e.disciplinas) expect(e.topicos.some((t) => t.disciplina === d.id), d.id).toBe(true)
      expect(e.duracaoMin).toBeGreaterThan(0)
    })

    // SPEC 6.26: a incidência só entra pelo dossiê importado
    it(`${id}: o edital não traz incidência nem cita dossiê`, () => {
      expect(ed().topicos.filter((t) => 'incidencia' in t || 'incidenciaFonte' in t).map((t) => t.id)).toEqual([])
      expect(JSON.stringify(ed())).not.toMatch(/dossi/i)
    })

    it(`${id}: o perfil tem banca e nomeia cada bloco do edital`, () => {
      const p = perfil()
      expect(p.banca).toBeTruthy()
      for (const b of ed().blocos) expect(p.blocos?.[b.id], `bloco ${b.id}`).toBeTruthy()
    })

    it(`${id}: o seed grava o edital num banco novo`, async () => {
      const e = ed()
      const b = abrirBanco(':memory:')
      try {
        migrar(b.raw)
        await aplicarSeed(b, e)
        const n = (sql: string): number => (b.raw.prepare(sql).get() as { n: number }).n
        expect(n('select count(*) n from topics')).toBe(e.topicos.length)
        expect(n('select count(*) n from disciplines')).toBe(e.disciplinas.length)
        expect(n('select count(*) n from blocks')).toBe(e.blocos.length)
      } finally {
        b.raw.close()
      }
    })
  }
})
