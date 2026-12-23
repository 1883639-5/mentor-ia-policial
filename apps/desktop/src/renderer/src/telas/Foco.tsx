// SPEC 4.3 — cronômetro de foco (avulso na Fase 1; a meta da Fase 2 passa a abrir o bloco do dia).
import { Check, FileText, FolderOpen, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { diaDeEstudo, TIPOS_CRONOMETRO } from '@pf/core-engine'
import { pf } from '../api'
import { recursos } from '../recursos'
import { EstudoManual } from '../componentes/estudo-manual'
import { JanelaRevisoes } from '../componentes/marcar-revisoes'
import { PalavraDoCoruja } from '../componentes/palavra-do-coruja'
import { CampoReforco, SeletorTipo, useReforcosAbertos } from '../componentes/seletor-tipo'
import { destino, escolherTipo, espacoLigaRelogio, trocarMateria } from '../cronometro'
import { Botao, Cartao, Kbd, campoBase, cx, lerInteiro } from '../componentes/ui'
import { CRONOMETRO_VAZIO, decorridoMs, useEstado } from '../estado'
import { horaSP, horas, relogio } from '../formato'
import { registrosDoDia } from '../sessoes'

const RAIO = 136
const CIRC = 2 * Math.PI * RAIO

export function Foco() {
  const { crono, setCrono, disciplinas, resumo, navegar, setPreBateria, avisar, recarregar } = useEstado()
  const [agora, setAgora] = useState(Date.now())
  const [manual, setManual] = useState(false)
  // 6.4: o que acabou de ser gravado, para marcar as revisões
  const [revisar, setRevisar] = useState<Omit<Parameters<typeof JanelaRevisoes>[0], 'onFechar'> | null>(null)
  const { reforcos, reler } = useReforcosAbertos()
  const correndo = crono.correndoDesde !== null
  const comecou = crono.iniciadaEm !== null

  useEffect(() => {
    if (!correndo) return
    const t = setInterval(() => setAgora(Date.now()), 250)
    return () => clearInterval(t)
  }, [correndo])

  useEffect(() => {
    if (!crono.disciplinaId && disciplinas[0]) setCrono((c) => ({ ...c, disciplinaId: disciplinas[0]!.id }))
  }, [crono.disciplinaId, disciplinas, setCrono])

  const seg = decorridoMs(crono, agora) / 1000
  const alvo = crono.alvoMin * 60
  const fracao = alvo ? Math.min(1, seg / alvo) : 0
  const passou = seg > alvo
  const disciplina = disciplinas.find((d) => d.id === crono.disciplinaId)
  const daMateria = (reforcos ?? []).filter((r) => r.disciplinaId === crono.disciplinaId)
  const semReforco = reforcos !== null && daMateria.length === 0

  // Zerar e depois de registrar: o tempo vai embora, as escolhas ficam
  const zerado = (c: typeof crono) => ({ ...CRONOMETRO_VAZIO, disciplinaId: c.disciplinaId, alvoMin: c.alvoMin, abrirBateria: c.abrirBateria, tipo: c.tipo, reforcoId: c.reforcoId })

  const iniciarOuPausar = () => {
    const t = Date.now()
    setAgora(t)
    setCrono((c) =>
      c.correndoDesde !== null
        ? { ...c, correndoDesde: null, acumuladoMs: c.acumuladoMs + (t - c.correndoDesde) }
        : { ...c, correndoDesde: t, iniciadaEm: c.iniciadaEm ?? new Date(t).toISOString() }
    )
  }

  const concluir = async () => {
    const minutos = Math.round(decorridoMs(crono, Date.now()) / 60_000)
    if (!crono.iniciadaEm) return
    if (minutos < 1) return avisar('erro', 'Menos de 1 minuto: nada a registrar. Use "Zerar" para descartar.')
    const para = destino(crono)
    if (para === 'falta_reforco') return avisar('erro', 'Escolha o reforço antes de concluir o bloco.')
    if (para === 'bateria') {
      const reforco = crono.tipo === 'reforco' ? daMateria.find((r) => r.itemId === crono.reforcoId) : undefined
      setPreBateria({ disciplinaId: crono.disciplinaId, duracaoMin: minutos, iniciadaEm: crono.iniciadaEm, source: 'cronometro', tipo: crono.tipo, ...(crono.tipo === 'reforco' ? { metaItemId: crono.reforcoId, topicoId: reforco?.topicoId ?? null } : {}) })
      setCrono((c) => ({ ...c, correndoDesde: null, acumuladoMs: decorridoMs(c, Date.now()) }))
      navegar('bateria')
      return
    }
    const gravado = { disciplina: disciplina?.nome ?? '', disciplinaId: crono.disciplinaId, minutos, diaEstudo: diaDeEstudo(crono.iniciadaEm) }
    try {
      if (para === 'reforco') {
        const r = await pf('blocoRegistrar', { itemId: crono.reforcoId!, minutos, terminou: false, iniciadaEm: crono.iniciadaEm, source: 'cronometro' })
        avisar('ok', `${horas(minutos)} no reforço de ${disciplina?.nome ?? ''}.${r.concluido ? ' Reforço concluído.' : ` Faltam ${r.pendenteMin} min.`}`)
        setRevisar({ ...gravado, sessaoId: r.sessaoId, topicoId: daMateria.find((x) => x.itemId === crono.reforcoId)?.topicoId ?? null })
        // o próximo bloco não herda o reforço: volta ao padrão
        setCrono((c) => ({ ...CRONOMETRO_VAZIO, disciplinaId: c.disciplinaId, alvoMin: c.alvoMin }))
        reler()
      } else {
        const s = await pf('tempoRegistrar', { disciplinaId: crono.disciplinaId, duracaoMin: minutos, iniciadaEm: crono.iniciadaEm, tipo: crono.tipo })
        avisar('ok', `${horas(minutos)} de ${disciplina?.nome ?? ''} registrados.`)
        setRevisar({ ...gravado, sessaoId: s.id, topicoId: null })
        setCrono(zerado)
      }
      await recarregar()
    } catch (e) {
      // o tempo continua no cronômetro: a pessoa escolhe outro reforço ou outro tipo
      avisar('erro', (e as Error).message)
      reler()
    }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const alvoEl = e.target as HTMLElement
      if (e.code === 'Space' && espacoLigaRelogio(alvoEl as HTMLInputElement, !!document.querySelector('[role="dialog"]'))) {
        e.preventDefault()
        iniciarOuPausar()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  const sessoes = registrosDoDia(resumo?.sessoesHoje ?? [])
  const nomeArquivo = crono.arquivo?.split(/[\\/]/).pop()

  return (
    <div className="flex flex-wrap gap-6">
      <Cartao aria-label="Bloco em andamento" className="flex flex-[3_1_420px] flex-col items-center justify-center gap-[22px] rounded-xl p-8 celular:min-w-0 celular:basis-full celular:p-4">
        <div className="flex w-full max-w-[420px] flex-col items-center gap-3 text-center">
          <span className="rounded bg-fed-bg px-2.5 py-[3px] text-[11px] font-semibold text-fed-tx">Bloco avulso · alvo de {crono.alvoMin} min</span>
          {comecou ? (
            <h1 className="m-0 font-titulo text-[26px] font-extrabold tracking-[-0.4px]">{disciplina?.nome}</h1>
          ) : (
            <div className="grid w-full grid-cols-[1fr_110px] gap-3 text-left celular:grid-cols-[minmax(0,1fr)_100px]">
              <label className="flex flex-col gap-1.5 text-xs text-mu">
                Disciplina
                <select value={crono.disciplinaId} onChange={(e) => setCrono((c) => ({ ...c, ...trocarMateria(c, e.target.value, reforcos ?? []) }))} className={cx(campoBase, 'font-medium')}>
                  {disciplinas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1.5 text-xs text-mu">
                Alvo (min)
                <input type="number" min={5} max={240} value={crono.alvoMin} onChange={(e) => setCrono((c) => ({ ...c, alvoMin: Math.min(240, Math.max(1, lerInteiro(e.target.value))) }))} className={cx(campoBase, 'num font-bold')} />
              </label>
            </div>
          )}
          {disciplina && <span className="text-sm text-mu">Bloco {disciplina.bloco}</span>}
          <SeletorTipo tipos={TIPOS_CRONOMETRO} valor={crono.tipo} onChange={(t) => setCrono((c) => ({ ...c, ...escolherTipo(t, c.disciplinaId, reforcos ?? []) }))} desligados={semReforco ? ['reforco'] : []} />
          {crono.tipo === 'reforco' && daMateria.length > 0 && <CampoReforco reforcos={daMateria} valor={crono.reforcoId ?? ''} onChange={(id) => setCrono((c) => ({ ...c, reforcoId: id }))} />}
        </div>

        <div className="relative h-[300px] w-[300px] toque:aspect-square toque:h-auto toque:w-full toque:max-w-[300px]">
          <svg className="toque:h-auto toque:w-full" width="300" height="300" viewBox="0 0 300 300" role="img" aria-label={`${relogio(seg)} de ${relogio(alvo)}`}>
            <circle cx="150" cy="150" r={RAIO} fill="none" className="stroke-bd" strokeWidth="10" />
            <circle
              cx="150"
              cy="150"
              r={RAIO}
              fill="none"
              className={passou ? 'stroke-ok' : 'stroke-gold'}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - fracao)}
              transform="rotate(-90 150 150)"
              style={{ transition: 'stroke-dashoffset 250ms linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1">
            <span className="num text-[64px] font-bold tracking-[-2px]">{relogio(seg)}</span>
            <span className={cx('num text-[13px] font-medium', passou ? 'text-ok-tx' : 'text-mu')}>
              {passou ? `alvo cumprido · +${relogio(seg - alvo)}` : `de ${relogio(alvo)} · faltam ${relogio(alvo - seg)}`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5 celular:w-full celular:flex-col">
          {comecou && (
            <Botao
              variante="fantasma"
              tamanho="lg"
              onClick={() => {
                if (window.confirm('Zerar o cronômetro? O tempo não será registrado.')) setCrono(zerado)
              }}
            >
              <RotateCcw size={14} aria-hidden /> Zerar
            </Botao>
          )}
          <Botao tamanho="lg" variante={comecou ? 'secundario' : 'primario'} onClick={iniciarOuPausar} disabled={!crono.disciplinaId}>
            {correndo ? <Pause size={14} aria-hidden /> : <Play size={14} aria-hidden />}
            {correndo ? 'Pausar' : comecou ? 'Retomar' : 'Iniciar'} <Kbd className={cx('toque:hidden', !comecou && 'border-0 text-sobre-gold opacity-75')}>Espaço</Kbd>
          </Botao>
          {comecou && (
            <Botao variante="primario" tamanho="lg" onClick={() => void concluir()}>
              <Check size={15} strokeWidth={2.4} aria-hidden /> Concluir bloco
            </Botao>
          )}
        </div>
        <label className="flex items-center gap-2 text-[13px] text-mu">
          <input type="checkbox" checked={crono.abrirBateria} onChange={(e) => setCrono((c) => ({ ...c, abrirBateria: e.target.checked }))} className="h-4 w-4 accent-gold" />
          Ao concluir, abrir o registro de bateria
        </label>
      </Cartao>

      <aside className="flex flex-[2_1_280px] flex-col gap-4 celular:min-w-0 celular:basis-full">
        {recursos().abrirArquivo && (
        <Cartao className="flex flex-col gap-3 p-[18px]">
          <h2 className="m-0 font-titulo text-[15px] font-bold">Material do bloco</h2>
          {crono.arquivo ? (
            <div className="flex items-center gap-2.5">
              <FileText size={20} strokeWidth={1.8} className="shrink-0 text-mu" aria-hidden />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[13px] font-semibold" title={crono.arquivo}>
                  {nomeArquivo}
                </span>
                <span className="truncate text-xs text-mu">{crono.arquivo}</span>
              </div>
            </div>
          ) : (
            <p className="m-0 text-[13px] text-mu">Escolha o PDF que você vai estudar neste bloco para abri-lo daqui.</p>
          )}
          <div className="flex gap-2">
            {crono.arquivo && (
              <Botao className="flex-1" onClick={() => void pf('abrirArquivo', crono.arquivo!).catch((e) => avisar('erro', (e as Error).message))}>
                Abrir PDF
              </Botao>
            )}
            <Botao
              className="flex-1"
              onClick={async () => {
                try {
                  const a = await pf('escolherArquivo', 'Material do bloco')
                  if (a) setCrono((c) => ({ ...c, arquivo: a }))
                } catch (e) {
                  avisar('erro', (e as Error).message)
                }
              }}
            >
              <FolderOpen size={14} aria-hidden /> {crono.arquivo ? 'Trocar' : 'Escolher material'}
            </Botao>
          </div>
        </Cartao>
        )}

        <Cartao className="flex flex-col gap-1 p-[18px]">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="m-0 font-titulo text-[15px] font-bold">Sessão de hoje</h2>
            <Botao tamanho="sm" onClick={() => setManual(true)}>
              Lançar estudo manual
            </Botao>
          </div>
          {sessoes.length === 0 && <p className="m-0 border-t border-bd py-3 text-[13px] text-mu">Nada registrado hoje ainda.</p>}
          {sessoes.map((s) => (
            <div key={s.id} className="flex items-center gap-3 border-t border-bd py-2.5">
              <span className="num w-11 text-xs font-medium text-mu">{horaSP(s.iniciadaEm)}</span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate text-[13px] font-semibold">{s.titulo}</span>
                <span className="text-xs text-mu">
                  {s.detalhe}{s.duracaoMin ? ` · ${horas(s.duracaoMin)}` : ''}
                </span>
              </div>
              <span className="text-[11px] font-bold text-ok-tx">Feito</span>
            </div>
          ))}
        </Cartao>

        <PalavraDoCoruja registros={resumo?.sessoesHoje.length} />
      </aside>
      {manual && <EstudoManual onFechar={() => setManual(false)} onSalvo={() => setManual(false)} />}
      {revisar && <JanelaRevisoes {...revisar} onFechar={() => setRevisar(null)} />}
    </div>
  )
}
