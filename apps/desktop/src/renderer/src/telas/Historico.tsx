// SPEC 4.10 — Histórico de estudos: lista com filtros (período, disciplina, tipo) e edição de baterias e tempos.
import {
  CAUSAS,
  NOMES_CAUSAS,
  deslocarPeriodo,
  diaDaSemana,
  formatarPct,
  periodoDoHistorico,
  validarCausas,
  type Causa,
  type TipoPeriodo,
  temPaginas,
  assuntosParaEscolher,
  type Anotacao
} from '@pf/core-engine'
import { anotacaoDe, erroDaAnotacao, textoDeCelula, textoPaginas } from '../anotacao-textos'
import { CamposAnotacao, useAnotacao } from '../componentes/anotacao'
import { ClipboardCheck, FileText, Timer, Trash2, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { DisciplinaEdital, ItemHistorico, PreviaEdicao, ResultadoEdicao, ResumoHistorico } from '../../../shared/canais'
import { pf } from '../api'
import { EstudoManual } from '../componentes/estudo-manual'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Segmentado, Titulo, campoBase, campoCompacto, cx, lerInteiro } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, deCampo, hojeISO, horaSP, horas, paraCampo } from '../formato'
import { nomeDoFormato } from '../perfil'
import { avisoSaem } from '../revisoes-textos'
import { comAOpcaoDoRegistro } from '../componentes/extras/contas'

type TipoLinha = 'tudo' | 'bateria' | 'tempo' | 'simulado'
const PERIODOS: { v: TipoPeriodo; r: string }[] = [
  { v: 'semana', r: 'Semana' },
  { v: 'mes', r: 'Mês' },
  { v: 'ano', r: 'Ano' },
  { v: 'intervalo', r: 'Intervalo' }
]
const TIPOS: { v: TipoLinha; r: string }[] = [
  { v: 'tudo', r: 'Tudo' },
  { v: 'bateria', r: 'Baterias' },
  { v: 'tempo', r: 'Estudo' },
  { v: 'simulado', r: 'Simulados' }
]
const NOME_TIPO = { bateria: 'Bateria', tempo: 'Estudo', simulado: 'Simulado' } as const
const ICONE: Record<ItemHistorico['tipo'], LucideIcon> = { bateria: ClipboardCheck, tempo: Timer, simulado: FileText }
const NOME_NIVEL = { leve: 'Leve', medio: 'Médio', intenso: 'Intenso' } as const
const DIAS = ['SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO', 'DOMINGO']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const rotuloDia = (d: string): string => `${DIAS[diaDaSemana(d)]} · ${+d.slice(8)} ${MESES[+d.slice(5, 7) - 1]}${d.slice(0, 4) !== hojeISO().slice(0, 4) ? ' ' + d.slice(0, 4) : ''}`

