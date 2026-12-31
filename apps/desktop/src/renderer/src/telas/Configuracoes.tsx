// SPEC 4.1 e 11 — pastas, régua, tempo disponível, tema e backup.
import { MENTORES, NIVEIS_MENTOR, regrasDoReforco, type NivelMentor } from '@pf/core-engine'
import { Check, FolderOpen, LogOut } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { EstadoDaNuvem, PreviaDaTroca, Tempo } from '../../../shared/canais'
import { pf } from '../api'
import { recursos } from '../recursos'
import { AjustesDaArena } from '../componentes/baralho/ajustes-da-arena'
import { ICONES_DA_NUVEM, useNuvem } from '../componentes/aviso-nuvem'
import { CartaoBackupEmArquivo } from '../componentes/backup-em-arquivo'
import { CartaoInstalar } from '../componentes/instalacao'
import { Modal } from '../componentes/modal'
import { dataDaCopia, depoisDe, situacaoDaNuvem, voltaDaCopia } from '../nuvem-textos'
import { usePerfis } from '../perfil'
import { QuadroDaAgenda } from '../componentes/agenda-google'
import { Mentor } from '../componentes/mentor'
import { TempoDisponivel } from '../componentes/tempo-disponivel'
import { TrocaMarcada, TrocarMentor } from '../componentes/trocar-mentor'
import { Botao, Cartao, Segmentado, Titulo, campoBase, cx, lerInteiro } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, horas } from '../formato'
import { erroDoTempo, tempoParaEnviar } from '../horarios'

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

