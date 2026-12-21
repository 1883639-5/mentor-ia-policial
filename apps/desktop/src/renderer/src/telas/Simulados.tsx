// SPEC 4.7 / 6.8 — lançamento do placar do simulado por disciplina (sem gabarito); 6.21 — formato do simulado.
import { calcularSimulado, pontos, type Formato } from '@pf/core-engine'
import { FolderOpen, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { Bloco, ReforcoCriado, SimuladoListado } from '../../../shared/canais'
import { pf } from '../api'
import { recursos } from '../recursos'
import { AvisoReforcosSimulado } from '../componentes/reforco'
import { Botao, Cartao, Kbd, Segmentado, Titulo, cx, lerInteiro } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, formatarPct, hojeISO } from '../formato'
import { nomeDoFormato, usePerfis } from '../perfil'
import { exemploDeSimulado } from '../textos'

type Placar = { C: number; E: number; B: number }

const campo = 'h-9 rounded-md border border-bd bg-sf px-2.5 text-sm text-tx'

export function Simulados() {
  const { disciplinas, config, avisar, recarregar } = useEstado()
  const { atual } = usePerfis()
  const [blocos, setBlocos] = useState<Bloco[]>([])
  const [lista, setLista] = useState<SimuladoListado[]>([])
  const [titulo, setTitulo] = useState('')
  const [data, setData] = useState(hojeISO())
  const [duracao, setDuracao] = useState('')
  const [arquivo, setArquivo] = useState<string | null>(null)
  const [placar, setPlacar] = useState<Record<string, Placar>>({})
  const [salvando, setSalvando] = useState(false)
  const [reforcos, setReforcos] = useState<ReforcoCriado[] | null>(null)
  const [formato, setFormato] = useState<Formato>(atual.formato)
  const me = formato === 'me'

  const carregar = async () => {
    const [e, l] = await Promise.all([pf('editalLer'), pf('simuladoListar')])
    setBlocos(e.blocos)
    setLista(l)
  }
  useEffect(() => {
    void carregar().catch((e) => avisar('erro', (e as Error).message))
  }, [avisar])

  const linhas = disciplinas.map((d) => ({ d, p: placar[d.id] ?? { C: 0, E: 0, B: 0 } }))
  const resultado = useMemo(
    () =>
      calcularSimulado(
        linhas.map(({ d, p }) => ({ disciplinaId: d.id, bloco: d.bloco, certas: p.C, erradas: p.E, brancos: p.B })),
        blocos,
        config?.itensProva ?? 120,
        formato
      ),
    [linhas, blocos, config?.itensProva, formato]
  )
  // 6.21: cada formato com a sua régua
  const regua = me ? (config?.reguaMe ?? 0.7) : (config?.regua ?? 0.6)

  const set = (id: string, k: keyof Placar, v: number) => setPlacar((x) => ({ ...x, [id]: { ...(x[id] ?? { C: 0, E: 0, B: 0 }), [k]: v } }))

  const salvar = async () => {
    if (salvando) return
    if (!titulo.trim()) return avisar('erro', 'Dê um título ao simulado.')
    if (resultado.erros.length) return avisar('erro', resultado.erros.join(' '))
    setSalvando(true)
    try {
      const r = await pf('simuladoLancar', {
        titulo,
        data,
        duracaoMin: duracao ? lerInteiro(duracao) : null,
        arquivo,
        formato,
        linhas: linhas.map(({ d, p }) => ({ disciplinaId: d.id, certas: p.C, erradas: p.E, brancos: p.B }))
      })
      avisar('ok', me ? `${titulo.trim()} salvo: ${r.resultado.total.L} acertos de ${r.resultado.total.N} (${formatarPct(r.resultado.total.AL)}).` : `${titulo.trim()} salvo: nota líquida ${r.resultado.total.L} de ${r.resultado.total.itens}.`)
      setReforcos(r.reforcos)
      setTitulo('')
      setDuracao('')
      setArquivo(null)
      setPlacar({})
      await Promise.all([carregar(), recarregar()])
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      setSalvando(false)
    }
  }

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault()
        void salvar()
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  })

  const tiles = [
    ...resultado.porBloco.map((b) => ({ nome: `Bloco ${b.id}`, L: b.L, max: b.itens, AL: b.AL, N: b.N, excedeu: b.excedeu })),
    { nome: 'Total', L: resultado.total.L, max: resultado.total.itens, AL: resultado.total.AL, N: resultado.total.N, excedeu: resultado.total.N > resultado.total.itens }
  ]

  return (
    <>
      <Titulo
        acao={
          <Botao variante="primario" tamanho="lg" disabled={salvando} onClick={() => void salvar()}>
            Salvar simulado <Kbd className="border-0 text-sobre-gold opacity-75">Ctrl Enter</Kbd>
          </Botao>
        }
      >
        Lançar placar do simulado
      </Titulo>

      {reforcos && <AvisoReforcosSimulado lista={reforcos} onFechar={() => setReforcos(null)} />}

      <div className="grid grid-cols-4 gap-3">
        <label className="col-span-2 flex flex-col gap-1.5 text-xs text-mu">
          Título
          <input type="text" value={titulo} maxLength={200} placeholder={exemploDeSimulado(atual)} onChange={(e) => setTitulo(e.target.value)} className={cx(campo, 'font-medium placeholder:text-mu')} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-mu">
          Data
          <input type="date" value={data} max={hojeISO()} onChange={(e) => setData(e.target.value)} className={cx(campo, 'num')} />
        </label>
        <label className="flex flex-col gap-1.5 text-xs text-mu">
          Duração (min, opcional)
          <input type="number" min={0} value={duracao} onChange={(e) => setDuracao(e.target.value)} className={cx(campo, 'num')} />
        </label>
      </div>

      <Segmentado
        rotulo="Formato das questões"
        valor={formato}
        onChange={setFormato}
        opcoes={[
          { v: 'ce', r: 'Certo ou Errado' },
          { v: 'me', r: 'Múltipla escolha' }
        ]}
      />

      {recursos().abrirArquivo && (
      <div className="flex items-center gap-3 text-[13px] text-mu">
        <Botao
          tamanho="sm"
          onClick={async () => {
            try {
              const a = await pf('escolherArquivo', 'Arquivo do simulado (opcional)')
              if (a) setArquivo(a)
            } catch (e) {
              avisar('erro', (e as Error).message)
            }
          }}
        >
          <FolderOpen size={14} aria-hidden /> {arquivo ? 'Trocar arquivo' : 'Anexar o PDF do simulado'}
        </Botao>
        <span className="min-w-0 truncate">{arquivo ?? 'Opcional: guarda o caminho para abrir o PDF depois.'}</span>
      </div>
      )}

      <div className="grid grid-cols-4 gap-3">
        {tiles.map((b) => {
          const abaixo = b.AL !== null && b.AL < regua
          return (
            <div key={b.nome} className={cx('flex flex-col gap-1 rounded border bg-sf px-4 py-3.5', b.excedeu ? 'border-al' : 'border-bd')}>
              <span className="text-xs text-mu">{b.nome}</span>
              <div className="flex items-baseline gap-1.5">
                <span className={cx('num text-[28px] font-bold tracking-[-1px]', b.nome === 'Total' ? 'text-gold-tx' : 'text-tx')}>{b.L}</span>
                <span className="num text-[13px] font-medium text-mu">/ {b.max}</span>
              </div>
              <span className={cx('text-xs', b.excedeu ? 'text-al-tx' : abaixo ? 'text-al-tx' : 'text-mu')}>
                {b.excedeu ? `${b.N} itens: acima do limite` : b.N === 0 ? 'sem itens lançados' : `${formatarPct(b.AL)} ${me ? 'de acerto' : 'líquido'} · ${b.N} itens${abaixo ? ' · abaixo da régua' : ''}`}
              </span>
            </div>
          )
        })}
      </div>

      <div className="overflow-x-auto rounded border border-bd bg-sf">
        <table className="placar w-full min-w-[720px] text-[13px]">
          <thead>
            <tr className="text-mu">
              <th scope="col" className="w-[30%] border-b border-bd px-3.5 py-2.5 text-left font-semibold">Disciplina</th>
              <th scope="col" className="w-[8%] border-b border-bd px-1.5 py-2.5 text-center font-semibold">Bloco</th>
              <th scope="col" className="w-[11%] border-b border-bd px-1.5 py-2.5 text-center font-semibold text-ok-tx">Certas</th>
              <th scope="col" className="w-[11%] border-b border-bd px-1.5 py-2.5 text-center font-semibold text-al-tx">Erradas</th>
              <th scope="col" className="w-[11%] border-b border-bd px-1.5 py-2.5 text-center font-semibold">Em branco</th>
              <th scope="col" className="w-[8%] border-b border-bd px-1.5 py-2.5 text-right font-semibold">Itens</th>
              <th scope="col" className="w-[9%] border-b border-bd px-1.5 py-2.5 text-right font-semibold">{me ? 'Acertos' : 'Líquida'}</th>
              <th scope="col" className="w-[12%] border-b border-bd px-3.5 py-2.5 text-right font-semibold">{me ? 'Acerto' : 'Aprov. líq.'}</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ d, p }) => {
              const n = p.C + p.E + p.B
              const al = n ? pontos({ certas: p.C, erradas: p.E }, formato) / n : null
              return (
                <tr key={d.id}>
                  <th scope="row" className="border-b border-bd px-3.5 py-1.5 text-left font-medium">
                    {d.nome}
                  </th>
                  <td className="num border-b border-bd px-1.5 py-1.5 text-center text-xs text-mu">{d.bloco}</td>
                  {(['C', 'E', 'B'] as const).map((k) => (
                    <td key={k} className="border-b border-bd px-1.5 py-1.5 text-center">
                      <input
                        type="number"
                        min={0}
                        aria-label={`${{ C: 'Certas', E: 'Erradas', B: 'Em branco' }[k]} em ${d.nome}`}
                        value={p[k] || ''}
                        placeholder="0"
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => set(d.id, k, lerInteiro(e.target.value))}
                        className="num h-7 w-14 rounded border border-bd bg-sf2 text-center text-[13px] font-bold text-tx placeholder:text-mu"
                      />
                    </td>
                  ))}
                  <td className="num border-b border-bd px-1.5 py-1.5 text-right text-mu">{n || '—'}</td>
                  <td className="num border-b border-bd px-1.5 py-1.5 text-right font-bold">{n ? pontos({ certas: p.C, erradas: p.E }, formato) : '—'}</td>
                  <td className={cx('num border-b border-bd px-3.5 py-1.5 text-right font-bold', al === null ? 'text-mu' : al < regua ? 'text-al-tx' : 'text-ok-tx')}>{formatarPct(al)}</td>
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr className="num font-bold">
              <th scope="row" className="border-t border-bd px-3.5 py-2.5 text-left font-sans">
                Total
              </th>
              <td className="border-t border-bd" />
              <td className="border-t border-bd px-1.5 py-2.5 text-center text-ok-tx">{resultado.total.certas}</td>
              <td className="border-t border-bd px-1.5 py-2.5 text-center text-al-tx">{resultado.total.erradas}</td>
              <td className="border-t border-bd px-1.5 py-2.5 text-center">{resultado.total.brancos}</td>
              <td className="border-t border-bd px-1.5 py-2.5 text-right">{resultado.total.N}</td>
              <td className="border-t border-bd px-1.5 py-2.5 text-right text-gold-tx">{resultado.total.L}</td>
              <td className="border-t border-bd px-3.5 py-2.5 text-right">{formatarPct(resultado.total.AL)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="m-0 text-xs text-mu">
        Itens anulados: não lance. Disciplina em branco é ignorada. Em vermelho, abaixo da régua {me ? 'da múltipla escolha' : 'de Certo ou Errado'} ({formatarPct(regua)}).
        {me && ' Na múltipla escolha o erro não desconta: o acerto é certas ÷ total.'}
      </p>

      <Cartao className="flex flex-col p-5 pb-2">
        <h2 className="m-0 mb-2 font-titulo text-base font-bold">Simulados lançados</h2>
        {lista.length === 0 && <p className="m-0 border-t border-bd py-4 text-sm text-mu">Nenhum simulado lançado ainda.</p>}
        {lista.map((s) => (
          <div key={s.id} className="flex items-center gap-4 border-t border-bd py-2.5 text-sm">
            <span className="num w-24 text-xs text-mu">{dataBR(s.data)}</span>
            <span className="min-w-0 flex-1 truncate font-medium">{s.titulo}</span>
            <span className="text-xs text-mu">{nomeDoFormato(s.formato)}</span>
            <span className="num text-[13px] text-mu">{s.N} itens</span>
            <span className="num w-20 text-right font-bold text-gold-tx">{s.formato === 'me' ? `${s.L} C` : `L ${s.L}`}</span>
            <span className="num w-16 text-right text-[13px]">{formatarPct(s.N ? s.L / s.N : null)}</span>
            <Botao
              variante="fantasma"
              tamanho="sm"
              aria-label={`Excluir ${s.titulo}`}
              onClick={async () => {
                if (!window.confirm(`Excluir "${s.titulo}" e o placar dele? Não dá para desfazer.`)) return
                try {
                  await pf('simuladoExcluir', s.id)
                  await Promise.all([carregar(), recarregar()])
                } catch (e) {
                  avisar('erro', (e as Error).message)
                }
              }}
            >
              <Trash2 size={14} aria-hidden />
            </Botao>
          </div>
        ))}
      </Cartao>
    </>
  )
}