function Pilulas<T extends string>({ rotulo, opcoes, valor, onChange }: { rotulo: string; opcoes: { v: T; r: string }[]; valor: NoInfer<T>; onChange(v: NoInfer<T>): void }) {
  return (
    <div role="group" aria-label={rotulo} className="flex rounded-lg border border-bd bg-sf2 p-[3px] toque:p-0">
      {opcoes.map((o) => (
        <button
          key={o.v}
          type="button"
          aria-pressed={o.v === valor}
          onClick={() => onChange(o.v)}
          className={cx('h-[30px] cursor-pointer rounded-md border-0 px-3 text-[13px] font-semibold transition-colors duration-150', o.v === valor ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
        >
          {o.r}
        </button>
      ))}
    </div>
  )
}

export function Historico() {
  const { avisar, disciplinas, versaoMotor, navegar, recarregar, config } = useEstado()
  const [tipoPeriodo, setTipoPeriodo] = useState<TipoPeriodo>('mes')
  const [referencia, setReferencia] = useState(hojeISO())
  const [intervalo, setIntervalo] = useState(() => ({ de: periodoDoHistorico('mes', hojeISO()).de, ate: hojeISO() }))
  const [disciplinaId, setDisciplinaId] = useState('')
  const [tipo, setTipo] = useState<TipoLinha>('tudo')
  const [dados, setDados] = useState<{ itens: ItemHistorico[]; resumo: ResumoHistorico } | null>(null)
  const [editando, setEditando] = useState<ItemHistorico | null>(null)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [manual, setManual] = useState(false)

  const periodo = useMemo(() => periodoDoHistorico(tipoPeriodo, referencia, tipoPeriodo === 'intervalo' ? intervalo : undefined), [tipoPeriodo, referencia, intervalo])

  const carregar = useCallback(() => {
    pf('historicoListar', { de: periodo.de, ate: periodo.ate, ...(disciplinaId ? { disciplinaId } : {}), ...(tipo !== 'tudo' ? { tipo } : {}) })
      .then(setDados)
      .catch((e: Error) => avisar('erro', e.message))
  }, [periodo.de, periodo.ate, disciplinaId, tipo, avisar])
  useEffect(carregar, [carregar, versaoMotor])

  const mover = (n: number) => {
    const p = deslocarPeriodo(periodo, n)
    if (p.tipo === 'intervalo') setIntervalo({ de: p.de, ate: p.ate })
    else setReferencia(p.de)
  }
  const trocarPeriodo = (v: TipoPeriodo) => {
    if (v === 'intervalo') setIntervalo({ de: periodo.de, ate: periodo.ate })
    setTipoPeriodo(v)
  }

  const excluir = (i: ItemHistorico) => {
    const p = i.tipo === 'simulado' ? pf('simuladoExcluir', i.id) : pf('sessaoExcluir', i.id)
    void p
      .then(() => (avisar('ok', i.tipo === 'simulado' ? 'Simulado excluído.' : i.tipo === 'bateria' ? 'Bateria excluída. O que ela tinha gerado de reforço e Falso Domínio foi desfeito.' : 'Tempo de estudo excluído.'), setExcluindo(null), carregar(), recarregar()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const dias = useMemo(() => {
    const m = new Map<string, ItemHistorico[]>()
    for (const i of dados?.itens ?? []) m.set(i.dia, [...(m.get(i.dia) ?? []), i])
    return [...m]
  }, [dados])

  const exportar = () => {
    if (!dados) return
    const linhas = [['Data', 'Hora', 'Tipo', 'Disciplina', 'Tópico', 'Certas', 'Erradas', 'Brancos', 'Formato', 'Acerto', 'Duração (min)', 'Página inicial', 'Página final', 'Páginas', 'Observação']].concat(
      dados.itens.map((i) => [dataBR(i.dia), horaSP(i.iniciadaEm), NOME_TIPO[i.tipo], i.disciplina, i.topico ?? i.titulo ?? '', String(i.certas ?? ''), String(i.erradas ?? ''), String(i.brancos ?? ''), i.tipo === 'tempo' ? '' : nomeDoFormato(i.formato), i.al === null ? '' : formatarPct(i.al), String(i.duracaoMin), String(i.paginaDe ?? ''), String(i.paginaAte ?? ''), String(i.paginas ?? ''), textoDeCelula(i.observacao)])
    )
    const csv = '﻿' + linhas.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(';')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    a.download = `historico-${periodo.de}-a-${periodo.ate}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const r = dados?.resumo
  const resumo = [
    { rotulo: 'Questões', valor: String(r?.questoes ?? 0), detalhe: `C ${r?.certas ?? 0} · E ${r?.erradas ?? 0} · B ${r?.brancos ?? 0}`, cor: 'text-tx' },
    // 6.21: um quadro por formato; acerto líquido e acerto não se somam
    ...(r?.porFormato.length ? r.porFormato : [{ formato: 'ce' as const, questoes: 0, valor: null }]).map((d) => ({
      rotulo: d.formato === 'me' ? 'Acerto · múltipla escolha' : r?.porFormato.length === 2 ? 'Líquido · certo ou errado' : 'Acerto líquido',
      valor: formatarPct(d.valor),
      detalhe: d.formato === 'me' ? `certas ÷ questões · ${d.questoes}` : 'certas − erradas ÷ questões',
      cor: d.valor === null ? 'text-mu' : d.valor >= (d.formato === 'me' ? (config?.reguaMe ?? 0.7) : 0.5) ? 'text-ok-tx' : 'text-al-tx'
    })),
    { rotulo: 'Tempo', valor: horas(r?.minutos ?? 0), detalhe: `${r?.dias ?? 0} ${r?.dias === 1 ? 'dia' : 'dias'} com registro${r?.paginas ? ` · ${r.paginas} ${r.paginas === 1 ? 'página' : 'páginas'}` : ''}`, cor: 'text-gold-tx' },
    { rotulo: 'Registros', valor: String(r?.registros ?? 0), detalhe: `${r?.baterias ?? 0} ${r?.baterias === 1 ? 'bateria' : 'baterias'} · ${r?.simulados ?? 0} ${r?.simulados === 1 ? 'simulado' : 'simulados'}`, cor: 'text-tx' }
  ]
  let n = 0

  return (
    <>
      <Titulo
        sub={periodo.rotulo}
        acao={
          <div className="flex flex-wrap gap-2 celular:w-full celular:[&>button]:flex-auto">
            <Botao onClick={exportar} disabled={!dados?.itens.length}>
              Exportar CSV
            </Botao>
            <Botao variante="primario" onClick={() => setManual(true)}>
              Registrar estudo manual
            </Botao>
          </div>
        }
      >
        Histórico
      </Titulo>

      <Cartao aria-label="Filtros" className="flex flex-col gap-3 px-3.5 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <Pilulas rotulo="Período" opcoes={PERIODOS} valor={tipoPeriodo} onChange={trocarPeriodo} />
          {tipoPeriodo === 'intervalo' ? (
            <div className="flex items-center gap-2 text-[13px] text-mu">
              <label className="flex items-center gap-1.5">
                De
                <input type="date" value={intervalo.de} max={intervalo.ate} onChange={(e) => e.target.value && setIntervalo((x) => ({ ...x, de: e.target.value }))} className={cx(campoBase, 'num')} />
              </label>
              <label className="flex items-center gap-1.5">
                até
                <input type="date" value={intervalo.ate} min={intervalo.de} onChange={(e) => e.target.value && setIntervalo((x) => ({ ...x, ate: e.target.value }))} className={cx(campoBase, 'num')} />
              </label>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Período anterior" onClick={() => mover(-1)} className="h-[38px] w-[38px] cursor-pointer rounded-md border border-bd bg-transparent text-base text-tx hover:bg-hv">
                ‹
              </button>
              <span className="min-w-[150px] text-center text-sm font-semibold">{periodo.rotulo}</span>
              <button type="button" aria-label="Próximo período" onClick={() => mover(1)} className="h-[38px] w-[38px] cursor-pointer rounded-md border border-bd bg-transparent text-base text-tx hover:bg-hv">
                ›
              </button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Pilulas rotulo="Tipo de registro" opcoes={TIPOS} valor={tipo} onChange={setTipo} />
          <label className="flex items-center gap-2 text-[13px] text-mu celular:w-full">
            Disciplina
            <select value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className={cx(campoBase, 'celular:min-w-0 celular:flex-1')}>
              <option value="">Todas</option>
              {disciplinas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Cartao>

      <div className={cx('grid gap-3 celular:grid-cols-2', resumo.length > 4 ? 'grid-cols-5' : 'grid-cols-4')}>
        {resumo.map((x) => (
          <Cartao key={x.rotulo} className="flex flex-col gap-1 px-4 py-3.5">
            <span className="num text-[11px] font-medium text-mu">{x.rotulo}</span>
            <b className={cx('num text-[26px] tracking-[-1px]', x.cor)}>{x.valor}</b>
            <span className="text-xs text-mu">{x.detalhe}</span>
          </Cartao>
        ))}
      </div>

      {dados && dias.length === 0 && <div className="rounded-xl border border-dashed border-bd p-10 text-center text-sm text-mu">Nenhum registro com esses filtros.</div>}

      {dias.map(([dia, itens]) => (
        <section key={dia} aria-label={rotuloDia(dia)} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between px-1 pt-1.5">
            <h2 className="num m-0 text-xs font-medium text-mu">{rotuloDia(dia)}</h2>
            <span className="num text-xs text-mu">
              {horas(itens.reduce((a, i) => a + i.duracaoMin, 0))}
              {(() => {
                const q = itens.reduce((a, i) => a + (i.certas ?? 0) + (i.erradas ?? 0) + (i.brancos ?? 0), 0)
                return q ? ` · ${q} questões` : ''
              })()}
            </span>
          </div>
          {itens.map((i) => (
            <Linha key={i.id} i={i} indice={n++} confirmando={excluindo === i.id} aoEditar={() => (i.tipo === 'simulado' ? navegar('simulados') : setEditando(i))} aoExcluir={() => setExcluindo(i.id)} aoCancelar={() => setExcluindo(null)} aoConfirmar={() => excluir(i)} />
          ))}
        </section>
      ))}

      {manual && <EstudoManual onFechar={() => setManual(false)} onSalvo={() => (setManual(false), carregar())} />}

      {editando && (
        <EditarSessao
          item={editando}
          onFechar={() => setEditando(null)}
          onSalvo={(res) => {
            setEditando(null)
            avisar('ok', textoEdicao(res))
            carregar()
            void recarregar()
          }}
        />
      )}
    </>
  )
}

function textoEdicao(r: ResultadoEdicao): string {
  const partes = ['Registro atualizado.']
  if (r.falsoDominio) partes.push(r.falsoDominio.tipo === 'rebaixar' ? `Falso Domínio em ${r.falsoDominio.disciplina}: nível ${r.falsoDominio.de} → ${r.falsoDominio.para}.` : `Nível de ${r.falsoDominio.disciplina} recuperado (${r.falsoDominio.de} → ${r.falsoDominio.para}).`)
  else if (r.desfez.falsoDominio) partes.push('O Falso Domínio dessa bateria foi desfeito.')
  if (r.reforco) partes.push(`Reforço ${NOME_NIVEL[r.reforco.nivel].toLowerCase()} no Cronograma.`)
  else if (r.desfez.reforco) partes.push('O reforço que ela pedia foi desfeito.')
  return partes.join(' ')
}

function Linha({ i, indice, confirmando, aoEditar, aoExcluir, aoCancelar, aoConfirmar }: { i: ItemHistorico; indice: number; confirmando: boolean; aoEditar(): void; aoExcluir(): void; aoCancelar(): void; aoConfirmar(): void }) {
  const Icone = ICONE[i.tipo]
  const { config } = useEstado()
  const corte = i.formato === 'me' ? (config?.reguaMe ?? 0.7) : 0.5
  const nome = `${NOME_TIPO[i.tipo].toLowerCase()} de ${i.disciplina} às ${horaSP(i.iniciadaEm)}`
  const detalhe = [i.titulo ?? i.topico, i.tipo === 'tempo' ? null : nomeDoFormato(i.formato), i.geraFalsoDominio ? 'mudou o nível (Falso Domínio)' : null, i.geraReforco ? `gerou Reforço ${NOME_NIVEL[i.geraReforco]}` : null].filter(Boolean).join(' · ')
  const paginas = textoPaginas(i)
  return (
    <div className="an-lista an-hover flex flex-col rounded border border-bd bg-sf" style={{ ['--i' as string]: indice }}>
      <div className="flex flex-wrap items-center gap-3.5 px-3.5 py-2.5">
        <span className="num w-11 text-[13px] text-mu">{horaSP(i.iniciadaEm)}</span>
        <span className={cx('inline-flex w-24 items-center gap-1.5 text-xs font-semibold', i.tipo === 'simulado' ? 'text-gold-tx' : i.tipo === 'tempo' ? 'text-fed-tx' : 'text-tx')}>
          <Icone size={15} aria-hidden /> {NOME_TIPO[i.tipo]}
        </span>
        <div className="flex min-w-[200px] flex-1 flex-col gap-px">
          <b className="text-sm">{i.disciplina}</b>
          {detalhe && <span className="text-xs text-mu">{detalhe}</span>}
        </div>
        <span className="num w-[150px] text-right text-[13px] text-mu">{i.certas === null ? '' : `C ${i.certas} · E ${i.erradas} · B ${i.brancos}`}</span>
        <span className={cx('num w-16 rounded-md py-[3px] text-center text-[13px] font-bold', i.al === null ? 'text-mu' : i.al >= corte ? 'bg-ok-bg text-ok-tx' : 'bg-al-bg text-al-tx')}>{i.al === null ? '—' : formatarPct(i.al)}</span>
        <span className="num w-[52px] text-right text-[13px]">{horas(i.duracaoMin)}</span>
        <div className="flex gap-1.5">
          <Botao tamanho="sm" onClick={aoEditar} aria-label={`${i.tipo === 'simulado' ? 'Abrir' : 'Editar'} ${nome}`}>
            {i.tipo === 'simulado' ? 'Abrir' : 'Editar'}
          </Botao>
          <button type="button" aria-label={`Excluir ${nome}`} onClick={aoExcluir} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent text-al-tx hover:bg-al-bg">
            <Trash2 size={15} aria-hidden />
          </button>
        </div>
      </div>
      {(paginas || i.observacao) && (
        <div className="-mt-1 flex min-w-0 flex-col gap-0.5 pr-3.5 pb-2.5 pl-[182px] text-xs [overflow-wrap:anywhere] toque:pl-3.5">
          {paginas && <span className="num font-semibold text-gold-tx">{paginas}</span>}
          {i.observacao && <span className="whitespace-pre-line text-mu">{i.observacao}</span>}
        </div>
      )}
      {confirmando && (
        <div role="alertdialog" aria-label="Confirmar exclusão" className="an-veu flex flex-wrap items-center gap-2.5 rounded-b-[10px] border-t border-bd bg-al-bg px-3.5 py-2.5">
          <span className="min-w-[240px] flex-1 text-[13px]">
            {i.tipo === 'bateria' ? 'Excluir esta bateria? O reforço que ela pediu e o Falso Domínio que ela gerou são desfeitos.' : i.tipo === 'simulado' ? 'Excluir o simulado? O que ele pediu de reforço é desfeito.' : 'Excluir este tempo de estudo?'}
            {i.tipo !== 'simulado' && <AvisoDoCard id={i.id} duracaoMin={null} className="mt-1 block" />}
          </span>
          <Botao tamanho="sm" onClick={aoCancelar}>
            Cancelar
          </Botao>
          <button type="button" onClick={aoConfirmar} className="h-8 cursor-pointer rounded-lg border-0 bg-al px-3 text-[13px] font-bold text-sobre-al">
            Excluir
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- edição ----------

/** 6.15: o que muda no card ligado ao excluir (`duracaoMin` nula) ou mudar a duração da sessão. */
function AvisoDoCard({ id, duracaoMin, className }: { id: string; duracaoMin: number | null; className: string }) {
  const [previsto, setPrevisto] = useState<{ efeito: 'reabre' | 'expira' | null; revisoes: number } | null>(null)
  useEffect(() => {
    void pf('sessaoPreverEstorno', id, duracaoMin)
      .then(setPrevisto)
      .catch(() => setPrevisto(null))
  }, [id, duracaoMin])
  if (!previsto || (!previsto.efeito && previsto.revisoes === 0)) return null
  const doCard = previsto.efeito === 'expira' ? 'O reforço deixa de estar feito e o prazo já venceu: ele vira expirado, com infração, e o tópico entra como Indispensável na próxima meta.' : previsto.efeito ? 'O card ligado volta a ficar pendente.' : ''
  return (
    <span role="status" className={cx('text-[13px] font-semibold text-tx', className)}>
      {[doCard, avisoSaem(previsto.revisoes)].filter(Boolean).join(' ')}
    </span>
  )
}

const ZERO = (): Record<Causa, number> => Object.fromEntries(CAUSAS.map((c) => [c, 0])) as Record<Causa, number>

function EditarSessao({ item, onFechar, onSalvo }: { item: ItemHistorico; onFechar(): void; onSalvo(r: ResultadoEdicao): void }) {
  const { disciplinas, config } = useEstado()
  const bateria = item.tipo === 'bateria'
  const [formato, setFormato] = useState(item.formato)
  const [disciplinaId, setDisciplinaId] = useState(item.disciplinaId ?? '')
  const [topicoId, setTopicoId] = useState(item.topicoId ?? '')
  const [quando, setQuando] = useState(paraCampo(item.iniciadaEm))
  const [duracao, setDuracao] = useState(item.duracaoMin)
  const [certas, setCertas] = useState(item.certas ?? 0)
  const [erradas, setErradas] = useState(item.erradas ?? 0)
  const [brancos, setBrancos] = useState(item.brancos ?? 0)
  const [causas, setCausas] = useState<Record<Causa, number>>(() => ({ ...ZERO(), ...item.causas }) as Record<Causa, number>)
  const comPaginas = temPaginas(item.estudo)
  const [anotacao, setAnotacao] = useAnotacao(item)
  // 6.39: a anotação só vai quando muda; {} apaga a que havia
  const [anotacaoGravada] = useState(() => JSON.stringify(anotacaoDe(anotacao, comPaginas) ?? {}))
  const anotada = JSON.stringify(anotacaoDe(anotacao, comPaginas) ?? {})
  const [materia, setMateria] = useState<DisciplinaEdital>()
  const [previa, setPrevia] = useState<PreviaEdicao | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    void pf('editalProgresso').then((ds) => setMateria(ds.find((d) => d.id === disciplinaId)))
  }, [disciplinaId])

  const soma = CAUSAS.reduce((a, c) => a + causas[c], 0)
  const causasOk = validarCausas(erradas, causas).ok
  const mudouDisc = disciplinaId !== item.disciplinaId
  // a matéria excluída sai das listas, mas continua no registro: sem a opção dela, o select mostraria outra
  const materias = comAOpcaoDoRegistro(disciplinas, item.disciplinaId, item.disciplina)
  const assuntos = comAOpcaoDoRegistro(
    assuntosParaEscolher(materia?.topicos ?? [], materia?.excluidos ?? [], mudouDisc ? null : item.topicoId).map((t) => ({ id: t.id, nome: t.titulo })),
    mudouDisc ? null : item.topicoId,
    item.topico
  )
  const alteracao = useMemo(
    () => ({
      ...(mudouDisc ? { disciplinaId } : {}),
      ...((mudouDisc ? '' : (item.topicoId ?? '')) !== topicoId || mudouDisc ? { topicoId: topicoId || null } : {}),
      ...(quando !== paraCampo(item.iniciadaEm) ? { iniciadaEm: deCampo(quando) } : {}),
      ...(duracao !== item.duracaoMin ? { duracaoMin: duracao } : {}),
      ...(bateria && formato !== item.formato ? { formato } : {}),
      ...(bateria ? { certas, erradas, brancos, causas: Object.fromEntries(CAUSAS.filter((c) => causas[c] > 0).map((c) => [c, causas[c]])) } : {}),
      ...(anotada !== anotacaoGravada ? { anotacao: JSON.parse(anotada) as Anotacao } : {})
    }),
    [mudouDisc, disciplinaId, topicoId, quando, duracao, certas, erradas, brancos, causas, bateria, item, formato, anotada, anotacaoGravada]
  )

  useEffect(() => {
    if (!bateria) return
    const t = setTimeout(() => {
      void pf('sessaoPrever', item.id, { ...(mudouDisc ? { disciplinaId } : {}), certas, erradas, brancos, formato })
        .then(setPrevia)
        .catch(() => setPrevia(null))
    }, 150)
    return () => clearTimeout(t)
  }, [bateria, item.id, mudouDisc, disciplinaId, certas, erradas, brancos, formato])

  const salvar = () => {
    if (salvando || (bateria && !causasOk)) return
    const erroAnotado = erroDaAnotacao(anotacao, comPaginas)
    if (erroAnotado) return setErro(erroAnotado)
    setSalvando(true)
    setErro(null)
    pf('sessaoEditar', item.id, alteracao)
      .then(onSalvo)
      .catch((e: Error) => (setErro(e.message), setSalvando(false)))
  }

  const rotuloCampo = 'flex flex-col gap-1.5 text-[13px] text-mu'
  const quantidade = (rotulo: string, valor: number, set: (n: number) => void, cor: string) => (
    <label className={rotuloCampo}>
      {rotulo}
      <input type="number" min={0} inputMode="numeric" value={valor} onFocus={(e) => e.target.select()} onChange={(e) => set(lerInteiro(e.target.value))} className={cx('num h-11 rounded-md border border-bd bg-sf2 px-3 text-lg font-bold', cor)} />
    </label>
  )

  return (
    <Modal titulo={bateria ? 'Editar bateria' : 'Editar tempo de estudo'} onFechar={onFechar}>
      <div
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.preventDefault(), salvar())
        }}
        className="flex flex-col gap-4"
      >
        <span className="-mt-2 text-[13px] text-mu">
          Registrado em {dataBR(item.dia)} às {horaSP(item.iniciadaEm)}
        </span>
        <div className="grid grid-cols-3 gap-3">
          <label className={cx(rotuloCampo, 'col-span-2 celular:col-span-3')}>
            Disciplina
            <select value={disciplinaId} onChange={(e) => (setDisciplinaId(e.target.value), setTopicoId(''))} className={campoBase}>
              {materias.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={cx(rotuloCampo, 'celular:col-span-3')}>
            Duração (min)
            <input type="number" min={bateria ? 0 : 1} max={1440} inputMode="numeric" value={duracao} onChange={(e) => setDuracao(lerInteiro(e.target.value))} className={cx(campoBase, 'num')} />
          </label>
          <label className={cx(rotuloCampo, 'col-span-2 celular:col-span-3')}>
            Tópico
            <select value={topicoId} onChange={(e) => setTopicoId(e.target.value)} className={campoBase}>
              <option value="">Sem tópico</option>
              {assuntos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
          <label className={cx(rotuloCampo, 'celular:col-span-3')}>
            Data e hora
            <input type="datetime-local" value={quando} onChange={(e) => e.target.value && setQuando(e.target.value)} className={cx(campoBase, 'num')} />
          </label>
          {bateria && (
            <>
              {quantidade('Certas', certas, setCertas, 'text-ok-tx')}
              {quantidade('Erradas', erradas, setErradas, 'text-al-tx')}
              {quantidade('Em branco', brancos, setBrancos, 'text-mu')}
            </>
          )}
        </div>

        {bateria && (
          <>
            <Segmentado
              rotulo="Formato das questões"
              valor={formato}
              onChange={setFormato}
              opcoes={[
                { v: 'ce', r: 'Certo ou Errado' },
                { v: 'me', r: 'Múltipla escolha' }
              ]}
            />
            <div className="flex flex-col gap-2">
              <div className="flex justify-between text-[13px]">
                <span className="text-mu">Causas dos erros</span>
                <b className={causasOk ? 'text-ok-tx' : 'text-al-tx'}>
                  {soma} de {erradas} erros classificados
                </b>
              </div>
              <div className="grid grid-cols-2 gap-1.5 celular:grid-cols-1">
                {CAUSAS.map((c) => (
                  <div key={c} className="flex items-center justify-between gap-1.5 rounded-lg border border-bd py-1 pr-1 pl-2.5 text-[13px]">
                    <span>{NOMES_CAUSAS[c]}</span>
                    <span className="flex items-center gap-0.5">
                      <button type="button" aria-label={`Diminuir ${NOMES_CAUSAS[c]}`} onClick={() => setCausas((x) => ({ ...x, [c]: Math.max(0, x[c] - 1) }))} className="h-7 w-7 cursor-pointer rounded-md border-0 bg-neutro-bg text-tx">
                        −
                      </button>
                      <b className="num w-[22px] text-center" aria-label={`${NOMES_CAUSAS[c]}: ${causas[c]}`}>
                        {causas[c]}
                      </b>
                      <button type="button" aria-label={`Aumentar ${NOMES_CAUSAS[c]}`} onClick={() => setCausas((x) => ({ ...x, [c]: x[c] + 1 }))} className="h-7 w-7 cursor-pointer rounded-md border-0 bg-neutro-bg text-tx">
                        +
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <section aria-labelledby="h-muda" className="flex flex-col gap-2 rounded border border-bd bg-sf2 px-3.5 py-3">
              <h3 id="h-muda" className="m-0 text-[13px] font-bold">
                O que muda ao salvar
              </h3>
              {previa && <Mudancas p={previa} reguaMe={config?.reguaMe ?? 0.7} />}
              <span className="text-xs leading-normal text-mu">O que esta bateria pediu de reforço é refeito com os números novos; reforço já feito só muda se você alterar a duração. Se ela disparou um Falso Domínio, ele é desfeito e avaliado de novo.</span>
            </section>
          </>
        )}

        <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} />

        {duracao !== item.duracaoMin && <AvisoDoCard id={item.id} duracaoMin={duracao} className="rounded-lg border border-al bg-al-bg px-3 py-2" />}

        {erro && (
          <p role="alert" className="m-0 rounded-lg border border-al bg-al-bg px-3 py-2 text-[13px] text-tx">
            {erro}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5">
          <span className="flex-1 text-xs text-mu toque:invisible">Ctrl Enter salva · Esc fecha</span>
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar} disabled={salvando || (bateria && !causasOk)}>
            Salvar alterações
          </Botao>
        </div>
      </div>
    </Modal>
  )
}

function Mudancas({ p, reguaMe }: { p: PreviaEdicao; reguaMe: number }) {
  // 6.21: o acerto é o líquido no Certo ou Errado e certas ÷ total na múltipla escolha
  const nomeAcerto = (f: 'ce' | 'me') => (f === 'me' ? 'acerto' : 'líquido')
  const linhas: { nome: string; antes: string; depois: string; igual: boolean; cor: string }[] = [
    ...(p.antes.formato !== p.depois.formato ? [{ nome: 'Formato', antes: nomeDoFormato(p.antes.formato), depois: nomeDoFormato(p.depois.formato), igual: false, cor: 'text-tx' }] : []),
    {
      nome: p.depois.formato === 'me' ? 'Acerto' : 'Acerto líquido',
      antes: p.antes.formato === p.depois.formato ? formatarPct(p.antes.al) : `${formatarPct(p.antes.al)} ${nomeAcerto(p.antes.formato)}`,
      depois: p.antes.formato === p.depois.formato ? formatarPct(p.depois.al) : `${formatarPct(p.depois.al)} ${nomeAcerto(p.depois.formato)}`,
      igual: p.antes.formato === p.depois.formato && formatarPct(p.antes.al) === formatarPct(p.depois.al),
      cor: p.depois.al === null ? 'text-mu' : p.depois.al >= (p.depois.formato === 'me' ? reguaMe : 0.5) ? 'text-ok-tx' : 'text-al-tx'
    },
    {
      nome: 'Reforço',
      antes: p.antes.reforco ? `${NOME_NIVEL[p.antes.reforco]} (pendente)` : 'nenhum pendente',
      depois: p.depois.reforco ? (p.depois.reforco === p.antes.reforco ? `continua ${NOME_NIVEL[p.depois.reforco]}` : NOME_NIVEL[p.depois.reforco]) : 'nenhum reforço',
      igual: p.antes.reforco === p.depois.reforco,
      cor: p.depois.reforco ? 'text-tx' : 'text-ok-tx'
    },
    { nome: 'Questões', antes: String(p.antes.questoes), depois: String(p.depois.questoes), igual: p.antes.questoes === p.depois.questoes, cor: 'text-tx' }
  ]
  return (
    <div className="flex flex-col gap-1.5">
      {linhas.map((l) => (
        <div key={l.nome} className="grid grid-cols-[130px_minmax(0,1fr)_20px_minmax(0,1fr)] items-baseline gap-2 text-[13px]">
          <span className="text-mu">{l.nome}</span>
          <span className={cx('num text-mu', !l.igual && 'line-through')}>{l.antes}</span>
          <span aria-hidden className="text-mu">
            →
          </span>
          <b className={cx('num', l.cor)}>{l.depois}</b>
        </div>
      ))}
      {p.antes.falsoDominio && <span className="text-xs text-al-tx">Essa bateria participou de uma mudança de nível: ao salvar, ela é desfeita e o Falso Domínio é avaliado de novo.</span>}
    </div>
  )
}
