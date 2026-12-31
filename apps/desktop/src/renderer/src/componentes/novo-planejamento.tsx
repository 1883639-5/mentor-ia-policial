// SPEC 6.16–6.18 e 6.20 — assistente "Novo planejamento": modo, matérias, conteúdo, blocos e resumo. Prévias aprovadas em
// docs/design/previas/planejamento e docs/design/previas/blocos-ajuda.
import { blocoValido, duracoesDoBloco, encaixar, FATIA_EXTRAS, pesosComFatia, separarArena, somaDasFaixas, somarDias, sugerirDisciplinas, tamanhosDoDia, tamanhosPorFaixa, type ConteudoPlano, type ModoPlano, type Partes } from '@pf/core-engine'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlanejamentoLido, PreviaPlanejamento, Tempo } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { diaMes } from '../calendario'
import type { Conta } from '../divisao-tempo'
import { duracaoCurta, hojeISO, horas } from '../formato'
import { erroDoDia, erroDoTempo, horaTexto, tempoParaEnviar } from '../horarios'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { DIAS_SEMANA } from '../textos'
import { DivisaoTempo } from './divisao-tempo'
import { EscolhaBloco } from './duracao-bloco'
import { EscolhaDias } from './duracao-cronograma'
import { AdicionarMaterias } from './extras/adicionar-materias'
import { avisoDaFatia, marcadasAoAbrir } from './extras/contas'
import { LinhaDeMateria, QuadroExtras } from './extras/quadro-extras'
import { Modal } from './modal'
import { TempoDaArena, erroDaReserva, type ReservaDaArena } from './tempo-da-arena'
import { TempoDisponivel } from './tempo-disponivel'
import { Botao, Opcao, Segmentado, campoCompacto, cx, lerInteiro } from './ui'

type Passo = 'Modo' | 'Matérias' | 'Conteúdo' | 'Período' | 'Tempo' | 'Blocos' | 'Resumo'
const PASSOS: Passo[] = ['Modo', 'Matérias', 'Conteúdo', 'Período', 'Tempo', 'Blocos', 'Resumo']

export { duracaoCurta }

/** 6.31: o primeiro dia com faixas, de segunda a domingo, com a hora de cada bloco e da Arena. */
function ExemploComHoras({ tempo, arena: arenaMin, blocoMin, limite, materias }: { tempo: Tempo; arena: number; blocoMin: number; limite: number | null; materias: number }) {
  const dia = tempo.faixas.findIndex((f) => f.length > 0 && !erroDoDia(f))
  if (dia < 0) return null
  const faixas = tempo.faixas[dia]!
  const { livres, arena } = separarArena(faixas, arenaMin)
  const tamanhos = tamanhosPorFaixa(livres, blocoMin)
  // até 2 blocos por matéria, sem passar do limite
  const usados = tamanhos.slice(0, Math.max(1, Math.min(limite ?? materias, materias)) * 2)
  const horas = encaixar(usados.map((min, i) => ({ id: String(i), min })), livres)
  const blocos = usados.flatMap((_, i) => horas.get(String(i)) ?? []).sort((a, b) => a.ini - b.ini)
  const livre = somaDasFaixas(faixas) - blocos.reduce((a, h) => a + h.fim - h.ini, 0) - (arena ? arenaMin : 0)
  const chip = 'num flex flex-col rounded-sm border border-bd bg-sf px-2.5 py-1.5 text-xs text-mu'
  return (
    <div className="flex flex-col gap-2 rounded border border-bd bg-sf2 px-3.5 py-3">
      <span className="text-[12.5px] font-semibold text-tx">
        Como fica {dia < 5 ? 'a' : 'o'} {DIAS_SEMANA[dia]!.toLowerCase()}, com blocos de {duracaoCurta(blocoMin)}
      </span>
      <div className="flex flex-wrap gap-1.5">
        {blocos.map((h, i) => (
          <span key={h.ini} className={chip}>
            <b className="text-[12.5px] text-tx">
              {horaTexto(h.ini)}–{horaTexto(h.fim)}
            </b>
            Bloco {i + 1} · {duracaoCurta(h.fim - h.ini)}
          </span>
        ))}
        {arena && (
          <span className={chip}>
            <b className="text-[12.5px] text-tx">
              {horaTexto(arena.ini)}–{horaTexto(arena.fim)}
            </b>
            Arena
          </span>
        )}
      </div>
      <span className="text-xs text-mu">
        Um bloco não atravessa de uma faixa para outra: a sobra de 30 min ou mais vira um bloco menor.
        {livre <= 0 ? '' : usados.length < tamanhos.length && livre >= 30 ? ` ${duracaoCurta(livre)} ficam para o aprofundamento, por causa do limite de matérias.` : ` Ficam ${duracaoCurta(livre)} livres.`}
      </span>
    </div>
  )
}

