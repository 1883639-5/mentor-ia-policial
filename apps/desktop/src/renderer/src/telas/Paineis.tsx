// SPEC 4.9 / 6.12 / 6.13 — painéis: Benchmark e Prontidão, Desempenho, Padrão de Erros, Jornada e Favoritas.
// Gráficos em SVG puro, só com os tokens de tema (prévia da Fase 4 aprovada).
import { NOMES_CAUSAS, formatarNumero, type Causa, type Formato } from '@pf/core-engine'
import { Star } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Favorita, NotaCorte, PainelBenchmark, PainelDesempenho, PainelErros, PainelJornada, PainelTipos, PeriodoTipos } from '../../../shared/canais'
import { pf } from '../api'
import { AtalhoCorrigir } from '../componentes/edital-da-pessoa/lido'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, Segmentado, Titulo, campoBase, cx } from '../componentes/ui'
import { useEstado, type AbaPaineis as Aba } from '../estado'
import { HistoricoAvaliacoes } from './Avaliacao'
import { useContador } from '../componentes/animacao'
import { dataBR, horas } from '../formato'
import { useFormato } from '../formato-tela'
import { usePerfis } from '../perfil'
import { estilosDosBlocos, faltaParaProjecao, faltaParaProntidao, nomeDoBloco } from '../textos'

const ABAS: { id: Aba; nome: string; sub: string }[] = [
  { id: 'benchmark', nome: 'Benchmark', sub: 'Últimos 28 dias' },
  { id: 'desempenho', nome: 'Desempenho', sub: 'Últimas 8 semanas' },
  { id: 'erros', nome: 'Padrão de Erros', sub: 'Últimos 28 dias' },
  { id: 'jornada', nome: 'Jornada', sub: 'Últimos 12 meses' },
  { id: 'favoritas', nome: 'Favoritas', sub: 'Para a revisão de véspera' },
  { id: 'avaliacoes', nome: 'Avaliações', sub: 'A cada cronograma' }
]

const pct = (x: number | null, casas = 0): string => (x === null ? '—' : `${(x * 100).toFixed(casas).replace('.', ',')}%`)
function useCarregar<T>(buscar: () => Promise<T>): { dados: T | null; recarregar(): void } {
  const { avisar, versaoMotor } = useEstado()
  const [dados, setDados] = useState<T | null>(null)
  const [versao, setVersao] = useState(0)
  useEffect(() => {
    let vivo = true
    buscar()
      .then((d) => vivo && setDados(d))
      .catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versao, versaoMotor])
  return { dados, recarregar: useCallback(() => setVersao((v) => v + 1), []) }
}

export function Paineis() {
  const { abaPaineis: aba, setAbaPaineis: setAba } = useEstado()
  const atual = ABAS.find((a) => a.id === aba)!
  const toque = useFormato() !== 'computador'
  const faixa = useRef<HTMLElement>(null)
  useEffect(() => {
    if (toque) faixa.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' })
  }, [aba, toque])
  return (
    <>
      <Titulo
        sub={atual.sub}
        acao={
          <nav ref={faixa} aria-label="Painéis" className="flex flex-wrap rounded-lg border border-bd bg-sf p-[3px] toque:w-full toque:min-w-0 toque:flex-nowrap toque:overflow-x-auto">
            {ABAS.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-current={a.id === aba ? 'page' : undefined}
                onClick={() => setAba(a.id)}
                className={cx('h-[34px] cursor-pointer rounded-md border-0 px-3.5 text-sm font-semibold toque:shrink-0', a.id === aba ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
              >
                {a.nome}
              </button>
            ))}
          </nav>
        }
      >
        {atual.nome}
      </Titulo>
      {aba === 'benchmark' && <Benchmark />}
      {aba === 'desempenho' && <Desempenho />}
      {aba === 'erros' && <Erros />}
      {aba === 'jornada' && <Jornada />}
      {aba === 'favoritas' && <Favoritas />}
      {aba === 'avaliacoes' && <HistoricoAvaliacoes />}
    </>
  )
}

// ---------- Benchmark ----------

