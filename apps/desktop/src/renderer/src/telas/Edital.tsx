// SPEC 5 — edital como dado: blocos, disciplinas e níveis. Tópicos entram quando o edital oficial for transcrito.
import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Bloco, DisciplinaEdital, TopicoEdital } from '../../../shared/canais'
import { pf } from '../api'
import { PeDaMateria, useFocoDepois } from '../componentes/assuntos-da-materia'
import { ExcluirConcurso } from '../componentes/edital-da-pessoa/excluir'
import { useEditalDaPessoa } from '../componentes/edital-da-pessoa/lido'
import { Destaque } from '../componentes/edital-da-pessoa/moldura'
import { itensDoBloco, questoesDaMateria } from '../componentes/edital-da-pessoa/textos'
import { vizinhoDe } from '../componentes/extras/contas'
import { MateriasExtras } from '../componentes/extras/materias-extras'
import { BotaoIcone, CabecalhoColunas, CabecalhoMateria, LinhaAssunto, useMudarIncidencia, useMudarSituacao } from '../componentes/linhas-do-edital'
import { Botao, Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { Emblema, nomeDoFormato, usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { LegendaNiveis, SeletorNivel } from './Onboarding'

// SPEC 6.10 e 6.40 — conclusão e situação por assunto, e Bizu (4.8). Prévia aprovada em docs/design/previas/assuntos-do-edital.
type Filtro = 'todos' | 'nao_iniciado' | 'iniciado' | 'finalizado' | 'cobrados'

const FILTROS: [Filtro, string][] = [
  ['todos', 'Todos'],
  ['nao_iniciado', 'Não iniciados'],
  ['iniciado', 'Iniciados'],
  ['finalizado', 'Finalizados'],
  ['cobrados', 'Mais cobrados']
]
/** As partes da faixa, da mais avançada para a que falta. */
const FAIXA = [
  ['finalizado', 'Finalizados', 'bg-gold text-sobre-gold'],
  ['iniciado', 'Iniciados', 'bg-neutro-bg text-tx'],
  ['nao_iniciado', 'Não iniciados', 'bg-sf2 text-mu']
] as const

const casa = (t: TopicoEdital, f: Filtro): boolean => f === 'todos' || (f === 'cobrados' ? t.incidencia === 'alta' : t.situacao === f)

function Conclusao() {
  const { versaoMotor, versaoBizu, avisar } = useEstado()
  const formato = useFormato()
  // a partir de que fatia da barra cabe o nome, além do número
  const cabeONome = { celular: 0.3, tablet: 0.2, computador: 0.12 }[formato]
  const [lista, setLista] = useState<DisciplinaEdital[]>([])
  const [abertas, setAbertas] = useState<Set<string>>(new Set())
  const [filtro, setFiltro] = useState<Filtro>('todos')
  // as extras têm quadro próprio: aqui e nas contagens, só o edital
  const ler = useCallback(() => pf('editalProgresso').then((ds) => setLista(ds.filter((d) => !d.extra))).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void ler(), [ler, versaoMotor, versaoBizu])

  const todos = lista.flatMap((d) => d.topicos)
  const conta = (f: Filtro) => todos.filter((t) => casa(t, f)).length
  const parte = (f: Filtro) => (todos.length ? conta(f) / todos.length : 0)
  const mudarIncidencia = useMudarIncidencia(ler)
  const mudarSituacao = useMudarSituacao(ler)
  const foco = useFocoDepois()

  const alternar = (id: string) =>
    setAbertas((a) => {
      const n = new Set(a)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  const excluir = (d: DisciplinaEdital, t: TopicoEdital) => {
    // o foco vai para o assunto vizinho; sem nenhum, para "Adicionar assuntos"
    const vizinho = vizinhoDe(d.topicos.filter((x) => casa(x, filtro)).map((x) => x.id), t.id)
    void pf('assuntoExcluir', t.id)
      .then((r) => {
        foco.depois(vizinho ? `lixo:${vizinho}` : `colar:${d.id}`)
        avisar('ok', r.guardado ? `“${t.titulo}” saiu da matéria. Para trazer de volta, abra os excluídos no pé dela.` : `“${t.titulo}” foi apagado.`)
        return ler()
      })
      .catch((e: Error) => avisar('erro', e.message))
  }

  return (
    <>
      <Cartao className="flex flex-col gap-3 p-4 celular:p-3.5">
        <div role="img" aria-label={`${conta('finalizado')} finalizados, ${conta('iniciado')} iniciados, ${conta('nao_iniciado')} não iniciados`} className="num flex h-6 overflow-hidden rounded border border-bd">
          {FAIXA.map(([v, nome, cor]) =>
            conta(v) ? (
              <span key={v} className={cx('flex items-center justify-center overflow-hidden text-xs font-semibold whitespace-nowrap', cor)} style={{ width: `${parte(v) * 100}%` }}>
                {/* numa fatia estreita o número sairia cortado */}
                {parte(v) >= 0.04 && `${parte(v) > cabeONome ? `${nome} ` : ''}${Math.round(parte(v) * 100)}%`}
              </span>
            ) : null
          )}
        </div>
        <div role="group" aria-label="Filtro de assuntos" className="flex flex-wrap gap-1.5 celular:-mx-3.5 celular:flex-nowrap celular:overflow-x-auto celular:px-3.5 celular:[scrollbar-width:none]">
          {FILTROS.map(([v, nome]) => (
            <button
              key={v}
              type="button"
              aria-pressed={filtro === v}
              onClick={() => setFiltro(v)}
              className={cx('flex h-8 toque:h-11 shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3 text-[13px] font-semibold whitespace-nowrap', filtro === v ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-transparent text-tx hover:bg-hv')}
            >
              {nome}
              <span className={cx('num', filtro !== v && 'text-mu')}>{conta(v)}</span>
            </button>
          ))}
        </div>
      </Cartao>
      <Cartao className="flex flex-col overflow-hidden">
        {lista.map((d) => {
          const aberta = abertas.has(d.id)
          const vistos = d.topicos.filter((t) => casa(t, filtro))
          const vazia = d.topicos.length > 0 ? 'Nenhum assunto neste filtro.' : d.excluidos.length > 0 ? 'Todos os assuntos foram excluídos: o Mentor estuda a matéria inteira.' : 'Os tópicos entram quando o edital oficial for transcrito e revisado.'
          return (
            <div key={d.id} className="border-b border-bd last:border-b-0">
              <CabecalhoMateria d={d} aberta={aberta} semAssuntos="sem tópicos" onAlternar={() => alternar(d.id)} />
              {aberta && (
                <div className="border-t border-bd">
                  {vistos.length === 0 ? (
                    <p className="m-0 px-4 py-4 text-[13px] text-mu">{vazia}</p>
                  ) : (
                    <>
                      <CabecalhoColunas />
                      <div className="divide-y divide-bd">
                        {vistos.map((t) => (
                          <LinhaAssunto
                            key={t.id}
                            t={t}
                            onIncidencia={mudarIncidencia}
                            onSituacao={mudarSituacao}
                            acoes={
                              recursos().assuntos && (
                                <BotaoIcone nome={`Excluir ${t.titulo}`} dica="Excluir" botaoRef={foco.volta(`lixo:${t.id}`)} onClick={() => excluir(d, t)}>
                                  <Trash2 size={15} aria-hidden />
                                </BotaoIcone>
                              )
                            }
                          />
                        ))}
                      </div>
                    </>
                  )}
                  {recursos().assuntos && <PeDaMateria d={d} ler={ler} foco={foco} />}
                </div>
              )}
            </div>
          )
        })}
      </Cartao>
    </>
  )
}

/** O alto da tela no concurso que a pessoa criou: só nele o edital pode ser corrigido e o concurso, excluído. */
function DaPessoa() {
  const { atual } = usePerfis()
  const { abrirOutroConcurso } = useEstado()
  const [excluindo, setExcluindo] = useState(false)
  return (
    <>
      <header className="flex items-center gap-4 celular:flex-wrap">
        <Emblema className="h-[62px] w-[52px] shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="m-0 font-titulo text-[26px] leading-tight font-bold normal-case! [overflow-wrap:anywhere]">{atual.cargo}</h1>
          <p className="m-0 text-sm text-mu">{[atual.instituicao, atual.banca, nomeDoFormato(atual.formato)].filter(Boolean).join(' · ')}</p>
        </div>
        <div className="flex flex-wrap gap-2 celular:w-full celular:*:flex-1">
          <Botao tamanho="sm" onClick={() => abrirOutroConcurso('corrigir')}>
            Corrigir edital
          </Botao>
          <Botao tamanho="sm" variante="perigo" onClick={() => setExcluindo(true)}>
            Excluir concurso
          </Botao>
        </div>
      </header>
      <Destaque>Você criou este concurso a partir de um edital. Confira no edital oficial antes de decidir o que estudar.</Destaque>
      {excluindo && <ExcluirConcurso onFechar={() => setExcluindo(false)} />}
    </>
  )
}

/** O número calculado pelo app nunca aparece como se fosse do edital. */
function Questoes({ valor, nota }: { valor: number | null; nota: string | null }) {
  if (valor !== null) return <>{valor}</>
  return (
    <>
      não informado
      <small className="block text-xs text-mu">{nota}</small>
    </>
  )
}

export function Edital() {
  const lido = useEditalDaPessoa()
  const { disciplinas, config, avisar, recarregar } = useEstado()
  const { atual } = usePerfis()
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
      {atual.daPessoa ? <DaPessoa /> : <Titulo sub={`Versão ${config?.editalVersao ?? ''}`}>Edital</Titulo>}
      <p className="m-0 max-w-[820px] text-sm text-mu">
        {recursos().assuntos
          ? 'O app marca a situação pelo que você registra, e você pode mudar. Finalizado vale os 40% do estudo e o Mentor para de programar teoria do assunto; bateria (40%) e revisão (20%) continuam.'
          : 'Tópico: 40% quando a Teoria ou o Mapeamento está feito, 40% com uma bateria de 10 itens ou mais, 20% com a Revisão. A disciplina é a média dos tópicos.'}
      </p>
      <Conclusao />
      {recursos().extras && <MateriasExtras />}
      <h2 className="m-0 mt-2 font-titulo text-lg font-bold">Blocos e níveis</h2>
      {atual.notaDoEdital && <p className="m-0 max-w-[760px] text-sm text-mu">{atual.notaDoEdital}</p>}
      {blocos.map((b) => {
        const ds = disciplinas.filter((d) => d.bloco === b.id)
        const itens = !atual.daPessoa ? b.itens : lido && itensDoBloco(lido, b.id)
        return (
          <Cartao key={b.id} className="flex flex-col px-5 pt-4 pb-2 celular:overflow-x-auto celular:px-3">
            <div className="flex items-baseline justify-between">
              <h2 className="m-0 font-titulo text-base font-bold">Bloco {b.id}</h2>
              {itens !== null && <span className="num text-xs text-mu">{itens} itens</span>}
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
                    <td className="num border-b border-bd py-1.5 text-right">{atual.daPessoa ? lido && <Questoes {...questoesDaMateria(lido, d.id)} /> : d.itensEstimados}</td>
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
