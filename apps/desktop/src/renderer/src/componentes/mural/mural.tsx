// SPEC 6.43 — o Mural do Cronograma: A fazer, Fazendo e Feito, saídos dos blocos e do cronômetro.
import { acaoAoSoltar, diaDaSemana, lerCronometro, montarMural, type AcaoMural, type CardMural, type ColunaMural, type FiltroMural, type GrupoMural } from '@pf/core-engine'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { pf } from '../../api'
import type { DadosDoMural } from '../../../../shared/canais'
import { diaMes } from '../../calendario'
import { escondeuOCartao } from '../../cartao-escondido'
import { acionarVisto, cardDoCrono, estudoEmAndamento, novoBloco, ROTULO_DO_BOTAO } from '../../cronometro'
import { useEstado } from '../../estado'
import { useFormato } from '../../formato-tela'
import { usePerfis } from '../../perfil'
import { horas, relogio } from '../../formato'
import { DIAS_LONGOS } from '../../itens'
import { chaveLocal } from '../../recursos'
import { avisoSaem } from '../../revisoes-textos'
import { useComecarCard } from '../comecar-card'
import { useConcluirBloco } from '../concluir-bloco'
import { useLeituraDoCrono } from '../leitura-do-crono'
import { prepararSom } from '../sinal-de-fim'
import { Botao, campoBase, cx } from '../ui'
import { useArrastar } from './arrastar'
import { voltaConcluida } from './volta'
import { CardDoMural, tituloDoCard, type Agir } from './card-mural'
import { PerguntaLargar } from './perguntas'

const NOMES: Record<ColunaMural, string> = { a_fazer: 'A fazer', fazendo: 'Fazendo', feito: 'Feito' }
const VAZIO: Record<ColunaMural, string> = { a_fazer: 'Nada a fazer neste filtro.', fazendo: 'Comece um bloco de A fazer.', feito: 'Nada concluído ainda.' }
/** o que a coluna diz quando um card está por cima dela */
const AO_SOLTAR: Record<AcaoMural, string> = {
  comecar: 'Solte para começar',
  escolher: 'Solte para começar',
  concluir: 'Solte para concluir',
  bateria: 'Solte para concluir',
  registrar: 'Solte para concluir',
  largar: 'Solte para voltar para A fazer',
  desfazer: 'Solte para voltar para A fazer',
  reabrir: 'Solte para voltar para A fazer',
  tem_bateria: 'Solte para voltar para A fazer',
  ja_feito: 'Já foi feito'
}

const FILTROS: { v: FiltroMural; r: string }[] = [{ v: 'hoje', r: 'Hoje' }, { v: '7dias', r: '7 dias' }, { v: 'tudo', r: 'Tudo' }]

/** a volta que a pessoa já viu, para avisar quando ela vira (vale até a janela recarregar) */
const voltasVistas = new Map<string, number>()

const chaveFiltro = () => chaveLocal('pf.mural-filtro')
function filtroSalvo(): FiltroMural {
  try {
    const s = localStorage.getItem(chaveFiltro())
    return FILTROS.find((f) => f.v === s)?.v ?? '7dias'
  } catch {
    return '7dias'
  }
}

function rotuloDoGrupo(chave: string, hoje: string, volta: number | null): string {
  if (chave === 'atrasados') return 'Atrasados'
  if (chave === 'reforcos') return 'Reforços e revisões'
  if (chave === 'volta') return `Volta ${volta ?? ''}`
  if (chave === 'bandeja') return 'Bandeja'
  const dia = DIAS_LONGOS[diaDaSemana(chave)]!
  return chave === hoje ? `Hoje · ${diaMes(chave)}` : `${dia[0]!.toUpperCase()}${dia.slice(1)} · ${diaMes(chave)}`
}

/** O estudo do cronômetro que não é de nenhum card daqui. */
function Avulso({ concluir }: { concluir(): void }) {
  const { crono, setCrono, disciplinas } = useEstado()
  const { leitura } = useLeituraDoCrono(crono)
  const { situacao } = leitura
  const nome = disciplinas.find((d) => d.id === crono.disciplinaId)?.nome ?? ''
  return (
    <div className="flex flex-none flex-col gap-2 rounded-lg border border-dashed border-bd2 bg-sf p-2.5">
      <span className="text-xs text-mu">Estudo no cronômetro, fora do cronograma</span>
      <span className="flex items-baseline justify-between gap-2">
        <span className="text-[13px] font-bold">{nome}</span>
        <span className="num text-lg font-bold">{relogio(leitura.mostradorSeg)}</span>
      </span>
      <div className="flex gap-2">
        {situacao !== 'encerrado' && (
          <Botao
            tamanho="sm"
            onClick={() => {
              prepararSom()
              setCrono((c) => acionarVisto(c, lerCronometro(c, Date.now()).situacao, Date.now()))
            }}
            className="w-full toque:min-h-11"
          >
            {ROTULO_DO_BOTAO[situacao]}
          </Botao>
        )}
        <Botao tamanho="sm" variante="primario" onClick={concluir} className="w-full toque:min-h-11">
          Concluir
        </Botao>
      </div>
    </div>
  )
}

