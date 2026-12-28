// SPEC 5 — edital como dado: blocos, disciplinas e níveis. Tópicos entram quando o edital oficial for transcrito.
import { useCallback, useEffect, useState } from 'react'
import type { Bloco, DisciplinaEdital, Incidencia, TopicoEdital } from '../../../shared/canais'
import { pf } from '../api'
import { ExcluirConcurso } from '../componentes/edital-da-pessoa/excluir'
import { useEditalDaPessoa } from '../componentes/edital-da-pessoa/lido'
import { Destaque } from '../componentes/edital-da-pessoa/moldura'
import { itensDoBloco, questoesDaMateria } from '../componentes/edital-da-pessoa/textos'
import { MateriasExtras } from '../componentes/extras/materias-extras'
import { CabecalhoMateria, LinhaAssunto, useMudarIncidencia } from '../componentes/linhas-do-edital'
import { Botao, Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { Emblema, nomeDoFormato, usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { LegendaNiveis, SeletorNivel } from './Onboarding'

// SPEC 6.10 — conclusão por tópico e Bizu (4.8). Prévia da Fase 3 aprovada.
type Filtro = 'todos' | 'cobrados' | 'naoVistos'

function Conclusao() {
  const { atual } = usePerfis()
  const { versaoMotor, versaoBizu, avisar } = useEstado()
  const [lista, setLista] = useState<DisciplinaEdital[]>([])
  const [abertas, setAbertas] = useState<Set<string>>(new Set())
  const [filtro, setFiltro] = useState<Filtro>('todos')
  // as extras têm quadro próprio: aqui e nas contagens de incidência, só o edital
  const ler = useCallback(() => pf('editalProgresso').then((ds) => setLista(ds.filter((d) => !d.extra))).catch((e: Error) => avisar('erro', e.message)), [avisar])
  useEffect(() => void ler(), [ler, versaoMotor, versaoBizu])

  const todos = lista.flatMap((d) => d.topicos)
  const conta = (n: Incidencia) => todos.filter((t) => t.incidencia === n).length
  const ajustados = todos.filter((t) => t.incidenciaUsuario).length
  const visivel = (t: TopicoEdital) => (filtro === 'cobrados' ? t.incidencia === 'alta' : filtro === 'naoVistos' ? !t.estudo : true)
  const mudarIncidencia = useMudarIncidencia(ler)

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
            <button key={o.v} type="button" aria-pressed={filtro === o.v} onClick={() => setFiltro(o.v)} className={cx('h-8 cursor-pointer rounded-md border-0 px-3 text-[13px] font-semibold', filtro === o.v ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}>
              {o.r}
            </button>
          ))}
        </div>
        <div className="num flex flex-wrap gap-x-4 gap-y-1 text-xs text-mu">
          <span><strong className="text-gold-tx">Alta</strong> {conta('alta')} tópicos</span>
          <span><strong className="text-tx">Média</strong> {conta('media')}</span>
          <span><strong className="text-tx">Baixa</strong> {conta('baixa')}</span>
          <span><strong className="text-tx">Ajustados por você</strong> {ajustados}</span>
        </div>
      </div>
      <p className="m-0 max-w-[820px] text-xs leading-normal text-mu">{atual.daPessoa ? 'Clique em Alta, Média ou Baixa para ajustar: o seu ajuste muda a ordem que o Mentor usa. Tópico sem ajuste conta como média.' : 'Clique em Alta, Média ou Baixa para ajustar: o seu ajuste vale mais que o dossiê e muda a ordem que o Mentor usa. Tópico sem dado conta como média.'}</p>
      <Cartao className="flex flex-col overflow-hidden">
        {lista.map((d) => {
          const aberta = abertas.has(d.id)
          return (
            <div key={d.id} className="border-b border-bd last:border-b-0">
              <CabecalhoMateria d={d} aberta={aberta} semAssuntos="sem tópicos" onAlternar={() => alternar(d.id)} />
              {aberta && (
                <div className="flex flex-col px-4 pt-1 pb-3 pl-10">
                  {d.topicos.length === 0 && <p className="m-0 py-2 text-[13px] text-mu">Os tópicos entram quando o edital oficial for transcrito e revisado.</p>}
                  {d.topicos.filter(visivel).length === 0 && d.topicos.length > 0 && <p className="m-0 py-2 text-[13px] text-mu">Nenhum tópico neste filtro.</p>}
                  {d.topicos.filter(visivel).map((t) => (
                    <LinhaAssunto key={t.id} t={t} onIncidencia={mudarIncidencia} />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </Cartao>
    </div>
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
      <p className="m-0 max-w-[760px] text-sm text-mu">
        Tópico: 40% quando a Teoria ou o Mapeamento está feito, 40% com uma bateria de 10 itens ou mais, 20% com a Revisão. A disciplina é a média dos tópicos.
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
