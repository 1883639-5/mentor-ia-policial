// SPEC 5 — edital como dado: blocos, disciplinas e níveis. Tópicos entram quando o edital oficial for transcrito.
import { ChevronDown, ChevronRight, Lightbulb } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Bloco, DisciplinaEdital, Incidencia, TopicoEdital } from '../../../shared/canais'
import { pf } from '../api'
import { EditorBizu } from '../componentes/bizu'
import { Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { formatarPct } from '../formato'
import { LegendaNiveis, SeletorNivel } from './Onboarding'

// SPEC 6.10 — conclusão por tópico e Bizu (4.8). Prévia da Fase 3 aprovada.
function Marca({ on, nome }: { on: boolean; nome: string }) {
  return (
    <span className={cx('rounded px-1.5 py-0.5 text-[10px] font-semibold', on ? 'bg-ok-bg text-ok-tx' : 'bg-neutro-bg text-mu')}>
      {nome}
      <span className="sr-only">{on ? ' feito' : ' pendente'}</span>
    </span>
  )
}

const NOMES_INC: Record<Incidencia, string> = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }
type Filtro = 'todos' | 'cobrados' | 'naoVistos'

/** Incidência: o que os dossiês mostram, com o ajuste do usuário por cima (SPEC 6.18). */
function origemIncidencia(t: TopicoEdital): string {
  if (t.incidenciaUsuario) return `Você${t.incidenciaDossie ? ` · era ${NOMES_INC[t.incidenciaDossie].toLowerCase()}` : ''}`
  if (!t.incidenciaDossie) return 'sem dado do dossiê'
  return (t.incidenciaFonte ?? 'Dossiê').split(':')[0]!
}

function SeletorIncidencia({ t, onMudar }: { t: TopicoEdital; onMudar(n: Incidencia | null): void }) {
  return (
    <div role="group" aria-label={`Incidência de ${t.titulo}`} className="flex overflow-hidden rounded-md border border-bd text-[11.5px] font-semibold">
      {(['alta', 'media', 'baixa'] as const).map((n) => {
        const on = t.incidencia === n
        return (
          <button
            key={n}
            type="button"
            aria-pressed={on}
            title={on && t.incidenciaUsuario ? 'Clique para voltar ao valor do dossiê' : `Marcar como ${NOMES_INC[n].toLowerCase()}`}
            onClick={() => onMudar(on && t.incidenciaUsuario ? null : n)}
            className={cx('h-[26px] min-w-[44px] cursor-pointer border-0 px-1.5', on ? (n === 'alta' ? 'bg-gold-bg text-gold-tx' : 'bg-neutro-bg text-tx') : 'bg-transparent text-mu hover:text-tx')}
          >
            {NOMES_INC[n]}
          </button>
        )
      })}
    </div>
  )
}

