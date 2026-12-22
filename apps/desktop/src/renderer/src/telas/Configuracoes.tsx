// SPEC 4.1 e 11 — pastas, régua, tempo disponível, tema e backup.
import { MENTORES, NIVEIS_MENTOR, paraIndice, paraOrdemDaTela, regrasDoReforco } from '@pf/core-engine'
import { Check, FolderOpen, LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { pf } from '../api'
import { recursos } from '../recursos'
import { Mentor } from '../componentes/mentor'
import { Botao, Cartao, Segmentado, Titulo, campoBase, cx, lerInteiro } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, horas } from '../formato'
import { DIAS_SEMANA } from './Onboarding'

function quando(iso: string): string {
  if (!iso) return 'nunca'
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

const CORES = [
  { v: 'amarelo', r: 'Amarelo queimado' },
  { v: 'azul', r: 'Azul escuro' }
] as const

/** Miniatura da interface: os atributos fazem os tokens da outra cor valerem só aqui dentro. */
function Miniatura({ cor, tema }: { cor: 'amarelo' | 'azul'; tema: 'escuro' | 'claro' }) {
  return (
    <span data-cor={cor} data-tema={tema} aria-hidden className="grid h-[104px] grid-cols-[20px_1fr] bg-bg">
      <span className="border-r border-bd bg-sf pt-3.5">
        <span className="block h-3 bg-gold" />
      </span>
      <span className="m-3 flex items-center gap-4 bg-sf px-4">
        <span className="flex flex-1 flex-col gap-2">
          <span className="h-1.5 w-4/5 bg-tx" />
          <span className="h-1.5 w-1/2 bg-mu" />
        </span>
        <svg viewBox="0 0 260 130" className="w-[72px] fill-gold">
          <polygon points="4,126 130,56 256,126 256,98 130,28 4,98" />
        </svg>
      </span>
    </span>
  )
}

const EXPRESSAO_DO_NIVEL = { facil: 'satisfeito', medio: 'neutro', dificil: 'cobrando' } as const

/** SPEC 4.14 e 6.23: o nível vale a partir do domingo seguinte. */
function EscolhaDoMentor({ semanaMin }: { semanaMin: number }) {
  const { config, avisar, recarregar } = useEstado()
  if (!config) return null
  const escolhido = config.nivelMentorProximo || config.nivelMentor
  const escolher = (n: (typeof NIVEIS_MENTOR)[number]) =>
    void pf('mentorEscolher', n)
      .then(() => recarregar())
      .catch((e: Error) => avisar('erro', e.message))
  const linhas: [string, (n: (typeof NIVEIS_MENTOR)[number]) => string][] = [
    ['Reforço abre', (n) => ({ facil: 'Só quando o acerto fica bem abaixo da régua', medio: 'Sempre que o acerto fica abaixo da régua', dificil: 'Também quando você passa raspando' })[n]],
    ['Questões por reforço', (n) => `${regrasDoReforco(n).leve.questoes} a ${regrasDoReforco(n).intenso.questoes}`],
    ['Prazo do reforço', (n) => `${regrasDoReforco(n).intenso.horas} a ${regrasDoReforco(n).leve.horas} h`],
    ['Tempo somado à sua semana', (n) => (MENTORES[n].extraMin ? `Até ${horas(MENTORES[n].extraMin)}` : 'Nenhum')],
    ...(semanaMin ? [[`Numa semana de ${horas(semanaMin)}`, (n) => `${horas(semanaMin + MENTORES[n].extraMin)} no máximo`] as [string, (n: (typeof NIVEIS_MENTOR)[number]) => string]] : [])
  ]
  return (
    <Cartao aria-label="Nível de mentoria" className="flex flex-col gap-4 p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="m-0 font-titulo text-lg">Mentor</h2>
        <span className="text-sm text-mu">
          {config.nivelMentorProximo ? `Hoje: ${MENTORES[config.nivelMentor].nome}. ${MENTORES[config.nivelMentorProximo].nome} começa em ${dataBR(config.nivelMentorDesde)}.` : 'A troca vale a partir do domingo seguinte.'}
        </span>
      </div>
      <div role="radiogroup" aria-label="Nível de mentoria" className="grid grid-cols-3 gap-4">
        {NIVEIS_MENTOR.map((n) => {
          const on = n === escolhido
          return (
            <button key={n} type="button" role="radio" aria-checked={on} onClick={() => escolher(n)} className={cx('flex cursor-pointer flex-col overflow-hidden border-2 bg-sf p-0 text-left text-tx', on ? 'border-gold' : 'border-bd hover:border-bd2')}>
              <span className="quadro-corpo h-[220px] justify-center">
                <span className="w-[140px]">
                  <Mentor nivel={n} expressao={EXPRESSAO_DO_NIVEL[n]} corte="corpo" />
                </span>
              </span>
              <span className={cx('flex flex-col px-5 py-4', on && 'bg-gold text-sobre-gold')}>
                <strong className="text-xl leading-tight font-semibold uppercase">{MENTORES[n].nome}</strong>
                <span className="text-sm">{MENTORES[n].nomeEspecie}</span>
                <span className={cx('text-sm', !on && 'text-mu')}>{MENTORES[n].tom}</span>
              </span>
            </button>
          )
        })}
      </div>
      <table className="w-full table-fixed border-collapse text-left text-sm">
        <caption className="sr-only">O que muda em cada nível</caption>
        <thead>
          <tr>
            <td />
            {NIVEIS_MENTOR.map((n) => (
              <th key={n} scope="col" className={cx('px-3 py-2 font-semibold', n === escolhido ? 'bg-sf2' : 'text-mu')}>
                {MENTORES[n].nome}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map(([r, f]) => (
            <tr key={r}>
              <th scope="row" className="border-t border-bd py-2.5 pr-3 align-top font-normal text-mu">
                {r}
              </th>
              {NIVEIS_MENTOR.map((n) => (
                <td key={n} className={cx('border-t border-bd px-3 py-2.5 align-top', n === escolhido && 'bg-sf2 font-semibold')}>
                  {f(n)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="m-0 text-[13px] text-mu">As horas do mentor aparecem separadas das suas e não contam como atraso. Em Modo Atraso, ele não soma nada.</p>
    </Cartao>
  )
}

/** Quem entrou, na web. No Windows não há conta. */
function CartaoConta({ nome, email }: { nome: string; email: string }) {
  const { avisar } = useEstado()
  const [saindo, setSaindo] = useState(false)
  const [falta, setFalta] = useState(false)
  const sair = (mesmoAssim: boolean) => {
    setSaindo(true)
    // dando certo, o app fecha e esta tela some
    void pf('contaSair', mesmoAssim)
      .then(({ saiu }) => {
        setFalta(!saiu)
        setSaindo(saiu)
      })
      .catch((e: unknown) => {
        avisar('erro', (e as Error).message)
        setSaindo(false)
      })
  }
  return (
    <Cartao aria-labelledby="titulo-conta" className="flex flex-col gap-4 p-5">
      <h2 id="titulo-conta" className="m-0 font-titulo text-base font-bold">
        Conta
      </h2>
      <p className="m-0 [overflow-wrap:anywhere]">
        <b className="block text-base font-semibold">{nome}</b>
        <span className="text-mu">{email}</span>
      </p>
      <p role="status" className="m-0 text-[13px] text-mu">
        {falta
          ? 'Ainda falta enviar para a nuvem. Se sair agora, os seus registros ficam neste computador e sobem na próxima vez que você entrar aqui com esta conta.'
          : 'Ao sair, os seus registros saem deste computador e voltam da nuvem quando você entrar de novo com esta conta.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Botao disabled={saindo} onClick={() => sair(false)}>
          <LogOut size={14} aria-hidden /> Sair
        </Botao>
        {falta && (
          <Botao variante="fantasma" disabled={saindo} onClick={() => sair(true)}>
            Sair mesmo assim
          </Botao>
        )}
      </div>
    </Cartao>
  )
}

export function Configuracoes() {
  const { config, salvarConfig, avisar, recarregar } = useEstado()
  const [minutos, setMinutos] = useState<number[] | null>(null)
  const [backupando, setBackupando] = useState(false)

  useEffect(() => {
    void pf('disponibilidadeLer')
      .then(setMinutos)
      .catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  if (!config) return null
  const { conta } = recursos()

  const pasta = async (chave: 'pastaMateriais' | 'pastaBackup' | 'pastaFlashcards' | 'pastaExportacao', titulo: string) => {
    try {
      const p = await pf('escolherPasta', titulo)
      if (p) await salvarConfig({ [chave]: p })
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  const salvarMinutos = async () => {
    if (!minutos) return
    try {
      await pf('disponibilidadeSalvar', minutos)
      await recarregar()
      avisar('ok', 'Tempo disponível atualizado.')
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  return (
    <>
      <Titulo>Configurações</Titulo>

      <Cartao className="flex flex-wrap gap-x-10 gap-y-5 p-6">
        <h2 className="m-0 w-full font-titulo text-lg">Aparência</h2>
        <div className="flex min-w-[420px] flex-[2] flex-col gap-1.5">
          <span id="rotulo-cor" className="text-xs text-mu">
            Cor da interface
          </span>
          <div role="group" aria-labelledby="rotulo-cor" className="grid grid-cols-2 gap-3">
            {CORES.map((c) => {
              const on = config.cor === c.v
              return (
                <button key={c.v} type="button" aria-pressed={on} onClick={() => void salvarConfig({ cor: c.v })} className={cx('flex cursor-pointer flex-col overflow-hidden rounded border bg-transparent p-0 text-left text-tx transition-colors', on ? 'border-gold-tx ring-1 ring-gold-tx' : 'border-bd2 hover:border-mu')}>
                  <Miniatura cor={c.v} tema={config.tema} />
                  <span className="flex h-11 items-center justify-between px-3.5 text-sm font-semibold">
                    {c.r}
                    {on && <Check size={16} className="text-gold-tx" aria-hidden />}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
        <div className="flex min-w-[240px] flex-1 flex-col gap-3">
          <Segmentado
            rotulo="Tema"
            valor={config.tema}
            onChange={(t) => void salvarConfig({ tema: t })}
            opcoes={[
              { v: 'escuro', r: 'Escuro' },
              { v: 'claro', r: 'Claro' }
            ]}
          />
          <p className="m-0 text-[13px] leading-normal text-mu">Cada cor funciona nos dois temas. A troca vale na hora, para todo o app e para todos os concursos.</p>
          <Segmentado
            rotulo="Versículos no cronômetro"
            valor={config.versiculos ? 'ligado' : 'desligado'}
            onChange={(v) => void salvarConfig({ versiculos: v === 'ligado' })}
            opcoes={[
              { v: 'ligado', r: 'Ligado' },
              { v: 'desligado', r: 'Desligado' }
            ]}
          />
          <p className="m-0 text-[13px] leading-normal text-mu">Desligado, o Coruja fica só com as frases.</p>
        </div>
      </Cartao>

      <EscolhaDoMentor semanaMin={(minutos ?? []).reduce((a, b) => a + b, 0)} />

      <div className="grid grid-cols-2 items-start gap-4">
        {/* na web, a conta fica onde o Windows tem Pastas e Backup */}
        {conta && <CartaoConta {...conta} />}

        {recursos().pastas && (
        <Cartao className="flex flex-col gap-5 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Pastas</h2>
          {(
            [
              ['pastaMateriais', 'Pasta de materiais'],
              ['pastaBackup', 'Pasta de backup'],
              ['pastaFlashcards', 'Pasta dos flashcards (CSV)'],
              ['pastaExportacao', 'Pasta dos PDFs exportados']
            ] as const
          ).map(([k, rot]) => (
            <div key={k} className="flex flex-col gap-1.5">
              <span className="text-xs text-mu">{rot}</span>
              <div className="flex items-center gap-2">
                <span className={cx('num flex h-9 min-w-0 flex-1 items-center truncate rounded-md border border-bd bg-sf2 px-3 text-[13px]', !config[k] && 'text-mu')} title={config[k]}>
                  {config[k] || (k === 'pastaFlashcards' ? 'A - EXTRA\\Flashcards, dentro dos materiais' : 'Nenhuma pasta escolhida')}
                </span>
                <Botao onClick={() => void pasta(k, rot)}>
                  <FolderOpen size={14} aria-hidden /> Trocar
                </Botao>
              </div>
            </div>
          ))}
        </Cartao>
        )}

        {recursos().pastas && (
        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Backup</h2>
          <p className="m-0 text-sm">
            <span className="text-mu">Último backup:</span> <span className="num">{quando(config.ultimoBackupEm)}</span>
          </p>
          <p className="m-0 text-xs text-mu">Feito ao abrir o app quando o último tem mais de 24 h. As {config.backupsMantidos} cópias mais recentes ficam guardadas.</p>
          <Botao
            className="self-start"
            disabled={backupando}
            onClick={async () => {
              setBackupando(true)
              try {
                const r = await pf('backupAgora')
                await recarregar()
                avisar('ok', `Backup criado em ${r.arquivo}.`)
              } catch (e) {
                avisar('erro', (e as Error).message)
              } finally {
                setBackupando(false)
              }
            }}
          >
            Fazer backup agora
          </Botao>
        </Cartao>
        )}

        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Réguas</h2>
          <label className="flex flex-col gap-2 text-xs text-mu">
            Régua de Certo ou Errado (aproveitamento líquido)
            <div className="flex items-center gap-4">
              <input type="range" min={40} max={85} step={5} value={Math.round(config.regua * 100)} onChange={(e) => void salvarConfig({ regua: +e.target.value / 100 })} className="flex-1 accent-gold" />
              <span className="num w-16 text-right text-xl font-bold text-gold-tx">{Math.round(config.regua * 100)}%</span>
            </div>
          </label>
          {/* SPEC 6.21: régua própria da múltipla escolha (acerto = certas ÷ total) */}
          <label className="flex flex-col gap-2 text-xs text-mu">
            Régua da múltipla escolha (acerto)
            <div className="flex items-center gap-4">
              <input type="range" min={40} max={85} step={5} value={Math.round(config.reguaMe * 100)} onChange={(e) => void salvarConfig({ reguaMe: +e.target.value / 100 })} className="flex-1 accent-gold" />
              <span className="num w-16 text-right text-xl font-bold text-gold-tx">{Math.round(config.reguaMe * 100)}%</span>
            </div>
            <span className="leading-[1.45]">
              Cada bateria usa a régua do seu formato: o reforço, o falso domínio (régua + 10) e as faixas da avaliação. Na múltipla escolha o erro não desconta.
            </span>
          </label>
        </Cartao>

        <Cartao className="flex flex-col gap-4 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Mentoria</h2>
          <label className="flex flex-col gap-1.5 text-xs text-mu">
            Fechar a primeira passada pelo edital até
            <input
              type="date"
              className={cx(campoBase, 'num w-[180px]')}
              defaultValue={config.fimPrimeiraPassada}
              onBlur={(e) => e.target.value && e.target.value !== config.fimPrimeiraPassada && void salvarConfig({ fimPrimeiraPassada: e.target.value })}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs text-mu">
            Seu contexto (o Coruja leva em conta no tom)
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Ex.: trabalho de dia e estudo à noite e no fim de semana."
              className={cx(campoBase, 'h-auto resize-y py-2 leading-normal')}
              defaultValue={config.contextoPessoal}
              onBlur={(e) => e.target.value !== config.contextoPessoal && void salvarConfig({ contextoPessoal: e.target.value })}
            />
          </label>
        </Cartao>

        <Cartao className="flex flex-col gap-2.5 p-5">
          <h2 className="m-0 font-titulo text-base font-bold">Tempo disponível por dia</h2>
          {minutos &&
            paraOrdemDaTela(DIAS_SEMANA).map((nome, i) => (
              <label key={nome} className="flex items-center gap-2.5 text-sm">
                <span className="flex-1">{nome}</span>
                <input
                  type="number"
                  min={0}
                  max={1440}
                  step={15}
                  value={paraOrdemDaTela(minutos)[i]}
                  onChange={(e) => setMinutos((m) => paraIndice(paraOrdemDaTela(m!).map((x, j) => (j === i ? Math.min(1440, lerInteiro(e.target.value)) : x))))}
                  className="num h-8 w-20 rounded-md border border-bd bg-sf2 px-2 text-right text-sm font-bold text-tx"
                />
                <span className="w-6 text-xs text-mu">min</span>
              </label>
            ))}
          <div className="flex items-center justify-between border-t border-bd pt-2.5">
            <span className="num text-sm font-bold text-gold-tx">{horas((minutos ?? []).reduce((a, b) => a + b, 0))} por semana</span>
            <Botao variante="primario" tamanho="sm" onClick={() => void salvarMinutos()}>
              Salvar tempo
            </Botao>
          </div>
        </Cartao>
      </div>
    </>
  )
}
