// SPEC 6.15 — card aberto: detalhes, motivo, Bizu, material e registro do estudo (com tempo real e "parei no meio").
import { assuntosParaEscolher, continuarDe, diaDeEstudo, docVazio, temPaginas, textoPrazo, type TipoAtividade } from '@pf/core-engine'
import { Check, ExternalLink, Lightbulb, Pencil, Star, ChevronDown, ChevronUp, Timer, Trash2, Undo2, Unlink, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Bizu, CicloVisao, DetalheBloco, DisciplinaEdital, UltimaAnotacao } from '../../../shared/canais'
import { pf } from '../api'
import { recursos } from '../recursos'
import { materiaDoCardTrocada, travaDeMateria } from '../cronometro'
import { useEstado } from '../estado'
import { useFormato, useLarga } from '../formato-tela'
import { useVoltar } from '../voltar'
import { deCampo, dataCurta, formatarPct, horas, paraCampo } from '../formato'
import { chipItem, DIAS_CURTOS, rotuloItem } from '../itens'
import { edicaoDaVolta, mudarDeLugar, pendentesDaVolta, vizinhasDaSessao } from '../volta-edicao'
import { useBaixa } from './baixa'
import { BarraDoBloco } from './calendario/entrada'
import { TravaAviso } from './trava-aviso'
import { VisorBizu } from './bizu/visor'
import { materiaExcluida } from './extras/contas'
import { Markdown } from './markdown'
import { Modal } from './modal'
import { MoverPara } from './mover-para'
import { AVISO_SEM_MATERIA, MATERIA_DO_CARD_EXCLUIDA, RevisaoMarcada } from './revisao-marcada'
import { Botao, campoBase, cx, lerInteiro } from './ui'
import { HorarioDoBloco } from './horario-do-bloco'
import { useComecarCard } from './comecar-card'
import { avisoMarcadas, avisoSaem } from '../revisoes-textos'
import { erroDaEscolha, MarcarRevisoes, pedidoDe, SEM_REVISOES, useMarcadas } from './marcar-revisoes'
import { anotacaoDe, camposDe, erroDaAnotacao } from '../anotacao-textos'
import { AnotacaoDaSessao, CamposAnotacao, UltimaVez, useAnotacao } from './anotacao'

const TIPOS_EDICAO: { v: TipoAtividade; r: string }[] = [
  { v: 'teoria', r: 'Teoria' },
  { v: 'mapeamento', r: 'Mapeamento' },
  { v: 'lei_seca', r: 'Lei Seca' },
  { v: 'questoes', r: 'Questões' },
  { v: 'revisao', r: 'Revisão' },
  { v: 'teste', r: 'Teste' }
]

type Props = {
  itemId: string
  /** último dia do cronograma */
  fim: string
  hoje: string
  agora: string
  onFechar(): void
  /** recarrega a semana depois de qualquer mudança */
  onMudou(): void
  mover(id: string, data: string | null, ordem: number): void
  /** sempre como janela: para telas sem coluna onde encostar o painel */
  emJanela?: boolean
  /** 6.43: aberto pelo Mural para registrar: vai direto aos minutos */
  irParaRegistro?: boolean
}