function Benchmark() {
  const { atual } = usePerfis()
  const { dados, recarregar } = useCarregar(() => pf('painelBenchmark'))
  const [cadastro, setCadastro] = useState(false)
  const projAnimada = useContador(dados?.projecao.completa ? Math.round(dados.projecao.total * 10) / 10 : null)
  if (!dados) return <div aria-busy="true" className="h-64" />
  const { projecao, corte, prontidao: pr } = dados
  const total = projecao.itensProva
  const semTotal = projecao.falta === 'total'
  const proj = projecao.completa ? projecao.total : null
  // 6.21: o Benchmark usa o formato padrão do perfil; na múltipla escolha a projeção é de acertos
  const me = projecao.formato === 'me'
  return (
    <>
      <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)] gap-[18px] toque:max-[999px]:grid-cols-1">
        <Cartao aria-labelledby="h-proj" className="flex flex-col gap-[18px] p-6 celular:p-4">
          <h2 id="h-proj" className="m-0 font-titulo text-[15px] font-bold">
            Nota projetada
          </h2>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="num text-[56px] leading-none font-bold tracking-[-2px] text-gold-tx">{projAnimada === null ? '—' : formatarNumero(Math.round(projAnimada * 10) / 10)}</span>
            <span className="text-[15px] text-mu">{me ? 'acertos' : 'líquidos'}{semTotal ? '' : ` de ${total}`}</span>
          </div>
          {proj === null && <p className="m-0 text-[13px] text-mu">{faltaParaProjecao(atual, projecao.falta, projecao.porBloco.length)}</p>}
          {projecao.falta && <AtalhoCorrigir />}
          {!semTotal && (
          <div className="flex flex-col gap-2">
            <div role="img" aria-label={corte ? `Nota projetada ${formatarNumero(proj)} contra corte de referência ${formatarNumero(corte.notaLiquida)}` : 'Nota projetada; sem corte cadastrado'} className="relative h-3.5 rounded bg-neutro-bg">
              <div className="an-barra absolute inset-y-0 left-0 rounded bg-gold" style={{ width: `${Math.max(0, Math.min(1, (proj ?? 0) / total)) * 100}%` }} />
              {corte && <div className="absolute -top-[5px] -bottom-[5px] w-[3px] rounded-sm bg-tx" style={{ left: `${Math.min(1, corte.notaLiquida / total) * 100}%` }} />}
            </div>
            <div className="flex flex-wrap justify-between gap-3 text-[13px] text-mu">
              <span>0</span>
              {corte ? (
                <span>
                  Corte de referência <b className="num text-tx">{formatarNumero(corte.notaLiquida)}</b> ({corte.ano})
                  {proj !== null && corte.notaLiquida > proj && (
                    <>
                      {' '}
                      · faltam <b className="num text-al-tx">{formatarNumero(Math.round((corte.notaLiquida - proj) * 10) / 10)}</b>
                    </>
                  )}
                </span>
              ) : (
                <span>Sem nota de corte cadastrada</span>
              )}
              <span>{total}</span>
            </div>
          </div>
          )}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="text-left text-xs tracking-[0.5px] text-mu">
                  <th scope="col" className="border-b border-bd py-2 font-semibold">Bloco</th>
                  <th scope="col" className="border-b border-bd py-2 text-right font-semibold">{me ? 'Acerto' : 'Acerto líquido'}</th>
                  <th scope="col" className="border-b border-bd py-2 text-right font-semibold">Itens</th>
                  <th scope="col" className="border-b border-bd py-2 text-right font-semibold">Projeção</th>
                </tr>
              </thead>
              <tbody className="num">
                {projecao.porBloco.map((x) => (
                  <tr key={x.id}>
                    <td className="border-b border-bd py-2.5 font-sans">
                      {nomeDoBloco(atual, x.id)}
                      {x.antigo && <span className="ml-1.5 rounded bg-neutro-bg px-[7px] py-0.5 font-sans text-[11px] font-semibold text-mu">dado antigo</span>}
                    </td>
                    <td className="border-b border-bd text-right">{pct(x.AL)}</td>
                    <td className="border-b border-bd text-right">{projecao.falta ? '—' : x.itens}</td>
                    <td className="border-b border-bd text-right font-bold">{x.projetada === null ? '—' : formatarNumero(Math.round(x.projetada * 10) / 10)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="m-0 text-[13px] leading-normal text-mu">
            {me ? 'Acerto = certas ÷ itens, somando baterias e simulados de múltipla escolha' : 'Acerto líquido = (certas − erradas) ÷ itens, somando baterias e simulados de Certo ou Errado'} do bloco nos últimos 28 dias, o formato padrão do perfil. Bloco sem dados no período usa a última janela com dados.
          </p>
        </Cartao>

        <Cartao aria-labelledby="h-pront" className="flex flex-col gap-4 p-6 celular:p-4">
          <h2 id="h-pront" className="m-0 font-titulo text-[15px] font-bold">
            Prontidão
          </h2>
          <div className="flex items-center gap-[18px]">
            <Anel valor={pr.total} />
            <p className="m-0 text-sm leading-normal text-mu">
              {pr.total === null
                ? corte || projecao.falta
                  ? faltaParaProntidao(atual, projecao.falta, projecao.porBloco.length)
                  : 'Cadastre uma nota de corte de referência para calcular a prontidão. O app não inventa essa nota.'
                : 'Mistura cobertura do edital, desempenho contra o corte e constância. Entra no relatório "Pronto para Pós-Edital".'}
            </p>
          </div>
          <div className="flex flex-col gap-3">
            <Componente nome="Cobertura do edital" peso="0,4" valor={pr.cobertura} detalhe={`${pr.topicosConcluidos} de ${pr.topicosTotal} tópicos com 80% ou mais`} />
            <Componente nome="Desempenho" peso="0,4" valor={pr.desempenho} detalhe={corte && proj !== null ? `nota projetada ${formatarNumero(Math.round(proj * 10) / 10)} ÷ corte ${formatarNumero(corte.notaLiquida)}` : 'precisa de projeção e de corte'} />
            <Componente nome="Constância" peso="0,2" valor={pr.constancia} detalhe={`${pr.diasEstudados} de 56 dias estudados nas últimas 8 semanas`} />
          </div>
        </Cartao>
      </div>

      <Cartao aria-labelledby="h-corte" className="flex flex-wrap items-center gap-4 px-5 py-4">
        <div className="flex min-w-[260px] flex-1 flex-col gap-1">
          <h2 id="h-corte" className="m-0 font-titulo text-[15px] font-bold">
            Notas de corte de referência
          </h2>
          <span className="text-[13px] text-mu">{semTotal ? 'O edital não informa o total de questões. Informe em Corrigir edital para cadastrar a nota de corte.' : 'Você cadastra a partir do resultado oficial; a de maior ano é a usada no Benchmark.'}</span>
        </div>
        {dados.notasCorte.map((n) => (
          <span key={n.id} className="inline-flex h-8 items-center gap-2 rounded-md bg-neutro-bg px-3 text-[13px]">
            {n.ano} · {n.cargo} · <b className="num">{formatarNumero(n.notaLiquida)}</b>
            <ExcluirCorte nota={n} aoExcluir={recarregar} />
          </span>
        ))}
        {semTotal ? <AtalhoCorrigir /> : <Botao onClick={() => setCadastro(true)}>Cadastrar nota de corte</Botao>}
      </Cartao>
      {cadastro && <ModalCorte total={total} me={me} onFechar={() => setCadastro(false)} onSalvo={() => (setCadastro(false), recarregar())} />}
    </>
  )
}

function ExcluirCorte({ nota, aoExcluir }: { nota: NotaCorte; aoExcluir(): void }) {
  const { avisar } = useEstado()
  return (
    <button
      type="button"
      aria-label={`Excluir a nota de corte de ${nota.ano}`}
      onClick={() => void pf('notaCorteExcluir', nota.id).then(aoExcluir).catch((e: Error) => avisar('erro', e.message))}
      className="cursor-pointer border-0 bg-transparent p-0 text-base leading-none text-mu hover:text-al-tx"
    >
      ×
    </button>
  )
}

function ModalCorte({ total, me, onFechar, onSalvo }: { total: number; me: boolean; onFechar(): void; onSalvo(): void }) {
  const { avisar } = useEstado()
  const [ano, setAno] = useState('')
  const { atual } = usePerfis()
  const [cargo, setCargo] = useState(atual.cargo)
  const [nota, setNota] = useState('')
  const [obs, setObs] = useState('')
  const salvar = (e: React.FormEvent) => {
    e.preventDefault()
    void pf('notaCorteSalvar', { ano: parseInt(ano, 10), cargo, notaLiquida: parseFloat(nota.replace(',', '.')), obs: obs || null })
      .then(() => (avisar('ok', 'Nota de corte cadastrada.'), onSalvo()))
      .catch((x: Error) => avisar('erro', x.message))
  }
  return (
    <Modal titulo="Cadastrar nota de corte" onFechar={onFechar}>
      <form onSubmit={salvar} className="flex flex-col gap-3.5">
        <p className="m-0 text-[13px] leading-normal text-mu">{me ? 'A nota do último corte (acertos)' : 'A nota líquida do último corte (certas − erradas)'}, de 0 a {total}. Use o resultado oficial do concurso que você quer como referência.</p>
        <label className="flex flex-col gap-1.5 text-[13px] text-mu">
          Ano do concurso
          <input className={campoBase} inputMode="numeric" value={ano} onChange={(e) => setAno(e.target.value)} placeholder="2021" required />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-mu">
          Cargo
          <input className={campoBase} value={cargo} onChange={(e) => setCargo(e.target.value)} required />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-mu">
          {me ? 'Nota de corte (acertos)' : 'Nota líquida de corte'}
          <input className={campoBase} inputMode="decimal" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="70,0" required />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-mu">
          Observação (opcional)
          <input className={campoBase} value={obs} onChange={(e) => setObs(e.target.value)} placeholder="ampla concorrência" />
        </label>
        <div className="flex justify-end gap-2.5">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" type="submit">
            Cadastrar
          </Botao>
        </div>
      </form>
    </Modal>
  )
}

function Anel({ valor }: { valor: number | null }) {
  const r = 50
  const circ = 2 * Math.PI * r
  return (
    <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label={valor === null ? 'Prontidão sem valor' : `Prontidão ${Math.round(valor * 100)}%`} className="shrink-0">
      <circle cx="60" cy="60" r={r} fill="none" strokeWidth="12" style={{ stroke: 'var(--neutro-bg)' }} />
      {valor !== null && <circle className="an-anel" cx="60" cy="60" r={r} fill="none" strokeWidth="12" strokeLinecap="round" strokeDasharray={`${circ * valor} ${circ}`} transform="rotate(-90 60 60)" style={{ stroke: 'var(--ok)' }} />}
      <text x="60" y="68" textAnchor="middle" className="num" fontSize="26" fontWeight="700" style={{ fill: 'var(--tx)' }}>
        {valor === null ? '—' : `${Math.round(valor * 100)}%`}
      </text>
    </svg>
  )
}

function Componente({ nome, peso, valor, detalhe }: { nome: string; peso: string; valor: number | null; detalhe: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between gap-2 text-sm">
        <span>
          {nome} <span className="text-xs text-mu">· peso {peso}</span>
        </span>
        <b className="num">{pct(valor)}</b>
      </div>
      <div className="h-1.5 rounded-sm bg-neutro-bg">
        <div className="an-barra h-1.5 rounded-sm bg-fed" style={{ width: `${Math.min(1, valor ?? 0) * 100}%` }} />
      </div>
      <span className="text-xs text-mu">{detalhe}</span>
    </div>
  )
}

// ---------- Desempenho ----------

/** 6.21: cada formato em separado; o padrão do perfil primeiro. */
function Desempenho() {
  const [formato, setFormato] = useState<Formato | undefined>(undefined)
  return <DesempenhoDoFormato key={formato ?? 'padrao'} formato={formato} onFormato={setFormato} />
}

function DesempenhoDoFormato({ formato, onFormato }: { formato: Formato | undefined; onFormato(f: Formato): void }) {
  const { dados } = useCarregar(() => pf('painelDesempenho', formato))
  if (!dados) return <div aria-busy="true" className="h-64" />
  const me = dados.formato === 'me'
  const corte = me ? dados.regua : 0.5
  const linha = (d: (typeof dados.disciplinas)[number]) => (
    <tr key={d.id}>
      <td className="border-b border-bd px-5 py-[7px] toque:sticky toque:left-0 toque:z-10 toque:bg-sf celular:w-[140px] celular:min-w-[140px] celular:px-3">
        {d.nome} {!d.extra && <span className="text-xs text-mu">· Bloco {d.bloco}</span>}
      </td>
      <td className="border-b border-bd px-3 py-[7px]">
        <div className="flex items-center gap-2.5">
          <div className="h-2 flex-1 rounded bg-neutro-bg">
            <div className={cx('an-barra h-2 rounded', (d.al ?? 0) < corte ? 'bg-al' : 'bg-ok')} style={{ width: `${Math.max(0, Math.min(1, d.al ?? 0)) * 100}%` }} />
          </div>
          <b className="num w-12 text-right">{pct(d.al)}</b>
        </div>
      </td>
      <td className={cx('num border-b border-bd px-3 py-[7px] text-right', d.variacaoPP === null ? 'text-mu' : d.variacaoPP > 0 ? 'text-ok-tx' : d.variacaoPP < 0 ? 'text-al-tx' : 'text-mu')}>
        {d.variacaoPP === null ? 'sem base' : d.variacaoPP > 0 ? `+${d.variacaoPP} p.p.` : d.variacaoPP < 0 ? `−${Math.abs(d.variacaoPP)} p.p.` : '0'}
      </td>
      <td className="num border-b border-bd px-5 py-[7px] text-right text-mu">{d.n}</td>
    </tr>
  )

  return (
    <>
      {dados.formatos.length > 1 && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Segmentado
            rotulo="Formato das questões"
            valor={dados.formato}
            onChange={onFormato}
            opcoes={dados.formatos.map((f) => ({ v: f, r: f === 'me' ? 'Múltipla escolha' : 'Certo ou Errado' }))}
          />
          <span className="text-[13px] text-mu">{me ? 'Acerto = certas ÷ questões; o erro não desconta.' : 'Acerto líquido = (certas − erradas) ÷ questões.'} Os dois formatos não se somam.</span>
        </div>
      )}
      <Cartao aria-labelledby="h-blocos" className="flex flex-col gap-3 px-6 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="h-blocos" className="m-0 font-titulo text-[15px] font-bold">
            {me ? 'Acerto' : 'Acerto líquido'} por semana, por bloco
          </h2>
          <span className="text-[13px] text-mu">semana fechada de domingo a sábado</span>
        </div>
        <GraficoSemanal d={dados} />
      </Cartao>
      <Cartao aria-labelledby="h-disc" className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pt-4 pb-2.5">
          <h2 id="h-disc" className="m-0 font-titulo text-[15px] font-bold">
            Por disciplina · últimos 28 dias
          </h2>
          <span className="text-[13px] text-mu">variação contra os 28 dias anteriores</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-sm">
            <thead>
              <tr className="text-left text-xs tracking-[0.5px] text-mu">
                <th scope="col" className="border-b border-bd px-5 py-2 font-semibold toque:sticky toque:left-0 toque:z-10 toque:bg-sf celular:px-3">Disciplina</th>
                <th scope="col" className="w-2/5 border-b border-bd px-3 py-2 font-semibold">{me ? 'Acerto' : 'Acerto líquido'}</th>
                <th scope="col" className="border-b border-bd px-3 py-2 text-right font-semibold">Variação</th>
                <th scope="col" className="border-b border-bd px-5 py-2 text-right font-semibold">Questões</th>
              </tr>
            </thead>
            <tbody>{dados.disciplinas.filter((d) => !d.extra).map(linha)}</tbody>
            {dados.disciplinas.some((d) => d.extra) && (
              <tbody>
                <tr>
                  <th scope="rowgroup" colSpan={4} className="border-b border-bd px-5 pt-4 pb-1.5 text-left text-xs font-semibold tracking-[0.5px] text-mu celular:px-3">
                    <span className="toque:sticky toque:left-5 celular:left-3">Matérias extras</span>
                  </th>
                </tr>
                {dados.disciplinas.filter((d) => d.extra).map(linha)}
              </tbody>
            )}
          </table>
        </div>
      </Cartao>
    </>
  )
}

function GraficoSemanal({ d }: { d: PainelDesempenho }) {
  // no celular o gráfico é desenhado mais estreito: esticado de 880 para 330 px, a letra ficaria ilegível
  const celular = useFormato() === 'celular'
  const { disciplinas } = useEstado()
  // a animação da linha usa o mesmo tracejado e o cobre; no concurso da pessoa, que pode ter mais blocos do que cores, vale o traço
  const tracejado = usePerfis().atual.daPessoa
  const estilos = estilosDosBlocos([...new Set(disciplinas.filter((x) => !x.extra).map((x) => x.bloco))])
  const valores = d.semanas.flatMap((s) => Object.values(s.blocos))
  if (valores.length === 0) return <p className="m-0 py-10 text-center text-sm text-mu">Sem baterias nem simulados nas últimas 8 semanas.</p>
  const alto = Math.max(0.8, Math.ceil(Math.max(...valores) * 5) / 5)
  const baixo = Math.min(0, Math.floor(Math.min(...valores) * 5) / 5)
  const largura = celular ? 360 : 880
  const X0 = celular ? 36 : 50
  const X1 = celular ? 296 : 750
  const Y0 = 8
  const Y1 = 200
  const x = (i: number) => X0 + (i * (X1 - X0)) / Math.max(1, d.semanas.length - 1)
  const y = (v: number) => Y1 - ((v - baixo) / (alto - baixo)) * (Y1 - Y0)
  const marcas: number[] = []
  for (let m = baixo; m <= alto + 1e-9; m += 0.2) marcas.push(Math.round(m * 10) / 10)
  const rotulo = d.semanas.map((s) => s.inicio.slice(8) + '/' + s.inicio.slice(5, 7))
  // Rótulos no fim das linhas: se os últimos pontos estão colados, afasta um do outro (mínimo de 16 px).
  const ultimoY = new Map<string, number>()
  for (const b of estilos) {
    const i = d.semanas.map((s) => s.blocos[b.id]).findLastIndex((v) => v !== undefined)
    if (i >= 0) ultimoY.set(b.id, y(d.semanas[i]!.blocos[b.id]!))
  }
  const rotuloY = new Map<string, number>()
  let anterior = -Infinity
  for (const [id, yy] of [...ultimoY].sort((a, c) => a[1] - c[1])) {
    const pos = Math.max(yy, anterior + 16)
    rotuloY.set(id, pos)
    anterior = pos
  }
  const resumo = estilos.map((b) => {
    const vs = d.semanas.map((s) => s.blocos[b.id]).filter((v): v is number => v !== undefined)
    return vs.length ? `Bloco ${b.id} de ${Math.round(Math.min(...vs) * 100)}% a ${Math.round(Math.max(...vs) * 100)}%` : null
  })
    .filter(Boolean)
    .join(', ')
  return (
    <svg viewBox={`0 0 ${largura} 230`} width="100%" role="img" aria-label={`${d.formato === 'me' ? 'Acerto' : 'Acerto líquido'} semanal: ${resumo}`} className="block max-h-[260px]">
      <g className="num" fontSize="11" style={{ fill: 'var(--mu)' }}>
        {marcas.map((m) => (
          <g key={m}>
            <line x1={X0} y1={y(m)} x2={X1} y2={y(m)} style={{ stroke: 'var(--bd)' }} />
            <text x={X0 - 10} y={y(m) + 4} textAnchor="end">
              {Math.round(m * 100)}%
            </text>
          </g>
        ))}
        {d.semanas.map((s, i) =>
          // no celular, uma data sim, outra não (a última sempre)
          celular && (d.semanas.length - 1 - i) % 2 ? null : (
            <text key={s.inicio} x={x(i)} y={222} textAnchor="middle">
              {rotulo[i]}
            </text>
          )
        )}
      </g>
      {estilos.map((b) => {
        const pts = d.semanas.map((s, i) => (s.blocos[b.id] === undefined ? null : ([x(i), y(s.blocos[b.id]!)] as const)))
        const trechos: (readonly [number, number])[][] = []
        for (const p of pts) {
          if (p === null) trechos.push([])
          else (trechos.length ? trechos[trechos.length - 1]! : trechos[trechos.push([]) - 1]!).push(p)
        }
        const ultimo = [...pts].reverse().find((p) => p !== null)
        return (
          <g key={b.id}>
            {trechos.map((t, k) => (t.length > 1 ? <polyline key={k} {...(tracejado ? { className: 'an-ponto', strokeLinecap: 'butt' } : { pathLength: 1, className: 'an-linha', strokeLinecap: 'round' })} points={t.map((p) => p.join(',')).join(' ')} fill="none" strokeWidth="3" strokeLinejoin="round" strokeDasharray={b.traco} style={{ stroke: b.cor }} /> : null))}
            {pts.map((p, i) => (p ? <circle key={i} className="an-ponto" cx={p[0]} cy={p[1]} r="3.5" style={{ fill: b.cor, ['--atraso' as string]: '600ms' }} /> : null))}
            {ultimo && (
              <text className="an-ponto" style={{ fill: 'var(--tx)', ['--atraso' as string]: '600ms' }} x={Math.min(ultimo[0] + (celular ? 8 : 12), largura - (celular ? 50 : 80))} y={(rotuloY.get(b.id) ?? ultimo[1]) + 4} fontFamily="Inter, sans-serif" fontSize="13" fontWeight="600">
                Bloco {b.id}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

// ---------- Padrão de Erros ----------

function Erros() {
  const { dados } = useCarregar(() => pf('painelErros'))
  if (!dados) return <div aria-busy="true" className="h-64" />
  if (dados.total === 0) return <Cartao className="p-8 text-center text-sm text-mu">Nenhum erro classificado nos últimos 28 dias. Registre as baterias com a causa de cada erro e o quadro aparece aqui.</Cartao>
  return <QuadroErros d={dados} />
}

function QuadroErros({ d }: { d: PainelErros }) {
  const toque = useFormato() !== 'computador'
  // no toque não há dica: o número vira botão, e o texto aparece embaixo do quadro
  const [lido, setLido] = useState<string | null>(null)
  const { destaques: x } = d
  const max = Math.max(...d.linhas.flatMap((l) => Object.values(l.causas) as number[]))
  const nome = (c: Causa) => NOMES_CAUSAS[c]
  const cards = [
    x.causaPrincipal && { rotulo: 'Causa que mais pesa', titulo: `${nome(x.causaPrincipal.causa)} · ${Math.round(x.causaPrincipal.pct * 100)}%`, texto: `${x.causaPrincipal.n} de ${d.total} erros dos últimos 28 dias.` },
    x.concentracao && { rotulo: 'Maior concentração', titulo: `${nome(x.concentracao.causa)} em ${x.concentracao.disciplina}`, texto: `${x.concentracao.n} de ${x.concentracao.totalDisciplina} erros dessa disciplina.` },
    x.subiu && { rotulo: 'Subiu em relação aos 28 dias anteriores', titulo: nome(x.subiu.causa), texto: `De ${x.subiu.de} para ${x.subiu.para} erros.` }
  ].filter(Boolean) as { rotulo: string; titulo: string; texto: string }[]
  return (
    <>
      <div className="grid grid-cols-3 gap-3.5 celular:grid-cols-2">
        {cards.map((c) => (
          <Cartao key={c.rotulo} className="flex flex-col gap-1.5 px-[18px] py-4 celular:px-3">
            <span className="num text-[11px] font-medium text-mu">{c.rotulo}</span>
            <b className="font-titulo text-lg celular:text-[15px]">{c.titulo}</b>
            <span className="text-[13px] leading-normal text-mu">{c.texto}</span>
          </Cartao>
        ))}
      </div>
      <Cartao aria-labelledby="h-mapa" className="overflow-hidden">
        <div className="flex flex-wrap items-baseline justify-between gap-3 px-5 pt-4 pb-2.5">
          <h2 id="h-mapa" className="m-0 font-titulo text-[15px] font-bold">
            Causas × disciplina
          </h2>
          <span className="text-[13px] text-mu">número de erros; quanto mais forte a cor, mais erros · {d.total} no total</span>
        </div>
        <div className="overflow-x-auto px-[17px] pb-3.5">
          <table className="w-full min-w-[760px] border-separate text-[13px]" style={{ borderSpacing: 3 }}>
            <thead>
              <tr className="text-xs text-mu">
                <th scope="col" className="px-1 py-1.5 text-left font-semibold toque:sticky toque:left-0 toque:z-10 toque:bg-sf">Disciplina</th>
                {d.causas.map((c) => (
                  <th key={c} scope="col" className="px-1 py-1.5 text-center font-semibold">
                    {NOMES_CAUSAS[c]}
                  </th>
                ))}
                <th scope="col" className="px-1 py-1.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {d.linhas.map((l) => (
                <tr key={l.id}>
                  <th scope="row" className="px-1 py-1.5 text-left font-medium whitespace-nowrap toque:sticky toque:left-0 toque:z-10 toque:bg-sf celular:max-w-[130px] celular:min-w-[110px] celular:whitespace-normal">
                    {l.nome}
                  </th>
                  {d.causas.map((c) => {
                    const n = l.causas[c] ?? 0
                    return (
                      <td
                        key={c}
                        title={n ? `${n} erros de ${NOMES_CAUSAS[c].toLowerCase()} em ${l.nome}` : undefined}
                        className={cx('num h-[30px] rounded text-center', n >= 10 ? 'font-bold' : 'font-medium')}
                        style={{ background: n ? `color-mix(in srgb, var(--al) ${Math.round(12 + 50 * (n / max))}%, var(--sf))` : 'var(--neutro-bg)' }}
                      >
                        {toque && n ? (
                          <button type="button" aria-label={errosDe(n, c, l.nome)} onClick={() => setLido(errosDe(n, c, l.nome))} className="h-full w-full cursor-pointer rounded border-0 bg-transparent p-0 [font:inherit] text-tx">
                            {n}
                          </button>
                        ) : (
                          n || '·'
                        )}
                      </td>
                    )
                  })}
                  <td className="num px-1 text-right text-mu">{l.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {toque && (
          <p aria-live="polite" className="m-0 px-5 pb-3.5 text-[13px] text-mu">
            {lido ?? 'Toque num número para ler.'}
          </p>
        )}
      </Cartao>
    </>
  )
}

const errosDe = (n: number, causa: Causa, disciplina: string): string => `${n} ${n === 1 ? 'erro' : 'erros'} de ${NOMES_CAUSAS[causa].toLowerCase()} em ${disciplina}`

// ---------- Jornada ----------

const CALOR = ['var(--neutro-bg)', 'color-mix(in srgb, var(--gold) 25%, var(--neutro-bg))', 'color-mix(in srgb, var(--gold) 50%, var(--neutro-bg))', 'color-mix(in srgb, var(--gold) 75%, var(--neutro-bg))', 'var(--gold)']
const FAIXAS = ['0 min', 'até 29 min', '30–89 min', '90–179 min', '180 min ou mais']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function Jornada() {
  const { dados } = useCarregar(() => pf('painelJornada'))
  const toque = useFormato() !== 'computador'
  const [semana, setSemana] = useState<number | null>(null)
  const mapa = useRef<HTMLDivElement>(null)
  // no toque o mapa abre no fim: o que se quer ver são as semanas de agora
  useEffect(() => {
    if (toque && mapa.current) mapa.current.scrollLeft = mapa.current.scrollWidth
  }, [toque, dados])
  const semanas = useMemo(() => {
    if (!dados) return []
    const s: PainelJornada['dias'][] = []
    for (let i = 0; i < dados.dias.length; i += 7) s.push(dados.dias.slice(i, i + 7))
    return s
  }, [dados])
  if (!dados) return <div aria-busy="true" className="h-64" />
  const numeros = [
    { r: 'Sequência atual', v: `${dados.sequencia} ${dados.sequencia === 1 ? 'dia' : 'dias'}`, t: `hoje: ${dados.minutosHoje} de 30 min`, ouro: true },
    { r: 'Maior sequência', v: `${dados.maiorSequencia.dias} ${dados.maiorSequencia.dias === 1 ? 'dia' : 'dias'}`, t: dados.maiorSequencia.inicio ? `de ${dataBR(dados.maiorSequencia.inicio).slice(0, 5)} a ${dataBR(dados.maiorSequencia.fim!).slice(0, 5)}` : 'ainda sem sequência' },
    { r: 'Dias estudados', v: String(dados.diasEstudados), t: `de ${dados.dias.length} nos últimos 12 meses` },
    { r: 'Horas no ano', v: `${Math.round(dados.horas)} h`, t: dados.diasEstudados ? `média de ${Math.floor(dados.horas / dados.diasEstudados)}h${String(Math.round(((dados.horas / dados.diasEstudados) % 1) * 60)).padStart(2, '0')} por dia estudado` : 'sem dias estudados' }
  ]
  return (
    <>
      <div className="grid grid-cols-4 gap-3.5 toque:max-[999px]:grid-cols-2">
        {numeros.map((n) => (
          <Cartao key={n.r} className="flex flex-col gap-1 px-[18px] py-4">
            <span className="num text-[11px] font-medium text-mu">{n.r}</span>
            <b className={cx('num text-[28px] tracking-[-1px]', n.ouro && 'text-gold-tx')}>{n.v}</b>
            <span className="text-[13px] text-mu">{n.t}</span>
          </Cartao>
        ))}
      </div>
      <Cartao aria-labelledby="h-mapa" className="flex flex-col gap-3 px-6 py-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="h-mapa" className="m-0 font-titulo text-[15px] font-bold">
            Minutos estudados por dia
          </h2>
          <span className="text-[13px] text-mu">sessões, baterias, simulados e Arena</span>
        </div>
        <div ref={mapa} className="overflow-x-auto overflow-y-hidden pb-1">
          <div role={toque ? 'group' : 'img'} aria-label={`Mapa de calor: ${dados.diasEstudados} dias estudados em ${dados.dias.length}`} className="flex w-max flex-col gap-1.5">
            <div className="num flex gap-[3px] pl-[34px] text-[11px] text-mu">
              {semanas.map((s, i) => {
                const m = Number(s[0]!.dia.slice(5, 7)) - 1
                const novo = i === 0 || Number(semanas[i - 1]![0]!.dia.slice(5, 7)) - 1 !== m
                return (
                  <span key={i} className="w-[13px] overflow-visible whitespace-nowrap">
                    {novo ? MESES[m] : ''}
                  </span>
                )
              })}
            </div>
            <div className="flex gap-[3px]">
              <div className="num flex w-[31px] flex-col gap-[3px] text-[10px] text-mu">
                {['dom', '', 'ter', '', 'qui', '', 'sáb'].map((x, i) => (
                  <span key={i} className="h-[13px] leading-[13px]">
                    {x}
                  </span>
                ))}
              </div>
              {semanas.map((s, i) => {
                const quadrados = s.map((d) => (
                  <span
                    key={d.dia}
                    title={`${dataBR(d.dia)} · ${d.minutos} min`}
                    className="box-border h-[13px] w-[13px] rounded"
                    style={{ background: CALOR[d.calor], outline: d.dia === dados.hoje ? '2px solid var(--tx)' : undefined, outlineOffset: -1 }}
                  />
                ))
                const atraso = { ['--atraso' as string]: `${i * 10}ms` }
                return toque ? (
                  <button
                    key={i}
                    type="button"
                    data-alvo-estreito
                    aria-label={`Semana de ${dataBR(s[0]!.dia)}`}
                    aria-pressed={semana === i}
                    onClick={() => setSemana(i)}
                    className={cx('an-ponto flex w-[13px] min-w-0 cursor-pointer flex-col gap-[3px] rounded border-0 bg-transparent p-0', semana === i && 'outline-2 outline-offset-1 outline-tx')}
                    style={atraso}
                  >
                    {quadrados}
                  </button>
                ) : (
                  <div key={i} className="an-ponto flex flex-col gap-[3px]" style={atraso}>
                    {quadrados}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
        {toque && (
          <p aria-live="polite" className="num m-0 text-[13px] text-mu">
            {semana === null || !semanas[semana]
              ? 'Toque numa semana para ler os dias dela.'
              : semanas[semana]!.map((d) => `${dataBR(d.dia).slice(0, 5)}: ${d.minutos} min`).join(' · ')}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-mu">
          <span>Dia estudado = 30 min ou mais. Hoje ainda não quebra a sequência até 23h59.</span>
          <span className="inline-flex items-center gap-1">
            menos
            {CALOR.map((c, i) => (
              <span key={i} title={FAIXAS[i]} className="h-[13px] w-[13px] rounded" style={{ background: c }} />
            ))}
            mais · {FAIXAS.join(', ')}
          </span>
        </div>
      </Cartao>
      <TempoPorTipo />
    </>
  )
}

const PERIODOS: { v: PeriodoTipos; r: string }[] = [
  { v: 'cronograma', r: 'Cronograma' },
  { v: 'mes', r: 'Mês' },
  { v: 'tudo', r: 'Tudo' }
]

/** Desenho 2026-12-19, seção 6: quanto de cada tipo de estudo, no cronograma em curso, no mês ou desde o começo. */
function TempoPorTipo() {
  const { avisar, versaoMotor } = useEstado()
  const [periodo, setPeriodo] = useState<PeriodoTipos>('cronograma')
  const [dados, setDados] = useState<PainelTipos | null>(null)
  useEffect(() => {
    let vivo = true
    pf('painelTipos', periodo)
      .then((d) => vivo && setDados(d))
      .catch((e: Error) => avisar('erro', e.message))
    return () => {
      vivo = false
    }
  }, [periodo, versaoMotor, avisar])
  const maior = dados?.linhas[0]?.minutos ?? 0

  return (
    <Cartao aria-labelledby="h-tipos" className="flex flex-col gap-4 px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="h-tipos" className="m-0 font-titulo text-[15px] font-bold">
          Tempo por tipo de estudo
        </h2>
        <Segmentado rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} />
      </div>
      {!dados ? (
        <div aria-busy="true" className="h-24" />
      ) : dados.linhas.length === 0 ? (
        <p className="m-0 text-[13px] text-mu">Nada registrado neste período.</p>
      ) : (
        <>
          <ul className="m-0 grid list-none grid-cols-[minmax(90px,130px)_1fr_auto_auto] items-center gap-x-3.5 gap-y-2.5 p-0 text-[13px]">
            {dados.linhas.map((l) => (
              <li key={l.linha} className="contents">
                <span>{l.nome}</span>
                <span aria-hidden className="h-2.5 overflow-hidden rounded bg-neutro-bg">
                  <span className={cx('barra-tipo block h-full', `tipo-${l.linha}`)} style={{ width: `${(100 * l.minutos) / maior}%` }} />
                </span>
                <span className="num text-right font-semibold">{horas(l.minutos)}</span>
                <span className="num min-w-9 text-right text-xs text-mu">{l.pct}%</span>
              </li>
            ))}
          </ul>
          <p className="m-0 text-xs text-mu">Total no período: {horas(dados.totalMin)}.</p>
        </>
      )}
    </Cartao>
  )
}

// ---------- Favoritas ----------

function Favoritas() {
  const { avisar } = useEstado()
  const { dados, recarregar } = useCarregar(() => pf('favoritasListar'))
  const [filtro, setFiltro] = useState<string | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  if (!dados) return <div aria-busy="true" className="h-64" />
  const etiquetas = [...new Set(dados.flatMap((f) => f.etiquetas))].sort()
  const visiveis = filtro ? dados.filter((f) => f.etiquetas.includes(filtro)) : dados
  const falhou = (e: Error) => avisar('erro', e.message)
  const salvarEtiquetas = (f: Favorita) => {
    void pf('favoritaEtiquetas', f.id, texto.split(/[,\s]+/).filter(Boolean))
      .then(() => (setEditando(null), recarregar()))
      .catch(falhou)
  }
  if (dados.length === 0)
    return (
      <Cartao className="flex flex-col items-center gap-2 p-10 text-center">
        <Star size={28} className="text-mu" aria-hidden />
        <b>Nenhum bloco favorito ainda</b>
        <span className="max-w-md text-sm text-mu">No Cronograma, abra o menu … de um bloco e escolha "Favoritar". Os favoritos aparecem aqui, com o Bizu, para a revisão de véspera.</span>
      </Cartao>
    )
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] text-mu">Etiquetas</span>
        {[null, ...etiquetas].map((e) => (
          <button
            key={e ?? 'todas'}
            type="button"
            aria-pressed={filtro === e}
            onClick={() => setFiltro(e)}
            className={cx('h-8 cursor-pointer rounded-2xl border px-3 text-[13px] font-semibold', filtro === e ? 'border-gold bg-gold text-sobre-gold' : 'border-bd bg-sf text-tx hover:bg-hv')}
          >
            {e === null ? 'Todas' : `#${e}`}{' '}
            <span className="num font-medium">{e === null ? dados.length : dados.filter((f) => f.etiquetas.includes(e)).length}</span>
          </button>
        ))}
        <span className="flex-1" />
        <span className="text-[13px] text-mu">Marque com a estrela no menu … do bloco, no Cronograma</span>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
        {visiveis.map((f, ix) => (
          <Cartao key={f.id} className="an-lista an-hover flex flex-col gap-2.5 px-[18px] py-4" style={{ ['--i' as string]: ix }}>
            <div className="flex items-center gap-2">
              <span className="rounded bg-neutro-bg px-2 py-[3px] text-xs font-semibold">{rotuloTipo(f.tipo)}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-mu">{f.disciplina}</span>
              <button
                type="button"
                aria-label="Tirar dos favoritos"
                onClick={() => void pf('favoritaMarcar', f.id, false).then(recarregar).catch(falhou)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-gold-tx hover:bg-hv"
              >
                <Star size={18} fill="currentColor" aria-hidden />
              </button>
            </div>
            <h2 className="m-0 font-titulo text-base leading-snug font-bold">{f.topico ?? f.disciplina}</h2>
            {f.bizu ? <p className="m-0 line-clamp-4 rounded-lg bg-sf2 px-3 py-2.5 text-[13px] leading-normal whitespace-pre-line">{f.bizu}</p> : <p className="m-0 text-[13px] text-mu">Sem Bizu neste bloco. Escreva um no menu … do bloco, no Cronograma.</p>}
            <div className="flex flex-wrap items-center gap-1.5">
              {editando === f.id ? (
                <form
                  className="flex flex-1 gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault()
                    salvarEtiquetas(f)
                  }}
                >
                  <input autoFocus aria-label="Etiquetas separadas por vírgula" className={cx(campoBase, 'h-8 min-w-0 flex-1')} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="vespera, pegadinha" />
                  <Botao tamanho="sm" type="submit">
                    Salvar
                  </Botao>
                </form>
              ) : (
                <>
                  {f.etiquetas.map((g) => (
                    <span key={g} className="rounded border border-bd px-2 py-0.5 text-xs text-mu">
                      #{g}
                    </span>
                  ))}
                  <button type="button" onClick={() => (setEditando(f.id), setTexto(f.etiquetas.join(', ')))} className="cursor-pointer border-0 bg-transparent p-0 text-xs font-semibold text-gold-tx hover:underline">
                    {f.etiquetas.length ? 'editar' : '+ etiqueta'}
                  </button>
                  <span className="flex-1" />
                  <span className="num text-xs text-mu">{dataBR(f.data).slice(0, 5)}</span>
                </>
              )}
            </div>
          </Cartao>
        ))}
      </div>
    </>
  )
}

const rotuloTipo = (t: string): string =>
  ({ teoria: 'Teoria', revisao: 'Revisão', mapeamento: 'Mapeamento', lei_seca: 'Lei seca', questoes: 'Questões', teste: 'Teste', sos: 'SOS', reinforcement: 'Reforço', deepening: 'Aprofundamento', activity: 'Bloco' })[t] ?? t