/** 6.20: exemplo de um dia útil com a duração e o limite escolhidos (ilustração; o cronograma real sai do motor). */
function ExemploDia({ disp, arena, blocoMin, limite, materias, livre }: { disp: number[]; arena: number; blocoMin: number; limite: number | null; materias: string[]; livre: boolean }) {
  const uteis = disp.slice(0, 5)
  const i = uteis.indexOf(Math.max(...uteis))
  const cap = Math.max(0, (disp[i] ?? 0) - arena)
  const tamanhos = tamanhosDoDia(cap, blocoMin)
  const usadas = materias.slice(0, Math.max(1, Math.min(limite ?? materias.length, materias.length)))
  // até 2 blocos por matéria, sem passar do limite
  const blocos = tamanhos.slice(0, usadas.length * 2).map((t, k) => ({ t, materia: usadas[k % usadas.length] ?? 'Matéria' }))
  const total = blocos.reduce((a, b) => a + b.t, 0)
  const nMaterias = new Set(blocos.map((b) => b.materia)).size
  const sobra = cap - total
  if (cap <= 0) return null
  return (
    <div className="flex flex-col gap-2 rounded border border-bd bg-sf2 px-3.5 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-tx">
          Como fica a {DIAS_SEMANA[i]!.toLowerCase()} ({duracaoCurta(disp[i]!)} livres{arena ? `, ${arena} min de Arena` : ''})
        </span>
        <span className="num text-xs text-mu">
          {duracaoCurta(total)} em {blocos.length} {blocos.length === 1 ? 'bloco' : 'blocos'} · {nMaterias} {nMaterias === 1 ? 'matéria' : 'matérias'}
        </span>
      </div>
      <div className="flex h-[46px] gap-1.5" aria-hidden>
        {blocos.map((b, k) => {
          const partes = livre ? [{ r: 'Estudo livre', f: 1 }] : b.t > 60 ? [{ r: 'Teoria', f: 2 / 3 }, { r: 'Questões', f: 1 / 3 }] : [{ r: 'Teoria ou questões', f: 1 }]
          const durs = duracoesDoBloco(b.t, partes.map((p) => ({ topicoId: null, activityType: 'teoria' as const, frac: p.f })))
          return (
            <div key={k} style={{ flex: b.t }} className="flex min-w-0 overflow-hidden rounded-lg border border-bd bg-sf text-[11.5px]">
              {partes.map((p, j) =>
                durs[j]! > 0 ? (
                  <div key={j} style={{ flex: durs[j] }} className={cx('flex min-w-0 flex-col justify-center gap-px px-2', j === 0 && !livre && 'bg-fed-bg', j > 0 && 'border-l border-dashed border-bd')}>
                    <b className="truncate text-xs text-tx">{j === 0 ? b.materia : p.r}</b>
                    <span className="num truncate text-mu">{j === 0 ? `${p.r} · ${duracaoCurta(durs[j]!)}` : duracaoCurta(durs[j]!)}</span>
                  </div>
                ) : null
              )}
            </div>
          )
        })}
      </div>
      <span className="text-xs text-mu">
        {tamanhos.length > 1 && tamanhos[tamanhos.length - 1]! < blocoMin
          ? `A sobra de ${duracaoCurta(tamanhos[tamanhos.length - 1]!)} não fecha um bloco de ${duracaoCurta(blocoMin)} e vira um bloco menor. `
          : ''}
        {sobra >= 30 ? `${duracaoCurta(sobra)} ficam para o aprofundamento, por causa do limite de matérias.` : 'Sobra abaixo de 30 min fica para o aprofundamento.'}
      </span>
    </div>
  )
}

