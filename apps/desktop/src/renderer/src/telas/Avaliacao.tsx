// SPEC 6.19 / 4.10 — Avaliação do cronograma do Coruja e o histórico (prévia aprovada em docs/design/previas/avaliacao).
import { NOMES_CAUSAS, NOMES_TOM, chaveDoAssunto, formatarNumero, horasTexto, somarDias } from '@pf/core-engine'
import { Check, RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Avaliacao, AvaliacaoGravada, AvaliacaoResumo, TomAvaliacao } from '../../../shared/canais'
import { pf } from '../api'
import { Mentor } from '../componentes/mentor'
import { Botao, Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesDe = (d: string): string => MESES[Number(d.slice(5, 7)) - 1]!

/** "1–14 dez" ou "30 nov–13 dez" */
export function periodoCurto(p: { inicio: string; fim: string }): string {
  const de = Number(p.inicio.slice(8, 10))
  const ate = `${Number(p.fim.slice(8, 10))} ${mesDe(p.fim)}`
  return p.inicio.slice(5, 7) === p.fim.slice(5, 7) ? `${de}–${ate}` : `${de} ${mesDe(p.inicio)}–${ate}`
}

const COR_TOM: Record<TomAvaliacao, string> = {
  reconhecimento: 'bg-ok-bg text-ok-tx',
  ajuste: 'bg-gold-bg text-gold-tx',
  alerta: 'bg-al-bg text-al-tx ring-1 ring-al ring-inset',
  bronca: 'bg-al text-sobre-al'
}

export function SeloTom({ tom }: { tom: TomAvaliacao }) {
  return <span className={cx('rounded px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap', COR_TOM[tom])}>{NOMES_TOM[tom]}</span>
}

/** As duas primeiras frases abrem a avaliação; o resto fecha, na seção do recado. */
function partirRecado(texto: string): [string, string] {
  const frases = texto.split(/(?<=\.)\s/)
  return [frases.slice(0, 2).join(' '), frases.slice(2).join(' ')]
}

const pct = (x: number | null): string => (x === null ? '—' : `${formatarNumero(Math.round(x * 10) / 10)}%`)

const EXPRESSAO_DO_TOM = { reconhecimento: 'satisfeito', ajuste: 'neutro', alerta: 'cobrando', bronca: 'bravo' } as const

function AvatarCoruja({ tom }: { tom: TomAvaliacao }) {
  return (
    <span aria-hidden className="quadro h-16 rounded">
      <Mentor expressao={EXPRESSAO_DO_TOM[tom]} />
    </span>
  )
}

function Secao({ n, id, titulo, extra, children }: { n: string; id: string; titulo: string; extra?: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`h-${id}`} className="flex scroll-mt-4 flex-col gap-2.5">
      <h2 id={`h-${id}`} className="m-0 flex flex-wrap items-baseline gap-2 font-titulo text-[17px] font-bold">
        <span className="num text-[11px] font-bold text-mu">{n}</span>
        {titulo}
        {extra && <span className="font-sans text-[13px] font-medium text-mu normal-case">{extra}</span>}
      </h2>
      {children}
    </section>
  )
}

const linha = 'border-t border-bd px-3.5 py-2.5 text-[13px] first:border-t-0'

const SECOES = [
  ['desempenho', 'Desempenho'],
  ['compromissos', 'Compromissos'],
  ['assuntos', 'Assuntos para revisão'],
  ['erros', 'Padrão de erros'],
  ['eficiencia', 'Eficiência'],
  ['ritmo', 'Ritmo e previsão'],
  ['orientacoes', 'Orientações'],
  ['recado', 'Recado do Coruja']
] as const

// ---------- compromissos ----------

type Medido = Avaliacao['compromissos'][number]

const RESULTADO = {
  cumprido: { marca: '✓', nome: 'cumprido', cor: 'bg-ok-bg text-ok-tx' },
  parcial: { marca: '◐', nome: 'cumprido em parte', cor: 'bg-gold-bg text-gold-tx' },
  nao: { marca: '✕', nome: 'não cumprido', cor: 'bg-al-bg text-al-tx' },
  sem_medida: { marca: '–', nome: 'sem o que medir', cor: 'bg-neutro-bg text-mu' }
} as const