function Coluna({ coluna, total, extra, destino, semCabeca, children }: { coluna: ColunaMural; total: number; extra?: ReactNode; destino: string | null; semCabeca: boolean; children: ReactNode }) {
  return (
    <section aria-label={NOMES[coluna]} data-coluna={coluna} className={cx('flex min-h-0 min-w-0 flex-col rounded border bg-sf2', destino ? 'border-gold outline-2 outline-gold' : 'border-bd')}>
      {!semCabeca && (
        <header className="flex min-h-11 items-center gap-2 border-b border-bd px-3 py-1.5">
          <h3 className="m-0 font-titulo text-[14px] font-bold">
            {NOMES[coluna]} <span className="num font-normal text-mu">{total}</span>
          </h3>
          <span className="ml-auto">{extra}</span>
        </header>
      )}
      <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-2">
        {destino && <p className="m-0 flex-none rounded border border-dashed border-gold bg-gold-bg px-2 py-2 text-center text-xs font-semibold">{destino}</p>}
        {children}
      </div>
    </section>
  )
}

export function Mural({ versao, onAbrir, onMudou }: { versao: number; onAbrir(id: string, registrar?: boolean): void; onMudou(): void }) {
  const { crono, setCrono, prefCrono, versaoMotor, avisar, recarregar, setPreBateria, navegar } = useEstado()
  const { atual: concurso } = usePerfis()
  const [dados, setDados] = useState<DadosDoMural | null>(null)
  const [filtro, setFiltro] = useState<FiltroMural>(filtroSalvo)
  const [largar, setLargar] = useState<{ materia: string; minutos: number } | null>(null)
  const [dito, setDito] = useState('')
  const { concluir, registrarSemPerguntar, janelas } = useConcluirBloco(onMudou)
  const celular = useFormato() === 'celular'
  // no celular, uma coluna por vez; null = ainda não escolhida
  const [aba, setAba] = useState<ColunaMural | null>(null)
  const comecarCard = useComecarCard(() => setAba('fazendo'), onMudou)
  const soltarRef = useRef<(id: string, para: ColunaMural) => void>(() => undefined)
  const { pego, aoPegar, cancelar } = useArrastar({ ativo: !celular, aoSoltar: (id, para) => soltarRef.current(id, para) })

  const ler = useCallback(
    () =>
      pf('muralLer')
        .then(setDados)
        .catch((e: Error) => avisar('erro', e.message)),
    [avisar]
  )
  useEffect(() => void ler(), [ler, versao, versaoMotor])
  // o relógio está no card: o cartão flutuante só atrapalharia
  useEffect(() => escondeuOCartao(), [])

  useEffect(() => {
    if (!dados) return
    const fechada = voltaConcluida(voltasVistas, concurso.id, dados.volta)
    if (fechada !== null) avisar('ok', `Volta ${fechada} concluída. Estas são as sessões da volta ${dados.volta}.`)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só uma leitura nova pode trazer volta nova
  }, [dados, avisar])

  const doCronometro = cardDoCrono(crono)
  const mural = useMemo(() => dados && montarMural({ hoje: dados.hoje, ciclo: dados.ciclo, filtro, cards: dados.cards, doCronometro }), [dados, filtro, doCronometro])

  // quem não arrasta (e o leitor de tela) fica sabendo para onde o card foi
  const antes = useRef(new Map<string, ColunaMural>())
  useEffect(() => {
    if (!mural) return
    const agora = new Map<string, ColunaMural>()
    const nomes = new Map<string, string>()
    const anotar = (coluna: ColunaMural, cards: CardMural[]) => cards.forEach((c) => (agora.set(c.id, coluna), nomes.set(c.id, tituloDoCard(c))))
    mural.aFazer.forEach((g) => anotar('a_fazer', g.cards))
    anotar('fazendo', mural.fazendo)
    mural.feito.forEach((g) => anotar('feito', g.cards))
    const [mudou] = [...agora].filter(([id, coluna]) => antes.current.has(id) && antes.current.get(id) !== coluna)
    if (mudou) setDito(`${nomes.get(mudou[0])} foi para ${NOMES[mudou[1]]}.`)
    antes.current = agora
  }, [mural])

  // o card sumiu numa leitura nova: o arrasto acaba
  useEffect(() => {
    if (pego && dados && !dados.cards.some((c) => c.id === pego.id)) cancelar()
  })

  // abre em Fazendo se houver algo lá
  const temFazendo = !!mural && (mural.fazendo.length > 0 || crono.iniciadaEm !== null)
  useEffect(() => {
    if (mural && aba === null) setAba(temFazendo ? 'fazendo' : 'a_fazer')
  }, [mural, aba, temFazendo])

  if (!dados || !mural) return <div aria-busy="true" className="h-64" />

  const falhou = (e: unknown) => avisar('erro', (e as Error).message)
  const depois = async () => {
    await recarregar()
    onMudou()
  }

  const descartar = () => {
    setPreBateria(null)
    setCrono((c) => novoBloco(c, prefCrono))
  }

  const agir: Agir = (acao: AcaoMural, card: CardMural) => {
    switch (acao) {
      case 'comecar':
        return comecarCard.comecar({ id: card.id, kind: card.kind, activityType: card.activityType, disciplinaId: card.disciplinaId!, disciplina: card.disciplina, revisaoMarcada: card.revisaoMarcada, trava: card.trava, faltaMin: Math.max(1, card.previstoMin - card.feitoMin) })
      case 'escolher':
        return onAbrir(card.id)
      case 'registrar':
        return onAbrir(card.id, true)
      case 'concluir':
        return void concluir('mural')
      case 'bateria': {
        const total = Math.max(1, card.previstoMin - card.feitoMin)
        setPreBateria({ disciplinaId: card.disciplinaId!, duracaoMin: total, iniciadaEm: new Date(Date.now() - total * 60_000).toISOString(), source: 'manual', topicoId: card.topicoId, metaItemId: card.id, voltarAoMural: true })
        return navegar('bateria')
      }
      case 'largar':
        // sem minuto nem questão não há o que guardar
        if (!estudoEmAndamento(crono, null, Date.now())) return descartar()
        return setLargar({ materia: tituloDoCard(card), minutos: Math.round(lerCronometro(crono, Date.now()).estudadoMs / 60_000) })
      case 'desfazer':
        return void (async () => {
          const d = await pf('blocoDetalhe', card.id)
          if (!window.confirm(`Desfazer o registro deste bloco? O tempo registrado (${horas(card.feitoMin)}) será apagado. ${avisoSaem(d.revisoesPendentes)}`.trim())) return
          await pf('blocoDesfazer', card.id)
          avisar('ok', 'Registro desfeito.')
          await depois()
        })().catch(falhou)
      case 'reabrir':
        return void pf('itemConcluir', card.id, false).then(depois).catch(falhou)
      case 'tem_bateria':
        return avisar('erro', 'Este bloco tem bateria. Para refazer, exclua a bateria no Histórico.', { rotulo: 'Abrir Histórico', fazer: () => navegar('historico') })
      case 'ja_feito':
        return avisar('erro', 'Este bloco já foi feito. Leve para A fazer se quiser refazer.')
    }
  }

  const colunaDe = (id: string): ColunaMural => (mural.fazendo.some((c) => c.id === id) ? 'fazendo' : mural.feito.some((g) => g.cards.some((c) => c.id === id)) ? 'feito' : 'a_fazer')
  const acaoPara = (id: string, para: ColunaMural): [AcaoMural, CardMural] | null => {
    const c = dados.cards.find((x) => x.id === id)
    const acao = c && acaoAoSoltar(c, colunaDe(id), para, id === doCronometro)
    return acao ? [acao, c] : null
  }
  soltarRef.current = (id, para) => {
    const r = acaoPara(id, para)
    if (r) agir(...r)
  }
  const destino = (coluna: ColunaMural): string | null => {
    const r = pego?.sobre === coluna ? acaoPara(pego.id, coluna) : null
    return r ? AO_SOLTAR[r[0]] : null
  }

  const agora = new Date().toISOString()
  const card = (c: CardMural, coluna: ColunaMural) => (
    <CardDoMural key={c.id} card={c} coluna={coluna} noRelogio={c.id === doCronometro && coluna === 'fazendo'} agora={agora} agir={agir} onAbrir={onAbrir} aoPegar={celular ? null : aoPegar(c.id)} pego={pego?.id === c.id} />
  )
  const emGrupos = (grupos: GrupoMural[], coluna: ColunaMural) =>
    grupos.length === 0 ? (
      <p className="m-0 px-1 py-3 text-center text-xs text-mu">{VAZIO[coluna]}</p>
    ) : (
      grupos.map((g) => (
        <div key={g.chave} className="flex flex-col gap-2">
          <h4 className="m-0 flex justify-between gap-2 px-0.5 text-xs font-semibold text-mu">
            <span>{rotuloDoGrupo(g.chave, dados.hoje, dados.volta)}</span>
            <span className="num">{horas(g.minutos)}</span>
          </h4>
          {g.cards.map((c) => card(c, coluna))}
        </div>
      ))
    )
  const contar = (grupos: GrupoMural[]) => grupos.reduce((t, g) => t + g.cards.length, 0)
  const avulso = crono.iniciadaEm !== null && !mural.fazendo.some((c) => c.id === doCronometro)
  const totais: Record<ColunaMural, number> = { a_fazer: contar(mural.aFazer), fazendo: mural.fazendo.length, feito: contar(mural.feito) }
  const atual = aba ?? 'a_fazer'
  const mostra = (coluna: ColunaMural) => !celular || atual === coluna

  const escolherFiltro = !dados.ciclo && (
    <select
      aria-label="Mostrar em A fazer"
      value={filtro}
      onChange={(e) => {
        const v = e.target.value as FiltroMural
        setFiltro(v)
        try {
          localStorage.setItem(chaveFiltro(), v)
        } catch {
          /* sem armazenamento: só não lembra */
        }
      }}
      className={cx(campoBase, 'h-8 py-0 text-[13px] toque:h-11')}
    >
      {FILTROS.map((f) => (
        <option key={f.v} value={f.v}>
          {f.r}
        </option>
      ))}
    </select>
  )

  return (
    <>
      {celular && (
        <div className="flex flex-wrap items-center gap-2">
          <div role="tablist" aria-label="Colunas do Mural" className="flex flex-1 gap-0.5 rounded-lg border border-bd bg-sf p-[3px]">
            {(['a_fazer', 'fazendo', 'feito'] as const).map((c) => (
              <button key={c} type="button" role="tab" aria-selected={atual === c} onClick={() => setAba(c)} className={cx('h-11 flex-auto cursor-pointer rounded-md border-0 px-1 text-[13px] font-semibold', atual === c ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu')}>
                {NOMES[c]} <span className="num">{totais[c]}</span>
              </button>
            ))}
          </div>
          {atual === 'a_fazer' && escolherFiltro}
        </div>
      )}
      <div className={cx('grid h-[calc(100dvh-270px)] min-h-[440px] grid-cols-3 grid-rows-1 gap-3', 'celular:h-auto celular:min-h-0 celular:grid-cols-1 celular:grid-rows-none')}>
        {mostra('a_fazer') && (
          <Coluna coluna="a_fazer" total={totais.a_fazer} extra={escolherFiltro} destino={destino('a_fazer')} semCabeca={celular}>
            {emGrupos(mural.aFazer, 'a_fazer')}
          </Coluna>
        )}
        {mostra('fazendo') && (
          <Coluna coluna="fazendo" total={totais.fazendo} destino={destino('fazendo')} semCabeca={celular}>
            {avulso && <Avulso concluir={() => void concluir('mural')} />}
            {mural.fazendo.map((c) => card(c, 'fazendo'))}
            {!avulso && mural.fazendo.length === 0 && <p className="m-0 px-1 py-3 text-center text-xs text-mu">{VAZIO.fazendo}</p>}
          </Coluna>
        )}
        {mostra('feito') && (
          <Coluna coluna="feito" total={totais.feito} destino={destino('feito')} semCabeca={celular}>
            {emGrupos(mural.feito, 'feito')}
          </Coluna>
        )}
      </div>
      <p role="status" className="sr-only">
        {dito}
      </p>
      {largar && (
        <PerguntaLargar
          materia={largar.materia}
          minutos={largar.minutos}
          onFechar={() => setLargar(null)}
          onRegistrar={() => {
            setLargar(null)
            void registrarSemPerguntar()
          }}
          onDescartar={() => {
            setLargar(null)
            descartar()
          }}
        />
      )}
      {janelas}
      {comecarCard.janelas}
    </>
  )
}