function EditarCard({ d, topicos: doCard, excluidos, onFechar, onSalvo }: { d: DetalheBloco; topicos: DisciplinaEdital['topicos']; excluidos: DisciplinaEdital['excluidos']; onFechar(): void; onSalvo(): void }) {
  const { avisar, disciplinas, crono, setCrono } = useEstado()
  const i = d.item
  const noRelogio = travaDeMateria(crono, i.id)
  const [duracao, setDuracao] = useState(i.duracaoMin)
  const [tipo, setTipo] = useState<TipoAtividade>(i.activityType ?? 'teoria')
  const [topicoId, setTopicoId] = useState(i.topicoId ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const atividade = i.kind === 'activity'
  const [disciplinaId, setDisciplinaId] = useState(i.disciplinaId ?? '')
  const [topicos, setTopicos] = useState(doCard)
  const [trava, setTrava] = useState<string | null>(null)
  const trocou = disciplinaId !== (i.disciplinaId ?? '')
  const comEstudo = d.sessoes.length > 0 || d.registradoMin > 0
  useEffect(() => {
    if (!trocou) return setTopicos(doCard)
    let vale = true
    void pf('editalProgresso')
      .then((ds) => vale && setTopicos(ds.find((x) => x.id === disciplinaId)?.topicos ?? []))
      .catch(() => vale && setTopicos([]))
    return () => void (vale = false)
  }, [disciplinaId, trocou, doCard])
  useEffect(() => setTrava(null), [disciplinaId, topicoId, tipo])
  const salvar = (confirmado = false) => {
    setErro(null)
    setTrava(null)
    void pf('itemEditar', i.id, {
      duracaoMin: duracao,
      ...(atividade ? { tipo, topicoId: topicoId || null } : {}),
      ...(trocou ? { disciplinaId } : {}),
      ...(confirmado ? { confirmado } : {})
    })
      .then((r) => {
        if (!r.ok) return r.trava ? setTrava(r.mensagem) : setErro(r.mensagem)
        if (trocou) setCrono((c) => materiaDoCardTrocada(c, i.id, disciplinaId))
        avisar('ok', 'Card atualizado.')
        onSalvo()
      })
      .catch((e: Error) => setErro(e.message))
  }
  const rotulo = 'flex flex-col gap-1.5 text-[13px] text-mu'
  return (
    <Modal titulo="Editar card" onFechar={onFechar} largura={520}>
      <div onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (e.preventDefault(), salvar())} className="flex flex-col gap-3.5">
        {atividade && !i.revisaoMarcada && (
          <label className={rotulo}>
            Matéria
            <select value={disciplinaId} disabled={comEstudo || !!noRelogio} onChange={(e) => (setDisciplinaId(e.target.value), setTopicoId(''))} className={cx(campoBase, 'disabled:opacity-60')}>
              {!disciplinas.some((x) => x.id === i.disciplinaId) && <option value={i.disciplinaId ?? ''}>{i.disciplina}</option>}
              {disciplinas.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nome}
                </option>
              ))}
            </select>
            <small className="text-xs">{comEstudo ? 'Este card tem estudo registrado: desfaça o registro para trocar a matéria.' : noRelogio ? noRelogio : 'Ao trocar a matéria, o tópico recomeça em “Sem tópico”.'}</small>
          </label>
        )}
        <label className={rotulo}>
          Duração (min)
          <input type="number" min={1} max={1440} value={duracao} onChange={(e) => setDuracao(lerInteiro(e.target.value))} className={cx(campoBase, 'num w-28')} />
        </label>
        {atividade && (
          <>
            <label className={rotulo}>
              Tipo
              <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoAtividade)} className={campoBase}>
                {i.activityType === 'livre' && <option value="livre">Estudo livre</option>}
                {TIPOS_EDICAO.map((t) => (
                  <option key={t.v} value={t.v}>
                    {t.r}
                  </option>
                ))}
              </select>
            </label>
            <label className={rotulo}>
              Tópico
              <select value={topicoId} onChange={(e) => setTopicoId(e.target.value)} className={campoBase}>
                <option value="">Sem tópico (escolho na hora)</option>
                {/* 6.40: o assunto do card, se foi excluído, continua escolhido */}
                {assuntosParaEscolher(topicos, excluidos, trocou ? null : i.topicoId).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.titulo}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {trava && <TravaAviso mensagem={trava} onConfirmar={() => salvar(true)} onEscolher={() => setTrava(null)} />}
        {erro && (
          <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={() => salvar()} disabled={duracao < 1}>
            Salvar
          </Botao>
        </div>
      </div>
    </Modal>
  )
}

/** No celular e no tablet em pé o card é uma janela; no tablet deitado e no computador, fica ao lado do calendário. */
export function useCardEmJanela(): boolean {
  const formato = useFormato()
  const larga = useLarga()
  return formato === 'celular' || (formato === 'tablet' && !larga)
}