/** O número real de um compromisso, em palavras. */
export function textoReal(c: { tipo: string; unidade: string; alvo: number; real: number | null }): string {
  if (c.real === null) return c.tipo === 'al_disciplina' || c.tipo === 'al_geral' || c.tipo === 'erros_repetidos' ? 'sem questões no período' : 'sem dados'
  if (c.tipo === 'horas') return `${horasTexto(c.real)} de ${horasTexto(c.alvo)}`
  if (c.tipo === 'duracao_tipo') return `média de ${c.real} min`
  if (c.tipo === 'dias') return `${c.real} de ${c.alvo} dias`
  if (c.tipo === 'reforcos') return `${c.real} de ${c.alvo} no prazo`
  if (c.tipo === 'erros_repetidos') return `${c.real} ${c.real === 1 ? 'erro' : 'erros'} (máximo ${c.alvo})`
  return `${pct(c.real)} (alvo ${c.alvo}%)`
}

function Compromissos({ itens }: { itens: Medido[] }) {
  if (itens.length === 0) return <Cartao className="p-3.5 text-[13px] text-mu">Primeira avaliação: os compromissos definidos agora são conferidos na próxima.</Cartao>
  return (
    <Cartao>
      <ul className="m-0 list-none p-0">
        {itens.map((c, k) => {
          const r = RESULTADO[c.resultado]
          return (
            <li key={k} className={cx(linha, 'grid grid-cols-[22px_minmax(0,1fr)_minmax(0,auto)_48px] items-center gap-3')}>
              <span role="img" aria-label={r.nome} className={cx('num flex h-[22px] w-[22px] items-center justify-center rounded-md text-xs font-bold', r.cor)}>
                {r.marca}
              </span>
              <span>{c.titulo}</span>
              <span className="num text-right text-xs text-mu">{textoReal(c)}</span>
              <span className="num text-right text-xs font-bold">{c.pct === null ? '' : `${Math.min(999, c.pct)}%`}</span>
            </li>
          )
        })}
      </ul>
    </Cartao>
  )
}

// ---------- a avaliação ----------

const NIVEL = {
  critico: ['Crítico', 'bg-al text-sobre-al'],
  atencao: ['Atenção', 'bg-gold-bg text-gold-tx ring-1 ring-gold ring-inset'],
  ajuste: ['Ajuste fino', 'bg-fed-bg text-fed-tx']
} as const