export function NovoPlanejamento({ onFechar, onCriado }: { onFechar(): void; onCriado(): void }) {
  const { avisar, recarregar } = useEstado()
  const { atual } = usePerfis()
  const [lido, setLido] = useState<PlanejamentoLido | null>(null)
  const [tempo, setTempo] = useState<Tempo | null>(null)
  const [arena, setArena] = useState<ReservaDaArena>({ reserva: true, minutos: 15 })
  const [passo, setPasso] = useState(0)
  const [modo, setModo] = useState<ModoPlano>('ciclo')
  const [conteudo, setConteudo] = useState<ConteudoPlano>('mentor')
  const [escolhidas, setEscolhidas] = useState<Set<string>>(new Set())
  const [quantas, setQuantas] = useState(4)
  /** % do tempo para todas as matérias extras juntas */
  const [fatia, setFatia] = useState<number>(FATIA_EXTRAS.padrao)
  const [adicionando, setAdicionando] = useState(false)
  const [previa, setPrevia] = useState<PreviaPlanejamento | null>(null)
  /** o ajuste por matéria, em passos (meia hora no Ciclo, um bloco no Cronograma); null = o da prévia */
  const [partes, setPartes] = useState<Partes | null>(null)
  const partesRef = useRef<Partes | null>(null)
  const [blocoMin, setBlocoMin] = useState(60)
  const [limite, setLimite] = useState<number | null>(3)
  const [dias, setDias] = useState(7)
  const [erro, setErro] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  useEffect(() => {
    void Promise.all([pf('planejamentoLer'), pf('tempoLer')])
      .then(([l, t]) => {
        setLido(l)
        setTempo(t)
        setArena({ reserva: l.arenaReserva, minutos: l.arenaMinDia })
        setDias(l.padrao.dias)
        setModo(l.ativo?.modo ?? 'ciclo')
        setConteudo(l.ativo?.conteudo ?? l.padrao.conteudo)
        const doEdital = l.disciplinas.filter((d) => !d.extra)
        const sugeridas = sugerirDisciplinas(doEdital.map((d) => ({ id: d.id, w: d.w, nivel: d.nivel })), 4).map((d) => d.id)
        const ativas = marcadasAoAbrir(l.disciplinas, l.ativo?.disciplinas ?? null, sugeridas)
        setEscolhidas(new Set(ativas))
        setQuantas(Math.max(1, doEdital.filter((d) => ativas.includes(d.id)).length))
        setFatia(l.fatiaExtras)
        if (l.ativo?.blocoMin) (setBlocoMin(l.ativo.blocoMin), setLimite(l.ativo.maxMateriasDia))
      })
      .catch((e: Error) => setErro(e.message))
  }, [])

  const lista = [...escolhidas]
  const temExtra = !!lido?.disciplinas.some((d) => d.extra)
  // o ref guarda o que acabou de ser digitado, para o Ctrl+Enter criar com ele antes de a tela redesenhar
  const guardar = (p: Partes | null) => ((partesRef.current = p), setPartes(p))
  const entradaCom = (p: Partes | null) => ({
    modo,
    conteudo,
    disciplinas: lista,
    blocoMin,
    maxMateriasDia: limite,
    dias,
    ...(temExtra ? { fatiaExtras: fatia } : {}),
    ...(tempo ? { tempo: tempoParaEnviar(tempo), arena } : {}),
    ...(!p ? {} : modo === 'ciclo' ? { voltaMin: Object.fromEntries(Object.entries(p.valores).map(([d, n]) => [d, n * 30])) } : { blocos: p.valores })
  })
  const entrada = useMemo(() => entradaCom(partes), [modo, conteudo, lista.join('|'), partes, blocoMin, limite, dias, tempo, arena, fatia, temExtra]) // eslint-disable-line react-hooks/exhaustive-deps
  const passos = PASSOS
  const nome = passos[passo]!

  // Trocar modo, matérias, a fatia das extras ou o tempo invalida os ajustes; no Cronograma, mudar o período ou os blocos também, porque o total muda.
  useEffect(() => {
    guardar(null)
    setPrevia(null)
  }, [modo, lista.join('|'), fatia, JSON.stringify([tempo, arena]), modo === 'cronograma' ? `${dias}|${blocoMin}|${limite}` : '']) // eslint-disable-line react-hooks/exhaustive-deps

  // A prévia é calculada no motor sempre que se chega ao resumo ou o ajuste muda.
  useEffect(() => {
    if (nome !== 'Resumo' || lista.length === 0) return
    setErro(null)
    let vivo = true
    pf('planejamentoPrevia', entrada)
      .then((p) => vivo && setPrevia(p))
      .catch((e: Error) => vivo && setErro(e.message))
    return () => {
      vivo = false
    }
  }, [nome, entrada]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lido || !tempo) return null
  const comExtras = !!recursos().extras
  const doEdital = lido.disciplinas.filter((d) => !d.extra)
  const total = doEdital.length
  // a barra da extra segue a fatia; a do edital é o peso de sempre
  const pesos = new Map(pesosComFatia(lido.disciplinas.filter((d) => escolhidas.has(d.id)), fatia).map((x) => [x.id, x.s]))
  const peso = (d: PlanejamentoLido['disciplinas'][number]) => (d.extra ? (pesos.get(d.id) ?? 0) : d.s)
  const maxS = Math.max(...lido.disciplinas.map(peso), 0.0001)
  const alternar = (id: string) =>
    setEscolhidas((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  // a tabela do Resumo: as linhas e os valores que a prévia calculou, quando ela é do modo escolhido
  const conta: Conta | null = !previa || previa.modo !== modo ? null
    : modo === 'ciclo'
      ? { modo, blocoMin, linhas: previa.volta.map((v) => ({ id: v.id, nome: v.nome, s: v.s, extra: v.extra })) }
      : { modo, blocoMin, maximo: previa.maxBlocosPorMateria, linhas: previa.blocosPorDisciplina.map((b) => ({ id: b.id, nome: b.nome, s: b.s, extra: b.extra })) }
  const daPrevia: Partes | null = !conta ? null : { valores: Object.fromEntries(modo === 'ciclo' ? previa!.volta.map((v) => [v.id, v.minutos / 30]) : previa!.blocosPorDisciplina.map((b) => [b.id, b.blocos])), ajustadas: [] }
  const foraDosDias = previa?.semDia.reduce((a, d) => a + d.blocos, 0) ?? 0
  const sobreAFatia = conta && avisoDaFatia(conta, partes ?? daPrevia!, fatia)
  // a sugestão é só das matérias do edital: as extras marcadas continuam marcadas
  const sugerir = () => {
    const top = sugerirDisciplinas(doEdital.map((d) => ({ id: d.id, w: d.w, nivel: d.nivel })), quantas)
    const extras = lido.disciplinas.filter((d) => d.extra && escolhidas.has(d.id))
    setEscolhidas(new Set([...top, ...extras].map((d) => d.id)))
  }
  // as novas voltam marcadas; o resto do que a pessoa já escolheu no assistente fica como está
  const adicionadas = (ids: string[]) => {
    setAdicionando(false)
    void recarregar()
    pf('planejamentoLer')
      .then((l) => (setLido(l), setEscolhidas((s) => new Set([...s, ...ids]))))
      .catch((e: Error) => setErro(e.message))
  }
  const marcadasDoEdital = doEdital.filter((d) => escolhidas.has(d.id)).length
  const marcadasExtras = lido.disciplinas.filter((d) => d.extra && escolhidas.has(d.id)).length

  const hoje = hojeISO()
  const minutosDoDia = tempo.ativo ? tempo.faixas.map((f, i) => (erroDoDia(f) ? tempo.minutos[i]! : somaDasFaixas(f))) : tempo.minutos
  const arenaMin = arena.reserva ? arena.minutos : 0
  const diasValidos = Number.isInteger(dias) && dias >= 7 && dias <= 30
  const podeAvancar = (nome !== 'Matérias' || escolhidas.size > 0) && (nome !== 'Período' || diasValidos) && (nome !== 'Tempo' || (!erroDoTempo(tempo) && !erroDaReserva(arena))) && (nome !== 'Blocos' || blocoValido(blocoMin))
  const criar = () => {
    if (criando) return
    setCriando(true)
    pf('planejamentoCriar', entradaCom(partesRef.current))
      .then(() => (avisar('ok', modo === 'ciclo' ? `Ciclo criado. A primeira volta já está no Cronograma, que vai por ${dias} dias.` : `Planejamento criado. O cronograma de ${dias} dias começa hoje, com as matérias escolhidas.`), recarregar(), onCriado()))
      .catch((e: Error) => (setErro(e.message), setCriando(false)))
  }
  const avancar = () => (nome === 'Resumo' ? criar() : setPasso(passo + 1))

  return (
    <>
      <Modal titulo="Novo planejamento" onFechar={onFechar} largura={780}>
        <div onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && podeAvancar && (e.preventDefault(), nome === 'Resumo' && criar())} className="flex flex-col gap-4">
          <ol className="m-0 flex list-none gap-1.5 p-0 celular:gap-1" aria-label="Passos">
            {passos.map((p, k) => (
              <li key={p} aria-current={k === passo ? 'step' : undefined} className={cx('flex-1 border-t-[3px] pt-1.5 text-xs font-semibold', k < passo ? 'border-ok text-ok-tx' : k === passo ? 'border-gold text-gold-tx' : 'border-bd text-mu')}>
                {k + 1} · {p}
                {k < passo && <Check size={11} className="ml-1 inline" aria-label="feito" />}
              </li>
            ))}
          </ol>

          {nome === 'Modo' && (
            <div role="radiogroup" aria-label="Modo" className="flex flex-col gap-2.5">
              <Opcao
                on={modo === 'ciclo'}
                titulo="Ciclo"
                texto="As matérias giram em sequência: você estuda uma sessão, a próxima matéria entra. Cada volta equilibra o tempo pelo peso e pelo seu nível. Não há datas fixas; o app sugere o que fazer hoje e projeta os próximos dias."
                onClick={() => setModo('ciclo')}
              />
              <Opcao
                on={modo === 'cronograma'}
                titulo="Por dia"
                texto="O sistema distribui blocos em dias e horários, a partir da sua disponibilidade, ao longo do período que você escolher. É o modo que você já usa."
                onClick={() => setModo('cronograma')}
              />
            </div>
          )}

          {nome === 'Matérias' && (
            <div className="flex flex-col gap-3">
              {comExtras && (
                <h3 className="m-0 flex flex-wrap items-center gap-2 text-sm font-bold">
                  Matérias do edital
                  <span className="rounded-sm bg-fed-bg px-[7px] text-[11px] leading-normal font-semibold text-fed-tx">
                    {atual.sigla} · {atual.cargo}
                  </span>
                </h3>
              )}
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span className="text-mu">Começar com</span>
                <input type="number" min={1} max={total} aria-label="Quantas matérias" value={quantas || ''} onChange={(e) => setQuantas(Math.min(total, lerInteiro(e.target.value)))} className={cx(campoCompacto, 'num w-16')} />
                <span className="text-mu">de {total} matérias</span>
                <Botao tamanho="sm" onClick={sugerir} disabled={quantas < 1}>
                  Sugerir
                </Botao>
                <span className="text-xs text-mu">Sugestão: maior peso na prova × o seu nível. Você pode trocar.</span>
              </div>
              <div className={cx('flex flex-col overflow-y-auto rounded-lg border border-bd', temExtra ? 'max-h-[230px]' : 'max-h-[360px]', comExtras && 'shrink-0')}>
                {doEdital.map((d) => (
                  <LinhaDeMateria key={d.id} nome={d.nome} marcada={escolhidas.has(d.id)} onAlternar={() => alternar(d.id)} detalhe={`${d.itens} itens`} larguraDoDetalhe="w-[70px]" nivel={d.nivel} barra={d.s / maxS} />
                ))}
              </div>
              {comExtras && (
                <QuadroExtras materias={lido.disciplinas.map((d) => ({ ...d, barra: peso(d) / maxS }))} escolhidas={escolhidas} fatia={fatia} onAlternar={alternar} onFatia={setFatia} onAdicionar={() => setAdicionando(true)} />
              )}
              <span className="text-xs text-mu">
                {temExtra
                  ? `${marcadasDoEdital} ${marcadasDoEdital === 1 ? 'matéria do edital' : 'matérias do edital'} e ${marcadasExtras} ${marcadasExtras === 1 ? 'extra' : 'extras'} neste planejamento. As outras ficam em espera.`
                  : `${escolhidas.size} ${escolhidas.size === 1 ? 'matéria escolhida' : 'matérias escolhidas'}. As outras ficam em espera e voltam quando você refizer o planejamento.`}
              </span>
            </div>
          )}

          {nome === 'Conteúdo' && (
            <div role="radiogroup" aria-label="Conteúdo" className="flex flex-col gap-2.5">
              <Opcao
                on={conteudo === 'mentor'}
                titulo="O Mentor escolhe"
                texto="Cada matéria avança pelos tópicos nesta prioridade: 1) mais cobrados (incidência do dossiê importado ou a que você ajustou em Edital), 2) necessários (ainda não vistos), 3) introdutórios (pré-requisitos de outros tópicos), 4) reforço dos já vistos, com os prazos de sempre. Cada tópico tem Teoria e depois Questões."
                onClick={() => setConteudo('mentor')}
              />
              <Opcao
                on={conteudo === 'livre'}
                titulo="Livre"
                texto="O app só reserva o tempo de cada matéria. Você decide o que estudar e informa o tópico e o tipo ao registrar. Não gera tópicos nem Teste."
                onClick={() => setConteudo('livre')}
              />
            </div>
          )}

          {nome === 'Período' && (
            <div className="flex flex-col gap-3">
              <strong className="text-sm text-tx">Quantos dias tem o seu cronograma?</strong>
              <span className="text-[12.5px] leading-normal text-mu">A avaliação do Coruja é feita sobre esses dias, de 7 a 30. Ele começa hoje e, ao acabar, o próximo é montado sozinho com a mesma duração.</span>
              <EscolhaDias valor={dias} onChange={setDias} inicio={hoje} />
            </div>
          )}

          {nome === 'Tempo' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <strong className="text-sm text-tx">Quanto tempo você tem?</strong>
                <span className="text-[12.5px] leading-normal text-mu">
                  {modo === 'ciclo' ? 'A volta do ciclo é montada com esse tempo.' : 'O cronograma usa esse tempo para distribuir os blocos.'} Só vale quando você concluir o planejamento, e dá para mudar depois em Configurações.
                </span>
              </div>
              <TempoDisponivel valor={tempo} onChange={setTempo} />
              {tempo.ativo && modo === 'ciclo' && <span className="text-[12.5px] text-mu">No Ciclo, só a soma das faixas é usada: os blocos não têm hora marcada.</span>}
              <TempoDaArena valor={arena} minutos={minutosDoDia} onChange={setArena} />
            </div>
          )}

          {nome === 'Blocos' && (
            <div className="flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <strong className="text-sm text-tx">Quanto tempo tem cada bloco?</strong>
                <span className="text-[12.5px] text-mu">Um bloco é uma matéria só. Acima de 1h, ele traz a teoria e as questões do mesmo tópico.</span>
                <EscolhaBloco valor={blocoMin} onChange={setBlocoMin} />
              </div>
              <div className="flex flex-col gap-1.5">
                <strong className="text-sm text-tx">Máximo de matérias por dia</strong>
                <span className="text-[12.5px] text-mu">Cada matéria tem no máximo 2 blocos no dia{blocoValido(blocoMin) ? `: com blocos de ${duracaoCurta(blocoMin)}, chega a ${duracaoCurta(Math.min(blocoMin * 2, 24 * 60))} dela` : ''}.</span>
                <Segmentado
                  rotulo="Máximo de matérias por dia"
                  opcoes={[...['1', '2', '3', '4', '5'].map((v) => ({ v, r: v })), { v: '0', r: 'Sem limite' }]}
                  valor={String(limite ?? 0)}
                  onChange={(v) => setLimite(v === '0' ? null : Number(v))}
                />
              </div>
              {!blocoValido(blocoMin) ? null : modo === 'cronograma' && tempo.ativo ? (
                <ExemploComHoras tempo={tempo} arena={arenaMin} blocoMin={blocoMin} limite={limite} materias={escolhidas.size} />
              ) : (
                <ExemploDia disp={minutosDoDia} arena={arenaMin} blocoMin={blocoMin} limite={limite} materias={lido.disciplinas.filter((d) => escolhidas.has(d.id)).map((d) => d.nome)} livre={conteudo === 'livre'} />
              )}
              <span className="text-xs text-mu">Reforços com prazo entram antes e não contam no limite de matérias.</span>
            </div>
          )}

          {nome === 'Resumo' && (
            <div className="flex flex-col gap-3">
              {!previa && !erro && <span className="text-sm text-mu">Calculando…</span>}
              {previa && (
                <p className="num m-0 text-[13px] text-tx">
                  Cronograma de {dias} dias: de {diaMes(previa.inicio)} a {diaMes(previa.fim)}. A avaliação e o próximo cronograma vêm em {diaMes(somarDias(previa.fim, 1))}.
                </p>
              )}
              {conta && modo === 'ciclo' && (
                <>
                  <span className="text-[13px] text-mu">Uma volta ≈ uma semana da sua disponibilidade ({horas(previa!.totalSemanalMin)}{arenaMin ? ' sem a Arena' : ''}; arredondado em meias horas).</span>
                  <DivisaoTempo key="ciclo" conta={conta} partes={partes ?? daPrevia!} onMudar={guardar} onRecalcular={() => guardar(null)} nota={sobreAFatia} />
                  {previa!.primeirasSessoes.length > 0 && (
                    <p className="m-0 text-[13px] leading-normal text-mu">
                      <strong className="text-tx">Começa por:</strong> {previa!.primeirasSessoes.slice(0, 4).map((s) => `${s.disciplina}${s.topico ? ` · ${s.topico}` : ''}`).join(' → ')}…
                    </p>
                  )}
                </>
              )}
              {conta && modo === 'cronograma' && (
                <>
                  <p className="m-0 text-[13px] text-mu">
                    Blocos de {duracaoCurta(blocoMin)} nos {dias} dias, por matéria{limite ? `, com até ${limite} ${limite === 1 ? 'matéria' : 'matérias'} por dia` : ''} (dentro da sua disponibilidade{arenaMin ? ', sem a Arena' : ''}):
                  </p>
                  <DivisaoTempo key="cronograma" conta={conta} partes={partes ?? daPrevia!} onMudar={guardar} onRecalcular={() => guardar(null)} nota={sobreAFatia} />
                  <div role="status" className="flex flex-col gap-1 text-[13px] leading-normal font-medium text-gold-tx empty:hidden">
                    {foraDosDias > 0 && (
                      <p className="num m-0">
                        {foraDosDias} {foraDosDias === 1 ? 'bloco não cabe' : 'blocos não cabem'} nos dias, com {limite ? `até ${limite} ${limite === 1 ? 'matéria' : 'matérias'} por dia e ` : ''}no máximo 2 blocos de cada: {previa!.semDia.map((d) => `${d.nome} ${d.blocos}`).join(', ')}.
                      </p>
                    )}
                    {previa!.blocosSemMateria > 0 && (
                      <p className="num m-0">
                        Cada matéria vai até 2 blocos por dia: {previa!.blocosSemMateria} {previa!.blocosSemMateria === 1 ? 'bloco do seu tempo livre fica' : 'blocos do seu tempo livre ficam'} sem matéria.
                      </p>
                    )}
                  </div>
                </>
              )}
              {previa && (
                <p className="m-0 text-[13px] leading-normal text-mu">
                  <strong className="text-tx">Ao criar:</strong> os {previa.cardsQueSaem} {previa.cardsQueSaem === 1 ? 'bloco pendente' : 'blocos pendentes'} do cronograma atual de hoje em diante {previa.cardsQueSaem === 1 ? 'sai' : 'saem'}{previa.avaliaEncerrado ? ' e o atual, que acaba ontem, será avaliado pelo Coruja' : ''}; {previa.reforcosQueFicam} {previa.reforcosQueFicam === 1 ? 'reforço com prazo' : 'reforços com prazo'} e tudo que você já registrou ficam.
                </p>
              )}
            </div>
          )}

          {erro && (
            <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
              {erro}
            </p>
          )}

          <div className="flex items-center justify-between">
            <span className="num text-xs text-mu toque:invisible celular:hidden">{nome === 'Resumo' ? 'Ctrl Enter cria · Esc fecha' : 'Esc fecha'}</span>
            <div className="ml-auto flex gap-2">
              {passo > 0 && <Botao onClick={() => setPasso(passo - 1)}>Voltar</Botao>}
              <Botao variante="primario" onClick={avancar} disabled={!podeAvancar || criando || (nome === 'Resumo' && !previa)}>
                {nome !== 'Resumo' ? 'Continuar' : criando ? 'Criando…' : 'Criar planejamento'}
              </Botao>
            </div>
          </div>
        </div>
      </Modal>
      {adicionando && <AdicionarMaterias onFechar={() => setAdicionando(false)} onAdicionadas={adicionadas} />}
    </>
  )
}