export function PainelBloco({ itemId, fim: ultimoDia, hoje, agora, onFechar, onMudou, mover, emJanela, irParaRegistro }: Props) {
  const { disciplinas, avisar, recarregar, navegar, setPreBateria, abrirBizu, versaoBizu } = useEstado()
  const comecarCard = useComecarCard(() => undefined)
  const [d, setD] = useState<DetalheBloco | null>(null)
  // o do assunto (páginas) ou, em bloco sem assunto, o texto antigo em Markdown
  const [bizu, setBizu] = useState<{ paginas: Bizu['paginas'] } | { antigo: string } | null>(null)
  const [topicos, setTopicos] = useState<DisciplinaEdital['topicos']>([])
  const [excluidos, setExcluidos] = useState<DisciplinaEdital['excluidos']>([])
  const [minutos, setMinutos] = useState(60)
  const campoMinutos = useRef<HTMLInputElement>(null)
  const [fim, setFim] = useState<'terminei' | 'parei'>('parei')
  const [quando, setQuando] = useState<string | null>(null)
  const [soTempo, setSoTempo] = useState(false)
  const [escolhaDisc, setEscolhaDisc] = useState('')
  const [escolhaTopico, setEscolhaTopico] = useState('')
  const [escolhaTipo, setEscolhaTipo] = useState<TipoAtividade>('teoria')
  const [editando, setEditando] = useState(false)
  const [excluir, setExcluir] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [versao, setVersao] = useState(0)
  const [anotacao, setAnotacao] = useAnotacao()
  const [ultima, setUltima] = useState<UltimaAnotacao | null>(null)
  const campoAgora = useMemo(() => paraCampo(new Date().toISOString()), [])
  const [escolha, setEscolha] = useState(SEM_REVISOES)
  const { desfazer: soltarBaixa } = useBaixa()
  // 6.17: a volta, para a posição do card nela
  const [ciclo, setCiclo] = useState<CicloVisao | null>(null)

  const ler = useCallback(
    () =>
      pf('blocoDetalhe', itemId)
        .then(setD)
        .catch((e: Error) => avisar('erro', e.message)),
    [itemId, avisar]
  )
  useEffect(() => {
    setD(null)
    setExcluir(false)
    setSoTempo(false)
    setQuando(null)
    setEscolha(SEM_REVISOES)
    setAnotacao(camposDe(null, anotacao.modo))
  }, [itemId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => void ler(), [ler, versao])

  const item = d?.item
  useEffect(() => {
    if (!item) return
    const ler = item.topicoId ? pf('bizuAbrir', item.topicoId).then((r) => ({ paginas: r.paginas })) : pf('bizuAntigoDoBloco', item.id).then((antigo) => ({ antigo }))
    void ler.then(setBizu).catch(() => setBizu(null))
  }, [item?.id, item?.topicoId, versao, versaoBizu]) // eslint-disable-line react-hooks/exhaustive-deps
  const daVolta = item?.volta !== undefined && item.volta !== null && item.status === 'pendente'
  useEffect(() => {
    if (!daVolta) return setCiclo(null)
    let vale = true
    void pf('semanaLer')
      .then((s) => vale && setCiclo(s.ciclo))
      .catch(() => {})
    return () => void (vale = false)
  }, [daVolta, item?.id, versao])
  const paginaDoBizu = bizu && 'paginas' in bizu ? (bizu.paginas.find((p) => !docVazio(p.conteudo)) ?? null) : null
  const temBizu = !!paginaDoBizu || !!(bizu && 'antigo' in bizu && bizu.antigo)
  const disciplinaId = item?.disciplinaId ?? escolhaDisc
  useEffect(() => {
    if (!disciplinaId) return setTopicos([])
    void pf('editalProgresso')
      .then((ds) => {
        const m = ds.find((x) => x.id === disciplinaId)
        setTopicos(m?.topicos ?? [])
        setExcluidos(m?.excluidos ?? [])
      })
      .catch(() => setTopicos([]))
  }, [disciplinaId])
  useEffect(() => {
    if (!item) return
    const falta = item.duracaoMin - (item.status === 'pendente' ? (item.concluidoMin ?? 0) : 0)
    setMinutos(Math.max(1, falta))
    setFim(item.kind === 'reinforcement' ? 'parei' : item.volta !== null ? 'terminei' : 'terminei')
  }, [item?.id, item?.duracaoMin, item?.concluidoMin, item?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  // 6.4: no bloco livre e no aprofundamento, o assunto é o escolhido aqui
  const assunto = !item ? null : item.activityType === 'livre' || item.kind === 'deepening' ? escolhaTopico || null : item.topicoId
  const marcadas = useMarcadas(item ? (disciplinaId ?? '') : '', assunto, versao)
  const diaEstudo = diaDeEstudo(quando ? deCampo(quando) : new Date())

  const janela = useCardEmJanela() || !!emJanela
  // como janela, quem cuida do voltar é o Modal
  useVoltar(!janela, onFechar)

  useEffect(() => {
    // o Esc da janela do Bizu não chega aqui: ela o intercepta antes
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !editando && onFechar()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [onFechar, editando])

  // o painel carrega antes de ter os campos; a janela põe o foco nela primeiro, daí o quadro de espera
  const pronto = !!d
  useEffect(() => {
    if (!irParaRegistro || !pronto) return
    const q = requestAnimationFrame(() => {
      campoMinutos.current?.scrollIntoView({ block: 'center' })
      campoMinutos.current?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(q)
  }, [irParaRegistro, pronto, itemId])

  if (!d || !item)
    return janela ? (
      <>
        <Modal titulo="Card" onFechar={onFechar} largura={520}>
          <p className="m-0 text-sm text-mu">Carregando…</p>
        </Modal>
      </>
    ) : (
      <aside className="sticky top-4 w-[360px] flex-none rounded border border-bd bg-sf p-4 text-sm text-mu">Carregando…</aside>
    )

  const naoCumprido = item.status === 'nao_cumprido'
  const pendente = item.status === 'pendente' || item.status === 'adiado' || naoCumprido
  const reforco = item.kind === 'reinforcement'
  const aprofundamento = item.kind === 'deepening'
  const livre = item.activityType === 'livre'
  const bateria = item.activityType === 'questoes' || item.activityType === 'teste'
  const feitoAntes = pendente ? (item.concluidoMin ?? 0) : 0
  const falta = Math.max(0, item.duracaoMin - feitoAntes)
  const dia = item.data ? `${DIAS_CURTOS[(new Date(`${item.data}T12:00:00Z`).getUTCDay() + 6) % 7]!.toUpperCase()} ${Number(item.data.slice(8))}` : 'BANDEJA'
  const titulo = aprofundamento ? 'Aprofundamento: você escolhe' : `${item.disciplina ?? ''}${item.topico ? ` · ${item.topico}` : ''}`
  const emCiclo = item.volta !== null
  const podeExcluir = pendente && !reforco
  const mostraTempo = pendente && (!bateria || soTempo)
  const incidencia = d.incidencia
  const motivos = [...d.motivos, ...(reforco && item.expiresAt ? [textoPrazo(item.expiresAt, agora)] : [])]
  const rapidos = [...new Set([15, 30, 45, 60, falta].filter((x) => x > 0 && x <= 1440))].sort((a, b) => a - b)
  const precisaDisciplina = aprofundamento && !escolhaDisc
  // 6.39: o tipo que o registro vai gravar decide se há páginas
  const comPaginas = temPaginas(reforco ? 'reforco' : livre ? escolhaTipo : item.activityType)
  // o card que sobrou de uma extra excluída é histórico: registro, bateria e cronômetro iriam para ela
  const semMateria = materiaExcluida(disciplinas, item.disciplinaId)

  const atualizar = () => {
    setVersao((v) => v + 1)
    onMudou()
  }

  const registrar = () => {
    if (salvando || minutos < 1 || precisaDisciplina) return
    const falta = erroDaEscolha(escolha, diaDeEstudo(new Date()), marcadas)
    if (falta) return avisar('erro', falta)
    const erroAnotado = erroDaAnotacao(anotacao, comPaginas)
    if (erroAnotado) return avisar('erro', erroAnotado)
    const anotado = anotacaoDe(anotacao, comPaginas)
    setSalvando(true)
    const pedido = pedidoDe(escolha, diaEstudo, diaDeEstudo(new Date()), marcadas)
    void pf('blocoRegistrar', {
      itemId,
      minutos,
      terminou: reforco ? false : fim === 'terminei',
      ...(quando ? { iniciadaEm: deCampo(quando) } : {}),
      ...(aprofundamento ? { disciplinaId: escolhaDisc } : {}),
      ...(livre || aprofundamento ? { topicoId: escolhaTopico || null } : {}),
      ...(livre ? { tipo: escolhaTipo } : {}),
      ...(pedido ? { revisoes: pedido } : {}),
      ...(anotado ? { anotacao: anotado } : {})
    })
      .then((r) => {
        const partes = [`${horas(minutos)} registrados.`]
        if (r.sobraMin > 0) partes.push(`Os ${r.sobraMin} min que faltaram viraram um card na bandeja.`)
        if (!r.concluido && r.pendenteMin > 0) partes.push(`Faltam ${r.pendenteMin} min.`)
        if (pedido) partes.push(avisoMarcadas(pedido.datas.length))
        avisar('ok', partes.join(' '))
        setEscolha(SEM_REVISOES)
        setAnotacao(camposDe(null, anotacao.modo))
        atualizar()
        void recarregar()
      })
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setSalvando(false))
  }

  const lancarBateria = () => {
    setPreBateria({ disciplinaId: disciplinaId, duracaoMin: Math.max(1, falta), iniciadaEm: new Date(Date.now() - Math.max(1, falta) * 60_000).toISOString(), source: 'manual', topicoId: item.topicoId, metaItemId: item.id })
    navegar('bateria')
  }

  // 6.42: o bloco vai como destino da baixa, e não como card ligado à bateria
  const lancarMisto = () => {
    const total = Math.max(2, falta)
    setPreBateria({ misto: true, disciplinaId: disciplinaId, duracaoMin: total, iniciadaEm: new Date(Date.now() - total * 60_000).toISOString(), source: 'manual', topicoId: item.topicoId, blocoId: item.id })
    navegar('bateria')
  }

  const abrirNoCronometro = () => comecarCard.abrirNoCronometro({ ...item, disciplinaId, disciplina: disciplinas.find((x) => x.id === disciplinaId)?.nome ?? item.disciplina, faltaMin: falta })

  const desfazer = () => {
    // as revisões que este registro marcou saem junto: avisa antes
    if (d.revisoesPendentes > 0 && !window.confirm(`Desfazer o registro deste card? ${avisoSaem(d.revisoesPendentes)}`)) return
    void pf('blocoDesfazer', itemId)
      .then(() => (avisar('ok', 'Registro desfeito. O card voltou a pendente.'), atualizar(), recarregar()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const apagar = () => {
    if (!excluir) return setExcluir(true)
    void pf('itemExcluir', itemId)
      .then(() => (avisar('ok', 'Card excluído.'), onMudou(), onFechar()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const naVolta = ciclo && vizinhasDaSessao(ciclo, item.id)
  const mudarNaVolta = (passo: -1 | 1) => {
    if (!ciclo || !naVolta || salvando) return
    setSalvando(true)
    void pf('voltaSalvar', edicaoDaVolta(ciclo, mudarDeLugar(pendentesDaVolta(ciclo), naVolta.posicao, naVolta.posicao + passo)))
      .then((r) => (r.ok || avisar('erro', r.mensagem), atualizar()))
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setSalvando(false))
  }

  const secao = 'flex flex-col gap-2 border-t border-bd pt-3'
  const sobre = 'num text-[11px] font-medium text-mu'

  const conteudo = item.revisaoMarcada ? (
    <RevisaoMarcada
      key={item.id}
      d={d}
      hoje={hoje}
      versao={versao}
      encostado={!janela}
      semMateria={semMateria}
      onFechar={onFechar}
      onMudou={atualizar}
      onExcluida={() => (onMudou(), onFechar())}
      mover={(data) => (mover(item.id, data, 99), setVersao((v) => v + 1))}
    />
  ) : (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className={sobre}>
          {naVolta ? `SESSÃO ${naVolta.numero} DE ${naVolta.total}` : dia}
          {emCiclo ? ` · VOLTA ${item.volta}` : ''}
          {item.continuacao ? ' · CONTINUAÇÃO' : ''}
        </span>
        {!janela && (
          <button type="button" onClick={onFechar} className="flex h-7 cursor-pointer items-center gap-1 rounded-md border border-bd bg-transparent px-2 text-xs text-mu hover:text-tx">
            <X size={13} aria-hidden /> <span className="toque:hidden">Esc</span>
            <span className="hidden toque:inline">Fechar</span>
          </button>
        )}
      </div>
      <h2 className="m-0 font-titulo text-[19px] leading-tight font-bold">{titulo}</h2>
      <div className="flex flex-wrap gap-1.5">
        <span className={cx('rounded px-2 py-0.5 text-[11px] font-semibold', chipItem(item))}>
          {rotuloItem(item)} · {item.duracaoMin} min
        </span>
        {item.daPessoa && (
          <span className="rounded bg-gold-bg px-2 py-0.5 text-[11px] font-semibold text-gold-tx" title="Refazer cronograma não tira este bloco">
            Seu
          </span>
        )}
        {incidencia?.nivel === 'alta' && <span className="rounded bg-gold-bg px-2 py-0.5 text-[11px] font-semibold text-gold-tx">Mais cobrado</span>}
        {incidencia && incidencia.nivel !== 'alta' && <span className="rounded bg-neutro-bg px-2 py-0.5 text-[11px] font-semibold text-tx">Incidência {incidencia.nivel === 'media' ? 'média' : 'baixa'}</span>}
        {item.status === 'concluido' && <span className="rounded bg-ok-bg px-2 py-0.5 text-[11px] font-semibold text-ok-tx">{item.parcial ? 'Parei no meio' : 'Feito'}</span>}
      </div>

      {item.horario !== undefined && <HorarioDoBloco key={item.id} item={item} sessoes={d.sessoes} versao={versao} onMudou={atualizar} />}

      {pendente && !!item.data && item.data < hoje && (
        <p className="m-0 rounded-md border border-dashed border-mu px-3 py-2 text-[13px] leading-snug">
          <strong>Não cumprido</strong> no dia previsto{naoCumprido ? '.' : ', mas ainda dá para remarcar: escolha um dia abaixo ou registre o estudo agora.'}
        </p>
      )}

      <div className="flex flex-col gap-1 rounded-lg border border-bd bg-sf2 px-3 py-2.5">
        <strong className="text-[13px]">Por que este bloco</strong>
        <span className="text-[13px] leading-snug text-mu">{motivos.join(' · ') || '—'}</span>
        {incidencia && <span className="text-[11px] text-mu">{incidencia.origem === 'usuario' ? 'Incidência ajustada por você.' : incidencia.fonte ? `Fonte: ${incidencia.fonte}.` : ''}</span>}
      </div>

      {/* ---------- registrar ---------- */}
      {pendente && semMateria && <p className={AVISO_SEM_MATERIA}>{MATERIA_DO_CARD_EXCLUIDA}</p>}
      {pendente && !semMateria && (
        <section aria-label="Registrar estudo" className="flex flex-col gap-2.5">
          <span className={sobre}>Registrar estudo</span>
          {feitoAntes > 0 && (
            <span className="text-xs text-mu">
              Já registrado: {feitoAntes} de {item.duracaoMin} min · faltam {horas(falta)}.
              <BarraDoBloco feito={feitoAntes} previsto={item.duracaoMin} />
            </span>
          )}
          {aprofundamento && (
            <label className="flex flex-col gap-1 text-xs text-mu">
              Disciplina estudada
              <select value={escolhaDisc} onChange={(e) => (setEscolhaDisc(e.target.value), setEscolhaTopico(''))} className={campoBase}>
                <option value="">Escolha…</option>
                {disciplinas.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          {livre && (
            <div className="flex gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-mu">
                O que foi
                <select value={escolhaTipo} onChange={(e) => setEscolhaTipo(e.target.value as TipoAtividade)} className={campoBase}>
                  <option value="teoria">Teoria</option>
                  <option value="mapeamento">Mapeamento</option>
                  <option value="lei_seca">Lei Seca</option>
                  <option value="questoes">Questões</option>
                  <option value="revisao">Revisão</option>
                </select>
              </label>
            </div>
          )}
          {(livre || aprofundamento) && (
            <label className="flex flex-col gap-1 text-xs text-mu">
              Tópico (opcional)
              <select value={escolhaTopico} onChange={(e) => setEscolhaTopico(e.target.value)} className={campoBase}>
                <option value="">Sem tópico</option>
                {topicos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.titulo}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* a chave relê depois de registrar: o reforço continua aberto, e a última passou a ser a de agora */}
          {!precisaDisciplina && <UltimaVez key={d.sessoes.length} disciplinaId={disciplinaId ?? ''} topicoId={assunto} onUltima={setUltima} />}

          {bateria && !soTempo && (
            <>
              <p className="m-0 text-[13px] leading-snug text-mu">Questões contam no placar: lance a bateria e este card é concluído junto.</p>
              <Botao variante="primario" onClick={lancarBateria}>
                Lançar bateria deste card
              </Botao>
              <button type="button" onClick={() => setSoTempo(true)} className="cursor-pointer self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx">
                Registrar só o tempo
              </button>
            </>
          )}

          {mostraTempo && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={1440}
                  ref={campoMinutos}
                  aria-label="Minutos estudados"
                  value={minutos || ''}
                  onChange={(e) => setMinutos(lerInteiro(e.target.value))}
                  onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && (e.preventDefault(), registrar())}
                  className={cx(campoBase, 'num w-[84px] text-xl font-bold')}
                />
                <span className="text-xs text-mu">min de {falta}</span>
                <span className="flex flex-wrap gap-1">
                  {rapidos.map((r) => (
                    <button
                      key={r}
                      type="button"
                      aria-pressed={minutos === r}
                      onClick={() => setMinutos(r)}
                      className={cx('num h-[38px] min-w-[34px] toque:min-w-11 cursor-pointer rounded-md border px-1.5 text-xs font-bold', minutos === r ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-tx hover:bg-hv')}
                    >
                      {r}
                    </button>
                  ))}
                </span>
              </div>
              <CamposAnotacao valor={anotacao} onChange={setAnotacao} comPaginas={comPaginas} continuar={ultima && continuarDe(ultima)} />
              {!reforco && (
                <div role="radiogroup" aria-label="Como terminou" className="flex flex-col gap-1.5">
                  {(
                    [
                      { v: 'terminei', t: 'Terminei o conteúdo', s: item.topicoId ? 'O tópico conta como visto no edital.' : 'Fecha o card, mesmo com menos tempo.' },
                      { v: 'parei', t: 'Parei no meio', s: emCiclo ? 'O que faltou continua como a próxima sessão.' : 'O que faltou vira um card na bandeja (se passar de 15 min).' }
                    ] as const
                  ).map((o) => (
                    <button
                      key={o.v}
                      type="button"
                      role="radio"
                      aria-checked={fim === o.v}
                      onClick={() => setFim(o.v)}
                      className={cx('flex cursor-pointer flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left', fim === o.v ? 'border-gold bg-gold-bg' : 'border-bd bg-transparent hover:bg-hv')}
                    >
                      <span className="flex items-center gap-2 text-[13px] font-semibold text-tx">
                        <span className={cx('flex h-3.5 w-3.5 items-center justify-center rounded-full border-2', fim === o.v ? 'border-gold' : 'border-mu')}>
                          {fim === o.v && <span className="h-1.5 w-1.5 rounded bg-gold" />}
                        </span>
                        {o.t}
                      </span>
                      <span className="pl-[22px] text-xs leading-snug text-mu">{o.s}</span>
                    </button>
                  ))}
                </div>
              )}
              {reforco && <p className="m-0 text-xs leading-snug text-mu">Reforço não se divide: o que faltar continua pendente, com o mesmo prazo.</p>}
              {quando === null ? (
                <button type="button" onClick={() => setQuando(campoAgora)} className="cursor-pointer self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx">
                  Estudei em outro momento (tablet, ontem…)
                </button>
              ) : (
                <label className="flex flex-col gap-1 text-xs text-mu">
                  Quando estudei (início)
                  <input type="datetime-local" max={campoAgora} value={quando} onChange={(e) => setQuando(e.target.value)} className={cx(campoBase, 'num')} />
                </label>
              )}
              {!precisaDisciplina && <MarcarRevisoes topicoId={assunto} diaEstudo={diaEstudo} marcadas={marcadas} valor={escolha} onChange={setEscolha} />}
              <div className="flex flex-wrap gap-2">
                <Botao variante="primario" onClick={registrar} disabled={salvando || minutos < 1 || precisaDisciplina} className="w-full whitespace-nowrap">
                  <Check size={15} aria-hidden /> Registrar {minutos || 0} min
                </Botao>
                {!aprofundamento && (
                  <Botao onClick={abrirNoCronometro} className="w-full">
                    <Timer size={15} aria-hidden /> Cronômetro
                  </Botao>
                )}
              </div>
            </>
          )}
          {item.kind === 'activity' && !item.revisaoMarcada && (item.activityType === 'teoria' || item.activityType === 'questoes') && (
            <Botao onClick={lancarMisto} className="w-full">
              Fiz teoria e questões
            </Botao>
          )}
        </section>
      )}

      {/* ---------- já registrado ---------- */}
      {!pendente && d.registradoMin > 0 && (
        <section aria-label="Registro" className={secao}>
          <span className={sobre}>Registrado</span>
          <span className="text-[13px]">
            <strong className="num">{horas(d.registradoMin)}</strong> de {horas(item.duracaoMin)} previstos{item.parcial ? ' · parei no meio' : ''}.
          </span>
        </section>
      )}
      {d.sessoes.length > 0 && (
        <div className="flex flex-col gap-1">
          {d.sessoes.map((s) => (
            <span key={s.id} className="num text-xs text-mu [overflow-wrap:anywhere]">
              {dataCurta(new Date(s.quando))} · {horas(s.minutos)}
              <AnotacaoDaSessao a={s} />
            </span>
          ))}
          {d.podeDesfazer && (
            <button type="button" onClick={desfazer} className="mt-0.5 flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx">
              <Undo2 size={12} aria-hidden /> Desfazer registro
            </button>
          )}
          {d.comBaixa && (
            <button
              type="button"
              title="O estudo fica avulso no Histórico, e o bloco volta a aberto"
              onClick={() => void soltarBaixa(d.sessoes.map((s) => s.id)).then((ok) => ok && atualizar())}
              className="mt-0.5 flex cursor-pointer items-center gap-1 self-start border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx"
            >
              <Unlink size={12} aria-hidden /> Não era esse
            </button>
          )}
        </div>
      )}

      {/* ---------- Bizu, material, histórico ---------- */}
      {!aprofundamento && (
        <section aria-label="Bizu" className={secao}>
          <div className="flex items-center justify-between">
            <span className={sobre}>Bizu</span>
            <button type="button" onClick={() => abrirBizu(item.topicoId ? { topicoId: item.topicoId } : { metaItemId: item.id, disciplinaId: item.disciplinaId!, disciplina: item.disciplina ?? '' })} className="flex cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-xs text-mu underline hover:text-tx">
              <Lightbulb size={12} aria-hidden /> {temBizu ? 'Abrir' : 'Escrever'}
            </button>
          </div>
          {paginaDoBizu ? (
            <>
              <VisorBizu doc={paginaDoBizu.conteudo} className="bizu-previa" />
              {bizu && 'paginas' in bizu && bizu.paginas.length > 1 && <span className="text-xs text-mu">{bizu.paginas.length} páginas neste Bizu</span>}
            </>
          ) : bizu && 'antigo' in bizu && bizu.antigo ? (
            <Markdown texto={bizu.antigo} />
          ) : (
            <span className="text-[13px] text-mu">Sem Bizu ainda.</span>
          )}
        </section>
      )}
      <div className="flex flex-col gap-1.5 border-t border-bd pt-3 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-mu">Material</span>
          {item.materialPath && !recursos().abrirArquivo ? (
            <span className="truncate">{item.materialPath.split(/[\\/]/).at(-1)}</span>
          ) : item.materialPath ? (
            <button type="button" onClick={() => void pf('abrirArquivo', item.materialPath!).catch((e: Error) => avisar('erro', e.message))} className="flex min-w-0 cursor-pointer items-center gap-1 border-0 bg-transparent p-0 text-fed-tx underline">
              <span className="truncate">{item.materialPath.split(/[\\/]/).at(-1)}</span>
              <ExternalLink size={12} className="flex-none" aria-hidden />
            </button>
          ) : (
            <span className="text-mu">nenhum vinculado</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-mu">Última bateria do tópico</span>
          <span className="num">{d.ultimaBateria ? `${d.ultimaBateria.N} itens · ${formatarPct(d.ultimaBateria.AL)}${d.ultimaBateria.formato === 'me' ? ' de acerto' : ' líquido'}` : 'nenhuma'}</span>
        </div>
      </div>

      {/* ---------- ações ---------- */}
      <div className="flex items-stretch gap-2 border-t border-bd pt-3">
        {pendente && (
          <Botao tamanho="sm" onClick={() => setEditando(true)} className="min-w-0 flex-1">
            <Pencil size={13} aria-hidden /> Editar
          </Botao>
        )}
        {podeExcluir && (
          <Botao tamanho="sm" variante="perigo" onClick={apagar} className="min-w-0 flex-1">
            <Trash2 size={13} aria-hidden /> {excluir ? 'Confirmar' : 'Excluir'}
          </Botao>
        )}
        {!aprofundamento && (
          <Botao
            tamanho="sm"
            aria-label={item.favorita ? 'Tirar dos favoritos' : 'Favoritar'}
            aria-pressed={item.favorita}
            title={item.favorita ? 'Tirar dos favoritos' : 'Favoritar'}
            className="w-8 flex-none px-0! toque:w-11"
            onClick={() => void pf('favoritaMarcar', item.id, !item.favorita).then(atualizar).catch((e: Error) => avisar('erro', e.message))}
          >
            <Star size={15} fill={item.favorita ? 'currentColor' : 'none'} aria-hidden />
          </Botao>
        )}
      </div>
      {excluir && (
        <p role="status" className="m-0 text-xs leading-snug text-mu">
          {naVolta?.faltam === 1 ? 'É a última sessão que falta: ao excluir, esta volta termina e a próxima começa.' : 'O card sai do cronograma e não volta sozinho.'}
        </p>
      )}
      {naVolta && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-mu">Posição na volta</span>
          <div className="flex gap-2">
            <Botao tamanho="sm" className="flex-1" disabled={salvando || naVolta.posicao === 0} onClick={() => mudarNaVolta(-1)}>
              <ChevronUp size={15} aria-hidden /> Antes
            </Botao>
            <Botao tamanho="sm" className="flex-1" disabled={salvando || naVolta.posicao === naVolta.faltam - 1} onClick={() => mudarNaVolta(1)}>
              <ChevronDown size={15} aria-hidden /> Depois
            </Botao>
          </div>
          <span className="text-[11px] text-mu">{naVolta.texto}</span>
        </div>
      )}
      {pendente && !naoCumprido && !emCiclo && (
        <MoverPara key={`${item.id}-${item.data ?? 'bandeja'}`} min={hoje} max={ultimoDia} atual={item.data} nome={titulo} onMover={(data) => (mover(item.id, data, 99), setVersao((v) => v + 1))} />
      )}
    </>
  )

  return (
    <>
      {janela ? (
        <Modal titulo="Card" nome={`Card: ${titulo}`} largura={520} onFechar={() => !editando && onFechar()}>
          {conteudo}
        </Modal>
      ) : (
        <aside aria-label={`Card: ${titulo}`} className="an-tela sticky top-4 flex max-h-[calc(100vh-48px)] w-[360px] flex-none flex-col gap-3 overflow-y-auto rounded border border-bd bg-sf p-4">
          {conteudo}
        </aside>
      )}
      {comecarCard.janelas}
      {editando && (
        <EditarCard
          d={d}
          topicos={topicos}
          excluidos={excluidos}
          onFechar={() => setEditando(false)}
          onSalvo={() => {
            setEditando(false)
            atualizar()
          }}
        />
      )}
    </>
  )
}

export type { DisciplinaEdital }