/** SPEC 4.14 e 6.23: a troca vale agora ou quando o planejamento atual terminar. */
function EscolhaDoMentor({ semanaMin }: { semanaMin: number }) {
  const { config, avisar, recarregar } = useEstado()
  const [troca, setTroca] = useState<{ para: NivelMentor; previa: PreviaDaTroca } | null>(null)
  if (!config) return null
  const escolhido = config.nivelMentorProximo || config.nivelMentor
  const escolher = async (n: NivelMentor) => {
    if (n === config.nivelMentor && !config.nivelMentorProximo) return
    try {
      const previa = n === config.nivelMentor ? null : await pf('mentorPrevia', n)
      if (previa?.fim) return setTroca({ para: n, previa })
      // o atual desfaz a troca marcada; sem planejamento em andamento, não há o que esperar
      await pf('mentorEscolher', n, 'agora')
      await recarregar()
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }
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
        {config.nivelMentorProximo ? (
          <TrocaMarcada atual={config.nivelMentor} proximo={config.nivelMentorProximo} desde={config.nivelMentorDesde} onDesfazer={() => void escolher(config.nivelMentor)} />
        ) : (
          <span className="text-sm text-mu">Hoje: {MENTORES[config.nivelMentor].nome}. Ao escolher outro, você diz quando ele começa.</span>
        )}
      </div>
      <div role="radiogroup" aria-label="Nível de mentoria" className="grid grid-cols-3 gap-4 celular:gap-2">
        {NIVEIS_MENTOR.map((n) => {
          const on = n === escolhido
          return (
            <button key={n} type="button" role="radio" aria-checked={on} onClick={() => void escolher(n)} className={cx('flex cursor-pointer flex-col overflow-hidden border-2 bg-sf p-0 text-left text-tx', on ? 'border-gold' : 'border-bd hover:border-bd2')}>
              <span className="quadro-corpo h-[220px] justify-center">
                <span className="w-[140px]">
                  <Mentor nivel={n} expressao={EXPRESSAO_DO_NIVEL[n]} corte="corpo" />
                </span>
              </span>
              <span className={cx('flex flex-col px-5 py-4 celular:px-2', on && 'bg-gold text-sobre-gold')}>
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
      {troca && <TrocarMentor de={config.nivelMentor} para={troca.para} previa={troca.previa} onFechar={() => setTroca(null)} />}
    </Cartao>
  )
}

/** A situação da nuvem, no cartão Conta (SPEC 6.28; prévia nuvem, 5a e 5b). */
function SituacaoNaNuvem({ estado, agora }: { estado: EstadoDaNuvem; agora: string }) {
  const { avisar } = useEstado()
  const [tentando, setTentando] = useState(false)
  const { icone, titulo, detalhe, ruim, tentar } = situacaoDaNuvem(estado, agora)
  const Icone = ICONES_DA_NUVEM[icone]
  const tentarAgora = () => {
    setTentando(true)
    void pf('nuvemEnviar')
      .catch((e: unknown) => avisar('erro', (e as Error).message))
      .finally(() => setTentando(false))
  }
  return (
    <>
      <p className={cx('num m-0 flex items-start gap-2.5 rounded border px-3.5 py-3', ruim ? 'border-al bg-al-bg' : 'border-bd bg-sf2')}>
        <Icone size={18} strokeWidth={1.8} className={cx('mt-0.5 shrink-0', ruim ? 'text-al-tx' : 'text-gold-tx')} aria-hidden />
        <span>
          <b className={cx('block font-semibold', ruim && 'text-al-tx')}>{titulo}</b>
          {detalhe && <span className={cx('block text-[13px]', ruim ? 'text-tx' : 'text-mu')}>{detalhe}</span>}
        </span>
      </p>
      {tentar && (
        <Botao tamanho="sm" className="self-start" disabled={tentando} onClick={tentarAgora}>
          Tentar agora
        </Botao>
      )}
    </>
  )
}

/** O lado que não ficou valendo na última escolha (prévia nuvem, 5c e 5d). */
function CopiaGuardada({ guardada, concurso, daPessoa }: { guardada: NonNullable<EstadoDaNuvem['guardada']>; concurso: string; daPessoa: boolean }) {
  const { avisar } = useEstado()
  const [confirmando, setConfirmando] = useState(false)
  const [trocando, setTrocando] = useState(false)
  const ate = dataDaCopia(guardada.alteradoEm)
  const volta = voltaDaCopia(concurso, daPessoa)
  const voltar = () => {
    setTrocando(true)
    // dando certo, o app fecha, abre de novo e avisa
    void pf('nuvemVoltarCopia').catch((e: unknown) => {
      avisar('erro', (e as Error).message)
      setTrocando(false)
      setConfirmando(false)
    })
  }
  return (
    <div className="num flex flex-col gap-1.5 border-t border-bd pt-3.5">
      <h3 className="m-0 text-sm font-bold">Cópia guardada</h3>
      <p className="m-0 text-[13px]">
        O lado que não ficou valendo em {dataDaCopia(guardada.guardadaEm).dia}: <b>{guardada.nome}</b>, até {ate.dia}, às {ate.hora}.
      </p>
      <p className="m-0 text-[13px] text-mu">Vale só para {concurso}. A próxima escolha substitui esta cópia.</p>
      <Botao tamanho="sm" className="mt-1 self-start" onClick={() => setConfirmando(true)}>
        Voltar a esta cópia
      </Botao>
      {confirmando && (
        <Modal titulo="Voltar a esta cópia?" largura={560} onFechar={() => !trocando && setConfirmando(false)}>
          <p className="m-0">
            {volta.antes}{' '}
            <b>
              {guardada.nome}, {ate.dia} às {ate.hora}
            </b>
            .{volta.depois} O que você tem agora vira a cópia guardada, e dá para desfazer.
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao disabled={trocando} onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao variante="primario" disabled={trocando} onClick={voltar}>
              Voltar a esta cópia
            </Botao>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** Quem entrou, na web. No Windows não há conta. */
function CartaoConta({ nome, email, privacidade }: { nome: string; email: string; privacidade: ReactNode }) {
  const { avisar } = useEstado()
  const { atual } = usePerfis()
  const nuvem = useNuvem()
  const agora = new Date().toISOString()
  const [saindo, setSaindo] = useState(false)
  const [naoEnviou, setNaoEnviou] = useState(false)
  /** o baralho que ainda não está na conta (6.36) */
  const [aviso, setAviso] = useState<string | undefined>()
  const botaoSair = useRef<HTMLButtonElement | null>(null)
  // o botão estava desativado quando a janela abriu: ela não sabe para onde devolver o foco
  const desistir = () => {
    setNaoEnviou(false)
    setTimeout(() => botaoSair.current?.focus())
  }
  const sair = (mesmoAssim: boolean) => {
    setNaoEnviou(false)
    setSaindo(true)
    // dando certo, o app fecha e esta tela some
    void pf('contaSair', mesmoAssim)
      .then(({ saiu, aviso }) => {
        setSaindo(saiu)
        setNaoEnviou(!saiu)
        setAviso(aviso)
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
      {nuvem && <SituacaoNaNuvem estado={nuvem} agora={agora} />}
      {nuvem?.guardada && <CopiaGuardada guardada={nuvem.guardada} concurso={`${atual.sigla} · ${atual.cargo}`} daPessoa={atual.daPessoa ?? false} />}
      <p className="m-0 text-[13px] text-mu">Ao sair, os seus registros são apagados deste aparelho e continuam na nuvem. Eles voltam quando você entrar com esta conta.</p>
      <Botao
        className="self-start"
        disabled={saindo}
        onClick={(e) => {
          botaoSair.current = e.currentTarget
          sair(false)
        }}
      >
        <LogOut size={14} aria-hidden /> {saindo ? 'Enviando antes de sair…' : 'Sair'}
      </Botao>
      <span role="status" className="sr-only">
        {saindo ? 'Enviando antes de sair…' : ''}
      </span>
      {naoEnviou && (
        <Modal titulo="Ainda falta enviar" largura={560} onFechar={desistir}>
          <p className="m-0">{aviso ?? <>Não consegui enviar para a nuvem o que você fez{depoisDe(nuvem?.salvoEm ?? null, agora)}.</>}</p>
          <p className="m-0 text-mu">
            {aviso
              ? 'Saindo mesmo assim, o que não subiu fica neste aparelho. Em aparelho emprestado, é melhor esperar o envio terminar.'
              : 'Se sair agora, os seus registros ficam neste aparelho e sobem na próxima vez que você entrar aqui com esta conta. Em aparelho emprestado, é melhor esperar a internet.'}
          </p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={desistir}>Cancelar</Botao>
            <Botao onClick={() => sair(true)}>Sair mesmo assim</Botao>
            <Botao variante="primario" onClick={() => sair(false)}>
              Tentar de novo
            </Botao>
          </div>
        </Modal>
      )}
      {privacidade}
    </Cartao>
  )
}

const ID_TEMPO = 'tempo-disponivel'

/**
 * 6.31: o quadro do tempo disponível. Salvar vale na hora; o que não couber mais nas faixas é avisado, e nada é
 * refeito sem a pessoa pedir.
 */
function TempoNaSemana({ tempo, onChange }: { tempo: Tempo; onChange(t: Tempo): void }) {
  const { avisar, recarregar } = useEstado()
  /** depois de salvar com horários fixos: quantos blocos ficaram sem hora */
  const [semHorario, setSemHorario] = useState<number | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [refeito, setRefeito] = useState(false)

  useEffect(() => {
    if (!confirmando) return
    const t = setTimeout(() => setConfirmando(false), 5000)
    return () => clearTimeout(t)
  }, [confirmando])

  const mudar = (t: Tempo) => {
    onChange(t)
    setSemHorario(null)
    setRefeito(false)
  }
  const salvar = async () => {
    try {
      const r = await pf('tempoSalvar', tempoParaEnviar(tempo))
      // o banco é quem sabe os minutos que ficaram: a tela volta a mostrar o que foi gravado
      onChange(await pf('tempoLer'))
      await recarregar()
      if (!tempo.ativo) return avisar('ok', 'Tempo disponível atualizado.')
      setSemHorario(r.semHorario)
      setRefeito(false)
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }
  const refazer = () => {
    if (!confirmando) return setConfirmando(true)
    setConfirmando(false)
    void pf('metaRegerar')
      .then(async () => {
        await recarregar()
        setSemHorario(0)
        setRefeito(true)
      })
      .catch((e) => avisar('erro', (e as Error).message))
  }

  return (
    <Cartao id={ID_TEMPO} tabIndex={-1} aria-labelledby="titulo-tempo" className="flex flex-col gap-3 p-5">
      <h2 id="titulo-tempo" className="m-0 font-titulo text-base font-bold">
        Tempo disponível
      </h2>
      <TempoDisponivel valor={tempo} onChange={mudar} />
      {tempo.ativo && <p className="m-0 text-[13px] leading-normal text-mu">As horas aparecem nos planejamentos Por dia. No Ciclo, só a soma é usada.</p>}
      <div className="flex justify-end">
        <Botao variante="primario" tamanho="sm" disabled={!!erroDoTempo(tempo)} onClick={() => void salvar()}>
          Salvar tempo
        </Botao>
      </div>
      <div role="status" className="flex flex-wrap items-center justify-end gap-3 text-right text-[13px] font-semibold text-gold-tx empty:hidden">
        {semHorario !== null && (
          <span>{refeito ? 'Cronograma refeito.' : 'Horários atualizados. De hoje em diante, os blocos já estão nas horas novas.'}</span>
        )}
        {!!semHorario && (
          <>
            <span className="num">{semHorario === 1 ? '1 bloco ficou sem horário.' : `${semHorario} blocos ficaram sem horário.`}</span>
            <Botao tamanho="sm" variante={confirmando ? 'perigo' : 'secundario'} onClick={refazer}>
              {confirmando ? 'Confirmar: refazer pendentes' : 'Refazer cronograma'}
            </Botao>
          </>
        )}
      </div>
    </Cartao>
  )
}

export function Configuracoes({ privacidade }: { privacidade?: ReactNode }) {
  const { config, salvarConfig, avisar, recarregar } = useEstado()
  const [backupando, setBackupando] = useState(false)
  const [tempo, setTempo] = useState<Tempo | null>(null)

  useEffect(() => {
    void pf('tempoLer')
      .then(setTempo)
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

  return (
    <>
      <Titulo>Configurações</Titulo>

      <Cartao className="flex flex-wrap gap-x-10 gap-y-5 p-6">
        <h2 className="m-0 w-full font-titulo text-lg">Aparência</h2>
        <div className="flex min-w-[420px] flex-[2] flex-col gap-1.5 celular:min-w-0 celular:basis-full">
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

      <EscolhaDoMentor semanaMin={(tempo?.minutos ?? []).reduce((a, b) => a + b, 0)} />

      <div className="grid grid-cols-2 items-start gap-4 celular:grid-cols-1">
        {/* na web, a conta fica onde o Windows tem Pastas e Backup */}
        {conta && (
          <div className="flex min-w-0 flex-col gap-4">
            <CartaoConta {...conta} privacidade={privacidade} />
            {recursos().backupEmArquivo && <CartaoBackupEmArquivo />}
            <CartaoInstalar />
          </div>
        )}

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
                <span className={cx('num flex h-[38px] min-w-0 flex-1 items-center truncate rounded-md border border-bd bg-sf2 px-3 text-[13px]', !config[k] && 'text-mu')} title={config[k]}>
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

        {recursos().baralhoAnki && <AjustesDaArena />}
      </div>

      {tempo && <TempoNaSemana tempo={tempo} onChange={setTempo} />}
      {recursos().agenda && <QuadroDaAgenda aoEscolherHorarios={() => document.getElementById(ID_TEMPO)?.focus()} />}
    </>
  )
}