function Corpo({ g, historico, porNaSemana }: { g: AvaliacaoGravada; historico: AvaliacaoResumo[]; porNaSemana(chave: string): void }) {
  const { abrirAvaliacao, navegar, setAbaPaineis } = useEstado()
  const a = g.avaliacao
  const d = a.desempenho
  const [abertura, fecho] = partirRecado(a.recado)
  const horasPouco = d.horasPct < 70
  const revisar = a.assuntos.revisar
  // o que a linha da causa dominante já diz não se repete embaixo
  const repetidos = a.repetidos.filter((r) => !a.padraoErros.some((p) => p.disciplinaId === r.disciplinaId && p.causa === r.causa))
  const medidos = a.compromissos.filter((c) => c.resultado !== 'sem_medida')
  const conta = (r: string) => medidos.filter((c) => c.resultado === r).length
  const maxSemana = Math.max(1, ...a.ritmo.porSemana)

  const botaoSemana = (chave: string) =>
    g.comCard.includes(chave) ? (
      <span className="flex items-center justify-end gap-1.5 text-xs font-semibold text-ok-tx">
        <Check size={14} aria-hidden />
        No cronograma
      </span>
    ) : (
      <Botao tamanho="sm" className="justify-self-end whitespace-nowrap" onClick={() => porNaSemana(chave)}>
        Pôr no cronograma
      </Botao>
    )

  const kpis: { r: string; v: string; n: ReactNode; cor?: string }[] = [
    { r: 'Atividades', v: String(d.atividades), n: `de ${d.previstas} previstas` },
    { r: 'Horas', v: horasTexto(d.minutos), n: <span className={horasPouco ? 'text-al-tx' : undefined}>{`${d.horasPct}% de ${horasTexto(d.planoMin)}`}</span> },
    { r: 'Frequência', v: `${Math.round(d.frequenciaPct)}%`, n: `${d.diasEstudados} de ${d.diasComDisponibilidade} dias` },
    { r: 'Sequência', v: String(d.sequencia), n: d.sequencia === 1 ? 'dia seguido' : 'dias seguidos' },
    {
      r: d.formato === 'me' ? 'Acerto' : 'Acerto líquido',
      v: pct(d.al),
      n: (
        <>
          {d.deltaAl !== null && <span className={d.deltaAl < 0 ? 'text-al-tx' : 'text-ok-tx'}>{`${d.deltaAl < 0 ? '▼' : '▲'} ${formatarNumero(Math.abs(d.deltaAl))} · `}</span>}
          {d.questoes} questões
        </>
      )
    },
    { r: 'Ignoradas', v: String(d.ignoradas), n: d.ignoradas === 0 ? 'nada pulado' : 'ficaram para trás', cor: d.ignoradas === 0 ? 'text-ok-tx' : 'text-al-tx' }
  ]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_200px] items-start gap-6 max-[1180px]:grid-cols-1">
      <div className="flex min-w-0 flex-col gap-6">
        <Cartao aria-label="Abertura do Coruja" className={cx('flex items-start gap-3 px-[18px] py-4', a.tom === 'alerta' || a.tom === 'bronca' ? 'border-al' : 'border-gold')}>
          <AvatarCoruja tom={a.tom} />
          <div className="flex min-w-0 flex-col gap-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-sm">Inspetor Coruja</strong>
              <SeloTom tom={a.tom} />
              <span className="text-xs text-mu">porque {a.motivoTom}</span>
            </div>
            <p className="m-0 text-sm leading-relaxed">{abertura}</p>
          </div>
        </Cartao>

        <Secao n="01" id="desempenho" titulo="Desempenho do cronograma">
          <div className="grid grid-cols-6 gap-2 max-[1080px]:grid-cols-3 celular:grid-cols-2">
            {kpis.map((k) => (
              <Cartao key={k.r} className="flex flex-col gap-0.5 px-3 py-2.5">
                <span className="text-[11px] text-mu">{k.r}</span>
                <span className={cx('num text-xl font-bold tracking-[-0.5px]', k.cor)}>{k.v}</span>
                <span className="text-[11px] text-mu">{k.n}</span>
              </Cartao>
            ))}
          </div>
          {d.metas.emDia + d.metas.comAtraso > 0 && (
            <p className="m-0 text-xs text-mu">
              Trechos de 7 dias do cronograma: {d.metas.emDia} em dia
              {d.metas.comAtraso > 0 && `, ${d.metas.comAtraso} com atraso (${d.metas.diasAtraso} ${d.metas.diasAtraso === 1 ? 'dia' : 'dias'} no total)`}.
            </p>
          )}
        </Secao>

        <Secao n="02" id="compromissos" titulo="Compromissos do cronograma anterior" extra={medidos.length ? `${conta('cumprido')} cumpridos · ${conta('parcial')} em parte · ${conta('nao')} não` : undefined}>
          <Compromissos itens={a.compromissos} />
        </Secao>

        <Secao n="03" id="assuntos" titulo="Assuntos que precisam de revisão">
          <Cartao>
            {revisar.length === 0 && <p className={cx(linha, 'm-0 text-mu')}>Nenhuma matéria com amostra suficiente abaixo da faixa de ajuste fino (no Certo ou Errado, 80% de acerto líquido).</p>}
            {revisar.map((x) => {
              const [nome, cor] = NIVEL[x.nivel as keyof typeof NIVEL]
              return (
                <div key={x.disciplinaId} className={cx(linha, 'grid grid-cols-[88px_minmax(0,1fr)_auto_auto] items-center gap-3')}>
                  <span className={cx('justify-self-start rounded px-1.5 py-0.5 text-[11px] font-bold whitespace-nowrap', cor)}>{nome}</span>
                  <span className="min-w-0">
                    <strong>{x.nome}</strong>
                    {x.piorTopico && (
                      <span className="block text-mu">
                        Pior tópico: <span className="text-tx">{x.piorTopico.titulo}</span> · {pct(x.piorTopico.al)}
                      </span>
                    )}
                  </span>
                  <span className="num text-right text-xs whitespace-nowrap text-mu">
                    {pct(x.al)} · {x.questoes} q.
                  </span>
                  {botaoSemana(chaveDoAssunto(x.disciplinaId, x.formato))}
                </div>
              )
            })}
            {(a.assuntos.destaques.length > 0 || a.assuntos.amostraPequena.length > 0) && (
              <p className={cx(linha, 'm-0 leading-relaxed text-mu')}>
                {a.assuntos.destaques.length > 0 && (
                  <>
                    <strong className="text-tx">Destaques:</strong> {a.assuntos.destaques.map((x) => `${x.nome} ${pct(x.al)} em ${x.questoes} questões`).join('; ')}.{' '}
                  </>
                )}
                {a.assuntos.amostraPequena.length > 0 && (
                  <>
                    <strong className="text-tx">Amostra pequena</strong> (menos de 10 questões, sem cor): {a.assuntos.amostraPequena.map((x) => `${x.nome} ${pct(x.al)} em ${x.questoes}`).join('; ')}.
                  </>
                )}
              </p>
            )}
          </Cartao>
        </Secao>

        <Secao n="04" id="erros" titulo="Padrão de erros">
          <Cartao>
            {a.padraoErros.length === 0 && repetidos.length === 0 && <p className={cx(linha, 'm-0 text-mu')}>Nenhuma causa dominante neste cronograma (seria mais de 40% de pelo menos 5 erradas numa matéria).</p>}
            {a.padraoErros.map((p) => (
              <div key={p.disciplinaId} className={cx(linha, 'flex flex-col gap-1')}>
                <span>
                  <strong>{p.nome}</strong> ·{' '}
                  <span className="text-al-tx">
                    {p.nomeCausa.toLowerCase()} em {p.quantidade} de {p.total} erradas
                  </span>
                </span>
                <span className="leading-relaxed text-mu">
                  <strong className="text-tx">Contramedida:</strong> {p.contramedida}
                </span>
              </div>
            ))}
            {repetidos.map((r) => (
              <div key={`${r.topicoId}-${r.causa}`} className={cx(linha, 'flex flex-col gap-1')}>
                <span>
                  <strong>{r.nome}</strong> · {r.vezes} erros de {NOMES_CAUSAS[r.causa].toLowerCase()} em <strong>{r.topico}</strong>
                </span>
                <span className="leading-relaxed text-mu">
                  <strong className="text-tx">Contramedida:</strong> refaça esses no Caderno de Erros e escreva a regra no Bizu do tópico.
                </span>
              </div>
            ))}
          </Cartao>
        </Secao>

        <Secao n="05" id="eficiencia" titulo="Eficiência">
          <Cartao>
            {a.eficiencia.linhas.length === 0 && <p className={cx(linha, 'm-0 text-mu')}>Sem tempo registrado no cronograma.</p>}
            {a.eficiencia.linhas.map((l) => {
              const cor = l.razao === null ? '' : l.razao > 1.3 || l.razao < 0.7 ? 'bg-al' : l.razao > 1.1 ? 'bg-gold' : 'bg-fed'
              return (
                <div key={l.tipo} className={cx(linha, 'grid grid-cols-[110px_minmax(0,1fr)_150px] items-center gap-3')}>
                  <span>{l.nome}</span>
                  <span aria-hidden className="relative h-2.5 rounded-sm bg-neutro-bg">
                    {l.razao !== null && (
                      <>
                        <span className={cx('an-barra absolute inset-y-0 left-0 rounded-sm', cor)} style={{ width: `${Math.min(100, l.razao * 50)}%` }} />
                        <span className="absolute -top-[3px] -bottom-[3px] left-1/2 w-0.5 bg-mu" />
                      </>
                    )}
                  </span>
                  <span className={cx('num text-right text-xs', l.razao !== null && l.razao > 1.3 && 'text-al-tx')}>
                    {l.razao === null ? horasTexto(l.reaisMin) : `${Math.round(l.reaisMin)} / ${l.previstoMin} min · ${formatarNumero(Math.round(l.razao * 10) / 10)}×`}
                  </span>
                </div>
              )
            })}
            {a.eficiencia.linhas.length > 0 && (
              <p className={cx(linha, 'm-0 leading-relaxed text-mu')}>
                Minutos reais sobre os previstos por tipo; o traço marca o previsto.
                {a.eficiencia.questoesPct !== null && ` Questões ficaram com ${Math.round(a.eficiencia.questoesPct)}% do tempo.`}
              </p>
            )}
          </Cartao>
        </Secao>

        <Secao n="06" id="ritmo" titulo="Ritmo e previsão">
          <Cartao className="flex flex-col gap-3 p-3.5">
            <span className="text-xs text-mu">Tópicos vistos, a cada 7 dias</span>
            <div className="flex h-24 items-end gap-3 px-1">
              {a.ritmo.porSemana.map((n, k) => {
                const ultima = k === a.ritmo.porSemana.length - 1
                const segunda = somarDias(a.periodo.fim, -6 - 7 * (a.ritmo.porSemana.length - 1 - k))
                return (
                  <div key={k} className="flex flex-1 flex-col items-center gap-1 text-[11px] text-mu">
                    <span className="num text-xs font-bold text-tx">{n}</span>
                    <span aria-hidden className={cx('w-full max-w-16 rounded-t', ultima ? 'bg-gold' : 'bg-fed')} style={{ height: `${Math.max(2, (n / maxSemana) * 56)}px` }} />
                    {Number(segunda.slice(8, 10))} {mesDe(segunda)}
                  </div>
                )
              })}
            </div>
            <p className="m-0 text-[13px] leading-relaxed">
              Média de <b className="num">{formatarNumero(a.ritmo.media)}</b> por 7 dias{a.ritmo.tendencia === 'estavel' ? ', estável' : `, ${a.ritmo.tendencia}`}. Faltam <b className="num">{a.ritmo.faltam}</b> tópicos.{' '}
              {a.ritmo.faltam === 0 && <b>A primeira passada pelo edital está fechada.</b>}
              {a.ritmo.fechaEm && <b>No ritmo atual, a primeira passada fecha em {a.ritmo.fechaEm}.</b>}
              {a.ritmo.precisaPorSemana !== null && <span className="text-al-tx"> Para fechar no prazo são precisos {formatarNumero(a.ritmo.precisaPorSemana)} tópicos a cada 7 dias.</span>}
            </p>
            {a.ciclo && (
              <p className="m-0 text-xs text-mu">
                Ciclo: {a.ciclo.fechadas} {a.ciclo.fechadas === 1 ? 'volta fechada' : 'voltas fechadas'} no cronograma; a {a.ciclo.atual}ª está com {a.ciclo.pct}%.
              </p>
            )}
          </Cartao>
        </Secao>

        <Secao n="07" id="orientacoes" titulo="Orientações para o próximo cronograma">
          <Cartao>
            <ol className="m-0 list-none p-0">
              {a.orientacoes.map((o, k) => (
                <li key={o.id} className={cx(linha, 'grid grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3')}>
                  <span className="num text-xs font-bold text-mu">{k + 1}</span>
                  <span>
                    <b>{o.titulo}</b>
                    <span className="block leading-relaxed text-mu">{o.detalhe}</span>
                  </span>
                  {o.card ? botaoSemana(o.id) : <span className="num text-right text-xs text-mu">medido</span>}
                </li>
              ))}
            </ol>
          </Cartao>
          <p className="m-0 text-xs text-mu">Na próxima avaliação, o Coruja confere cada um destes com o número real.</p>
        </Secao>

        <Secao n="08" id="recado" titulo="Recado do Coruja">
          <Cartao className="flex items-start gap-3 px-[18px] py-4">
            <AvatarCoruja tom={a.tom} />
            <div className="flex flex-col gap-1.5">
              <p className="m-0 text-sm leading-relaxed">{fecho || abertura}</p>
              <span className="text-xs text-mu">— Inspetor Coruja</span>
            </div>
          </Cartao>
        </Secao>
      </div>

      <aside className="sticky top-4 flex flex-col gap-5 max-[1180px]:hidden">
        <nav aria-label="Seções desta avaliação" className="flex flex-col gap-0.5">
          <span className="num mb-1 text-[11px] font-medium text-mu">Nesta avaliação</span>
          {SECOES.map(([id, nome], k) => (
            <button
              key={id}
              type="button"
              onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
              className="cursor-pointer rounded-md border-0 bg-transparent px-2 py-1.5 text-left text-[13px] text-mu hover:bg-sf hover:text-tx"
            >
              <span className="num mr-1.5 text-[11px]">{String(k + 1).padStart(2, '0')}</span>
              {nome}
            </button>
          ))}
        </nav>
        {historico.length > 1 && (
          <div className="flex flex-col gap-1.5">
            <span className="num text-[11px] font-medium text-mu">Tom das últimas avaliações</span>
            {historico.slice(0, 4).map((h) => (
              <button
                key={h.id}
                type="button"
                aria-current={h.id === g.id ? 'page' : undefined}
                onClick={() => abrirAvaliacao(h.id)}
                className={cx('flex cursor-pointer items-center justify-between gap-2 rounded-md border-0 bg-transparent px-2 py-1 hover:bg-sf', h.id === g.id ? 'text-tx' : 'text-mu')}
              >
                <span className="num text-xs">{periodoCurto(h)}</span>
                <SeloTom tom={h.tom} />
              </button>
            ))}
            <button
              type="button"
              onClick={() => (setAbaPaineis('avaliacoes'), navegar('paineis'))}
              className="cursor-pointer self-start border-0 bg-transparent px-2 py-1 text-[13px] text-fed-tx underline underline-offset-2"
            >
              Ver todas as avaliações
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}

const SEM_AVALIACAO =
  'A primeira avaliação sai quando o cronograma terminar: ela é feita sobre os dias dele (de 7 a 30) e aparece sozinha quando você abrir o app.'

export function TelaAvaliacao() {
  const { avaliacaoId, avisar, versaoMotor, recarregar } = useEstado()
  const [g, setG] = useState<AvaliacaoGravada | null | undefined>(undefined)
  const [historico, setHistorico] = useState<AvaliacaoResumo[]>([])
  const [refazendo, setRefazendo] = useState(false)
  const erro = useCallback((e: Error) => avisar('erro', e.message), [avisar])

  const carregar = useCallback(async () => {
    const [atual, lista] = await Promise.all([pf('avaliacaoLer', avaliacaoId ?? undefined), pf('avaliacaoListar')])
    setG(atual)
    setHistorico(lista)
    // abrir a avaliação é lê-la: o aviso do Briefing e do Escritório some
    if (atual && !atual.lidaEm) await pf('avaliacaoLida', atual.id)
  }, [avaliacaoId])
  useEffect(() => void carregar().catch(erro), [carregar, erro, versaoMotor])

  const refazer = () => {
    if (!g) return
    setRefazendo(true)
    void pf('avaliacaoRefazer', g.id)
      .then(carregar)
      .then(() => avisar('ok', 'Avaliação refeita com os dados atuais.'))
      .catch(erro)
      .finally(() => setRefazendo(false))
  }
  const porNaSemana = (chave: string) => {
    if (!g) return
    void pf('avaliacaoPorNaSemana', g.id, chave)
      .then(() => Promise.all([carregar(), recarregar()]))
      .then(() => avisar('ok', 'Card criado nos blocos de hoje.'))
      .catch(erro)
  }

  if (g === undefined) return <div aria-busy="true" className="h-64" />
  return (
    <>
      <Titulo
        sub={g ? `Cronograma ${periodoCurto(g.avaliacao.periodo)}` : undefined}
        acao={
          g && (
            <Botao onClick={refazer} disabled={refazendo}>
              <RotateCw size={14} aria-hidden />
              {refazendo ? 'Refazendo…' : 'Refazer avaliação'}
            </Botao>
          )
        }
      >
        Avaliação do cronograma
      </Titulo>
      {g ? <Corpo g={g} historico={historico} porNaSemana={porNaSemana} /> : <Cartao className="max-w-[640px] p-5 text-sm leading-relaxed text-mu">{SEM_AVALIACAO}</Cartao>}
    </>
  )
}

// ---------- histórico (aba de Painéis) ----------

const REGRAS_TOM: [TomAvaliacao, string][] = [
  ['reconhecimento', 'frequência de 85% ou mais e pelo menos 90% das horas do plano'],
  ['ajuste', 'o caso de sempre: aponta onde o tempo escapa'],
  ['alerta', 'horas abaixo de 70% do plano, acerto caiu 5 pontos ou reforço vencido'],
  ['bronca', 'terceiro alerta seguido, estudo em menos da metade dos dias ou a maioria dos compromissos sem cumprir']
]

export function HistoricoAvaliacoes() {
  const { abrirAvaliacao, navegar, avisar, versaoMotor } = useEstado()
  const [lista, setLista] = useState<AvaliacaoResumo[] | null>(null)
  const [recado, setRecado] = useState<string>('')
  useEffect(() => {
    void Promise.all([pf('avaliacaoListar'), pf('avaliacaoLer')])
      .then(([l, ultima]) => {
        setLista(l)
        setRecado(ultima?.avaliacao.recado ?? '')
      })
      .catch((e: Error) => avisar('erro', e.message))
  }, [avisar, versaoMotor])
  if (!lista) return <div aria-busy="true" className="h-64" />
  const colunas = 'grid grid-cols-[112px_124px_minmax(0,1fr)_52px_52px] items-center gap-3 px-3.5'
  return (
    <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(260px,1fr)] items-start gap-[18px] toque:max-[999px]:grid-cols-1">
      <div className="flex flex-col gap-4">
        {lista.length === 0 ? (
          <Cartao className="p-5 text-sm leading-relaxed text-mu">{SEM_AVALIACAO}</Cartao>
        ) : (
          <>
            <Cartao className="overflow-hidden">
              <div aria-hidden className={cx(colunas, 'bg-sf2 py-2 text-[11px] font-semibold text-mu celular:hidden')}>
                <span>Período</span>
                <span>Tom</span>
                <span>Compromissos</span>
                <span>Horas</span>
                <span>Acerto</span>
              </div>
              {lista.map((h) => (
                <button key={h.id} type="button" onClick={() => abrirAvaliacao(h.id)} className={cx(colunas, 'w-full cursor-pointer border-0 border-t border-bd bg-transparent py-2.5 text-left text-[13px] text-tx hover:bg-hv celular:flex celular:flex-wrap celular:gap-y-1')}>
                  <span className="num text-xs whitespace-nowrap">{periodoCurto(h)}</span>
                  <span>
                    <SeloTom tom={h.tom} />
                  </span>
                  <span>{h.total ? `${h.cumpridos} de ${h.total} cumpridos` : 'primeira avaliação'}</span>
                  <span className="num">
                    <span className="hidden text-mu celular:inline">Horas </span>
                    {horasTexto(h.minutos)}
                  </span>
                  <span className="num">
                    <span className="hidden text-mu celular:inline">Acerto </span>
                    {pct(h.al)}
                  </span>
                </button>
              ))}
            </Cartao>
            {recado && (
              <Cartao className="flex items-start gap-3 px-4 py-3.5">
                <AvatarCoruja tom={lista[0]!.tom} />
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num text-[11px] font-medium text-mu">Recado de {periodoCurto(lista[0]!)}</span>
                    <SeloTom tom={lista[0]!.tom} />
                  </div>
                  <p className="m-0 text-[13px] leading-relaxed">{recado}</p>
                </div>
              </Cartao>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col gap-3">
        <h2 className="m-0 font-titulo text-base font-bold">Como o Coruja escolhe o tom</h2>
        <Cartao>
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2.5 p-3.5 text-[13px]">
            {REGRAS_TOM.map(([t, texto]) => (
              <div key={t} className="contents">
                <dt>
                  <SeloTom tom={t} />
                </dt>
                <dd className="m-0 leading-snug">{texto}</dd>
              </div>
            ))}
          </dl>
        </Cartao>
        <Botao className="self-start" onClick={() => navegar('config')}>
          Ajustar meta e contexto
        </Botao>
      </div>
    </div>
  )
}