function Conclusao() {
  const { versaoMotor, avisar } = useEstado()
  const [lista, setLista] = useState<DisciplinaEdital[]>([])
  const [abertas, setAbertas] = useState<Set<string>>(new Set())
  const [bizu, setBizu] = useState<{ topico: TopicoEdital; disciplina: string } | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('todos')
  const ler = useCallback(() => pf('editalProgresso').then(setLista).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void ler(), [ler, versaoMotor])

  const todos = lista.flatMap((d) => d.topicos)
  const conta = (n: Incidencia) => todos.filter((t) => t.incidencia === n).length
  const ajustados = todos.filter((t) => t.incidenciaUsuario).length
  const visivel = (t: TopicoEdital) => (filtro === 'cobrados' ? t.incidencia === 'alta' : filtro === 'naoVistos' ? !t.estudo : true)
  const mudarIncidencia = (t: TopicoEdital, n: Incidencia | null) =>
    void pf('incidenciaDefinir', t.id, n)
      .then(() => (avisar('ok', n ? `Incidência de “${t.titulo}” ajustada para ${NOMES_INC[n].toLowerCase()}. O Mentor passa a usar a sua.` : 'Voltou ao valor do dossiê.'), ler()))
      .catch((e: Error) => avisar('erro', e.message))

  const alternar = (id: string) =>
    setAbertas((a) => {
      const n = new Set(a)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filtro de tópicos" className="flex gap-0.5 rounded-lg border border-bd bg-sf p-[3px]">
          {(
            [
              { v: 'todos', r: 'Todos' },
              { v: 'cobrados', r: 'Mais cobrados' },
              { v: 'naoVistos', r: 'Não vistos' }
            ] as const
          ).map((o) => (
            <button key={o.v} type="button" aria-pressed={filtro === o.v} onClick={() => setFiltro(o.v)} className={cx('h-8 cursor-pointer rounded-md border-0 px-3 text-[13px] font-semibold', filtro === o.v ? 'bg-gold-bg text-gold-tx' : 'bg-transparent text-mu hover:text-tx')}>
              {o.r}
            </button>
          ))}
        </div>
        <div className="num flex flex-wrap gap-x-4 gap-y-1 text-xs text-mu">
          <span><strong className="text-gold-tx">ALTA</strong> {conta('alta')} tópicos</span>
          <span><strong className="text-tx">MÉDIA</strong> {conta('media')}</span>
          <span><strong className="text-tx">BAIXA</strong> {conta('baixa')}</span>
          <span><strong className="text-tx">AJUSTADOS POR VOCÊ</strong> {ajustados}</span>
        </div>
      </div>
      <p className="m-0 max-w-[820px] text-xs leading-normal text-mu">Clique em Alta, Média ou Baixa para corrigir: o seu ajuste prevalece sobre o dossiê e muda a ordem que o Mentor usa. Tópicos sem dado do dossiê entram como média.</p>
    <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] items-start gap-4">
      <Cartao className="flex flex-col overflow-hidden">
        {lista.map((d) => {
          const aberta = abertas.has(d.id)
          const Seta = aberta ? ChevronDown : ChevronRight
          const dif = d.nivelDeclarado !== null && d.nivelEfetivo !== null && d.nivelDeclarado !== d.nivelEfetivo
          return (
            <div key={d.id} className="border-b border-bd last:border-b-0">
              <button
                type="button"
                aria-expanded={aberta}
                onClick={() => alternar(d.id)}
                className={cx('flex w-full cursor-pointer items-center gap-3 border-0 px-4 py-3 text-left text-tx', aberta ? 'bg-bg' : 'bg-transparent hover:bg-bg')}
              >
                <Seta size={14} className="flex-none text-mu" aria-hidden />
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm">{d.nome}</strong>
                    <span className={cx('rounded-full px-2 py-0.5 text-[11px] font-semibold', dif ? 'bg-al-bg text-al-tx' : 'bg-neutro-bg text-tx')}>
                      {dif ? `nível ${d.nivelEfetivo} · declarado ${d.nivelDeclarado}` : `nível ${d.nivelEfetivo ?? d.nivelDeclarado ?? '—'}`}
                    </span>
                  </div>
                  <div className="h-[5px] rounded-full bg-neutro-bg" aria-hidden>
                    <div className="h-[5px] rounded-full bg-fed" style={{ width: `${(d.pct ?? 0) * 100}%` }} />
                  </div>
                </div>
                <span className={cx('w-[96px] text-right text-[13px]', d.pct === null ? 'text-mu' : 'num font-bold')}>{d.pct === null ? 'sem tópicos' : formatarPct(d.pct)}</span>
              </button>
              {aberta && (
                <div className="flex flex-col px-4 pt-1 pb-3 pl-10">
                  {d.topicos.length === 0 && <p className="m-0 py-2 text-[13px] text-mu">Os tópicos entram quando o edital oficial for transcrito e revisado.</p>}
                  {d.topicos.filter(visivel).length === 0 && d.topicos.length > 0 && <p className="m-0 py-2 text-[13px] text-mu">Nenhum tópico neste filtro.</p>}
                  {d.topicos.filter(visivel).map((t) => (
                    <div key={t.id} className={cx('flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-md px-2.5 py-2', bizu?.topico.id === t.id && 'bg-gold-bg')}>
                      <span className="flex min-w-[240px] flex-1 flex-col">
                        <span className="text-sm">{t.titulo}</span>
                        <span className="text-[11px] text-mu">{origemIncidencia(t)}</span>
                      </span>
                      <SeletorIncidencia t={t} onMudar={(n) => mudarIncidencia(t, n)} />
                      <span className="flex gap-1">
                        <Marca on={t.estudo} nome="Estudo" />
                        <Marca on={t.bateria} nome="Bateria" />
                        <Marca on={t.revisao} nome="Revisão" />
                      </span>
                      <span className="num w-[52px] text-right text-xs font-bold">{formatarPct(t.pct)}</span>
                      <button
                        type="button"
                        aria-label={`Bizu do tópico ${t.titulo}`}
                        onClick={() => setBizu({ topico: t, disciplina: d.nome })}
                        className={cx('flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent', t.temBizu ? 'text-gold-tx' : 'text-mu hover:text-tx')}
                      >
                        <Lightbulb size={15} aria-hidden />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </Cartao>

      <Cartao aria-label="Bizu" className="flex flex-col gap-3 p-[18px]">
        {bizu ? (
          <>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="m-0 font-titulo text-[17px] font-bold">Bizu · {bizu.topico.titulo}</h2>
              <span className="text-xs text-mu">{bizu.disciplina} · aparece nos reforços deste tópico</span>
            </div>
            <EditorBizu alvo={{ topicoId: bizu.topico.id }} onSalvo={() => void ler()} />
          </>
        ) : (
          <p className="m-0 text-sm leading-normal text-mu">Abra uma disciplina e toque na lâmpada de um tópico para escrever o Bizu: a regra, a pegadinha ou a ordem que você quer lembrar.</p>
        )}
      </Cartao>
    </div>
    </div>
  )
}

export function Edital() {
  const { disciplinas, config, avisar, recarregar } = useEstado()
  const [blocos, setBlocos] = useState<Bloco[]>([])

  useEffect(() => {
    void pf('editalLer')
      .then((e) => setBlocos(e.blocos))
      .catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  const mudarNivel = async (id: string, n: number) => {
    try {
      await pf('niveisSalvar', { [id]: n })
      await recarregar()
    } catch (e) {
      avisar('erro', (e as Error).message)
    }
  }

  return (
    <>
      <Titulo sobre={`EDITAL · VERSÃO ${(config?.editalVersao ?? '').toUpperCase()}`}>Edital</Titulo>
      <p className="m-0 max-w-[760px] text-sm text-mu">
        Tópico: 40% quando a Teoria ou o Mapeamento está feito, 40% com uma bateria de 10 itens ou mais, 20% com a Revisão. A disciplina é a média dos tópicos.
      </p>
      <Conclusao />
      <h2 className="m-0 mt-2 font-titulo text-lg font-bold">Blocos e níveis</h2>
      <p className="m-0 max-w-[760px] text-sm text-mu">Tópicos do edital de Agente de 2025. As questões por disciplina são as da prova de 2025, aproximadas pelos dossiês estratégicos de cada disciplina.</p>
      {blocos.map((b) => {
        const ds = disciplinas.filter((d) => d.bloco === b.id)
        return (
          <Cartao key={b.id} className="flex flex-col px-5 pt-4 pb-2">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-base font-bold">Bloco {b.id}</h2>
              <span className="num text-xs text-mu">{b.itens} itens</span>
            </div>
            <LegendaNiveis />
            <table className="placar w-full text-sm">
              <thead>
                <tr className="text-xs text-mu">
                  <th scope="col" className="w-[55%] border-b border-bd py-2 text-left font-semibold">
                    Disciplina
                  </th>
                  <th scope="col" className="w-[15%] border-b border-bd py-2 text-right font-semibold">
                    Itens estimados
                  </th>
                  <th scope="col" className="w-[30%] border-b border-bd py-2 text-right font-semibold">
                    Nível
                  </th>
                </tr>
              </thead>
              <tbody>
                {ds.map((d) => (
                  <tr key={d.id}>
                    <th scope="row" className="border-b border-bd py-1.5 text-left font-medium">
                      {d.nome}
                    </th>
                    <td className="num border-b border-bd py-1.5 text-right">{d.itensEstimados}</td>
                    <td className="border-b border-bd py-1.5">
                      <div className="flex justify-end">
                        <SeletorNivel nome={d.nome} valor={d.nivelEfetivo} onChange={(n) => void mudarNivel(d.id, n)} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Cartao>
        )
      })}
    </>
  )
}
