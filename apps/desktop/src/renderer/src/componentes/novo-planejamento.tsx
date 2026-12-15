// SPEC 6.16–6.18 — assistente "Novo planejamento": modo, matérias, conteúdo e resumo. Prévia aprovada em docs/design/previas/planejamento.
import { sugerirDisciplinas, type ConteudoPlano, type ModoPlano } from '@pf/core-engine'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import type { PlanejamentoLido, PreviaPlanejamento } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { Modal } from './modal'
import { Botao, campoBase, cx, lerInteiro } from './ui'

const PASSOS = ['Modo', 'Matérias', 'Conteúdo', 'Resumo']

function Opcao({ on, titulo, texto, onClick }: { on: boolean; titulo: string; texto: string; onClick(): void }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className={cx('flex cursor-pointer gap-3 rounded-[10px] border px-4 py-3.5 text-left', on ? 'border-gold bg-gold-bg' : 'border-bd bg-transparent hover:bg-bg')}>
      <span className={cx('mt-0.5 h-[18px] w-[18px] flex-none rounded-full border-2', on ? 'border-[6px] border-gold' : 'border-mu')} aria-hidden />
      <span className="flex flex-col gap-1">
        <strong className="text-[14.5px] text-tx">{titulo}</strong>
        <span className="text-[12.5px] leading-normal text-mu">{texto}</span>
      </span>
    </button>
  )
}

export function NovoPlanejamento({ onFechar, onCriado }: { onFechar(): void; onCriado(): void }) {
  const { avisar, recarregar } = useEstado()
  const [lido, setLido] = useState<PlanejamentoLido | null>(null)
  const [passo, setPasso] = useState(0)
  const [modo, setModo] = useState<ModoPlano>('ciclo')
  const [conteudo, setConteudo] = useState<ConteudoPlano>('mentor')
  const [escolhidas, setEscolhidas] = useState<Set<string>>(new Set())
  const [quantas, setQuantas] = useState(4)
  const [previa, setPrevia] = useState<PreviaPlanejamento | null>(null)
  const [ajuste, setAjuste] = useState<Record<string, number>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)

  useEffect(() => {
    void pf('planejamentoLer')
      .then((l) => {
        setLido(l)
        setModo(l.ativo?.modo ?? 'ciclo')
        setConteudo(l.ativo?.conteudo ?? l.padrao.conteudo)
        const ativas = l.ativo ? l.ativo.disciplinas : sugerirDisciplinas(l.disciplinas.map((d) => ({ id: d.id, w: d.w, nivel: d.nivel })), 4).map((d) => d.id)
        setEscolhidas(new Set(ativas))
        setQuantas(Math.max(1, ativas.length))
      })
      .catch((e: Error) => setErro(e.message))
  }, [])

  const lista = [...escolhidas]
  const entrada = useMemo(() => ({ modo, conteudo, disciplinas: lista, ...(modo === 'ciclo' && Object.keys(ajuste).length ? { voltaMin: ajuste } : {}) }), [modo, conteudo, lista.join('|'), ajuste]) // eslint-disable-line react-hooks/exhaustive-deps

  // Trocar modo ou matérias invalida os ajustes de minutos feitos antes.
  useEffect(() => setAjuste({}), [modo, lista.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps

  // A prévia é calculada no motor sempre que se chega ao resumo ou o ajuste muda.
  useEffect(() => {
    if (passo !== 3 || lista.length === 0) return
    setErro(null)
    let vivo = true
    pf('planejamentoPrevia', entrada)
      .then((p) => vivo && setPrevia(p))
      .catch((e: Error) => vivo && setErro(e.message))
    return () => {
      vivo = false
    }
  }, [passo, entrada]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!lido) return null
  const total = lido.disciplinas.length
  const maxS = Math.max(...lido.disciplinas.map((d) => d.s), 0.0001)
  const alternar = (id: string) =>
    setEscolhidas((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })
  const sugerir = () => {
    const top = sugerirDisciplinas(lido.disciplinas.map((d) => ({ id: d.id, w: d.w, nivel: d.nivel })), quantas)
    setEscolhidas(new Set(top.map((d) => d.id)))
  }

  const podeAvancar = passo !== 1 || escolhidas.size > 0
  const criar = () => {
    if (criando) return
    setCriando(true)
    pf('planejamentoCriar', entrada)
      .then(() => (avisar('ok', modo === 'ciclo' ? 'Ciclo criado. A primeira volta já está na Semana.' : 'Planejamento criado. A semana foi refeita com as matérias escolhidas.'), recarregar(), onCriado()))
      .catch((e: Error) => (setErro(e.message), setCriando(false)))
  }
  const avancar = () => (passo < 3 ? setPasso(passo + 1) : criar())

  return (
    <Modal titulo="Novo planejamento" onFechar={onFechar} largura={780}>
      <div onKeyDown={(e) => e.key === 'Enter' && (e.ctrlKey || e.metaKey) && podeAvancar && (e.preventDefault(), passo === 3 && criar())} className="flex flex-col gap-4">
        <ol className="m-0 flex list-none gap-1.5 p-0" aria-label="Passos">
          {PASSOS.map((p, k) => (
            <li key={p} aria-current={k === passo ? 'step' : undefined} className={cx('flex-1 border-t-[3px] pt-1.5 text-xs font-semibold', k < passo ? 'border-ok text-ok-tx' : k === passo ? 'border-gold text-gold-tx' : 'border-bd text-mu')}>
              {k + 1} · {p}
              {k < passo && <Check size={11} className="ml-1 inline" aria-label="feito" />}
            </li>
          ))}
        </ol>

        {passo === 0 && (
          <div role="radiogroup" aria-label="Modo" className="flex flex-col gap-2.5">
            <Opcao
              on={modo === 'ciclo'}
              titulo="Ciclo"
              texto="As matérias giram em sequência: você estuda uma sessão, a próxima matéria entra. Cada volta equilibra o tempo pelo peso e pelo seu nível. Não há datas fixas; o app sugere o que fazer hoje e projeta os próximos dias."
              onClick={() => setModo('ciclo')}
            />
            <Opcao
              on={modo === 'cronograma'}
              titulo="Cronograma"
              texto="O sistema distribui blocos de 60 min em dias e horários da semana, a partir da sua disponibilidade. É o modo que você já usa."
              onClick={() => setModo('cronograma')}
            />
          </div>
        )}

        {passo === 1 && (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 text-[13px]">
              <span className="text-mu">Começar com</span>
              <input type="number" min={1} max={total} aria-label="Quantas matérias" value={quantas || ''} onChange={(e) => setQuantas(Math.min(total, lerInteiro(e.target.value)))} className={cx(campoBase, 'num h-8 w-16')} />
              <span className="text-mu">de {total} matérias</span>
              <Botao tamanho="sm" onClick={sugerir} disabled={quantas < 1}>
                Sugerir
              </Botao>
              <span className="text-xs text-mu">Sugestão: maior peso na prova × o seu nível. Você pode trocar.</span>
            </div>
            <div className="flex max-h-[360px] flex-col overflow-y-auto rounded-lg border border-bd">
              {lido.disciplinas.map((d) => {
                const on = escolhidas.has(d.id)
                return (
                  <label key={d.id} className={cx('flex cursor-pointer items-center gap-3 border-b border-bd px-3 py-2 last:border-b-0', on ? 'bg-gold-bg' : 'hover:bg-bg')}>
                    <input type="checkbox" checked={on} onChange={() => alternar(d.id)} className="h-4 w-4 accent-[var(--gold)]" />
                    <span className="flex-1 text-sm font-medium">{d.nome}</span>
                    <span className="num w-[70px] text-right text-xs text-mu">{d.itens} itens</span>
                    <span className="num w-[60px] text-right text-xs text-mu">nível {d.nivel}</span>
                    <span className="h-1.5 w-[90px] rounded-sm bg-bd" aria-hidden>
                      <span className="block h-1.5 rounded-sm bg-gold" style={{ width: `${(d.s / maxS) * 100}%` }} />
                    </span>
                  </label>
                )
              })}
            </div>
            <span className="text-xs text-mu">
              {escolhidas.size} {escolhidas.size === 1 ? 'matéria escolhida' : 'matérias escolhidas'}. As outras ficam em espera e voltam quando você refizer o planejamento.
            </span>
          </div>
        )}

        {passo === 2 && (
          <div role="radiogroup" aria-label="Conteúdo" className="flex flex-col gap-2.5">
            <Opcao
              on={conteudo === 'mentor'}
              titulo="O Mentor escolhe"
              texto="Cada matéria avança pelos tópicos nesta prioridade: 1) mais cobrados nos dossiês, 2) necessários (ainda não vistos), 3) introdutórios (pré-requisitos de outros tópicos), 4) reforço dos já vistos, com os prazos de sempre. Cada tópico tem Teoria e depois Questões."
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

        {passo === 3 && (
          <div className="flex flex-col gap-3">
            {!previa && !erro && <span className="text-sm text-mu">Calculando…</span>}
            {previa && modo === 'ciclo' && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-mu">
                  <span>
                    Uma volta ≈ uma semana da sua disponibilidade ({horas(previa.totalSemanalMin)} sem a Arena; arredondado em meias horas).
                  </span>
                  {Object.keys(ajuste).length > 0 && (
                    <Botao tamanho="sm" onClick={() => setAjuste({})}>
                      Recalcular
                    </Botao>
                  )}
                </div>
                <div role="table" aria-label="Minutos por matéria" className="rounded-lg border border-bd">
                  <div role="row" className="grid grid-cols-[1fr_130px_170px] gap-2.5 bg-bg px-3 py-2 text-[11px] font-semibold text-mu">
                    <span role="columnheader">MATÉRIA</span>
                    <span role="columnheader">POR VOLTA (MIN)</span>
                    <span role="columnheader">SESSÕES DE ATÉ 60 MIN</span>
                  </div>
                  {previa.volta.map((v) => (
                    <div role="row" key={v.id} className="grid grid-cols-[1fr_130px_170px] items-center gap-2.5 border-t border-bd px-3 py-1.5 text-[13px]">
                      <span role="cell">{v.nome}</span>
                      <span role="cell" className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={30}
                          step={30}
                          aria-label={`Minutos por volta de ${v.nome}`}
                          value={v.minutos}
                          onChange={(e) => setAjuste({ ...Object.fromEntries(previa.volta.map((x) => [x.id, x.minutos])), ...ajuste, [v.id]: Math.max(30, lerInteiro(e.target.value)) })}
                          className={cx(campoBase, 'num h-8 w-[84px] font-semibold')}
                        />
                        <span className="num text-xs text-mu">{horas(v.minutos)}</span>
                      </span>
                      <span role="cell" className="text-mu">
                        {v.sessoes} {v.sessoes === 1 ? 'sessão' : 'sessões'}
                      </span>
                    </div>
                  ))}
                  <div role="row" className="grid grid-cols-[1fr_130px_170px] gap-2.5 border-t border-bd bg-bg px-3 py-2 text-[13px] font-bold">
                    <span role="cell">Total</span>
                    <span role="cell" className="num">
                      {horas(previa.volta.reduce((a, v) => a + v.minutos, 0))}
                    </span>
                    <span role="cell" className="text-mu">
                      {previa.volta.reduce((a, v) => a + v.sessoes, 0)} sessões, intercaladas
                    </span>
                  </div>
                </div>
                {previa.primeirasSessoes.length > 0 && (
                  <p className="m-0 text-[13px] leading-normal text-mu">
                    <strong className="text-tx">Começa por:</strong> {previa.primeirasSessoes.slice(0, 4).map((s) => `${s.disciplina}${s.topico ? ` · ${s.topico}` : ''}`).join(' → ')}…
                  </p>
                )}
              </>
            )}
            {previa && modo === 'cronograma' && (
              <>
                <p className="m-0 text-[13px] text-mu">Blocos de 60 min desta semana, por matéria (dentro da sua disponibilidade, sem a Arena):</p>
                <div className="rounded-lg border border-bd">
                  {previa.blocosPorDisciplina.map((b) => (
                    <div key={b.id} className="flex items-center justify-between border-t border-bd px-3 py-1.5 text-[13px] first:border-t-0">
                      <span>{b.nome}</span>
                      <span className="num font-semibold">{b.blocos} {b.blocos === 1 ? 'bloco' : 'blocos'}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
            {previa && (
              <p className="m-0 text-[13px] leading-normal text-mu">
                <strong className="text-tx">Ao criar:</strong> os {previa.cardsQueSaem} {previa.cardsQueSaem === 1 ? 'bloco pendente' : 'blocos pendentes'} da semana atual {previa.cardsQueSaem === 1 ? 'sai' : 'saem'}; {previa.reforcosQueFicam} {previa.reforcosQueFicam === 1 ? 'reforço com prazo' : 'reforços com prazo'} e tudo que você já registrou ficam.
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
          <span className="num text-xs text-mu">{passo === 3 ? 'Ctrl Enter cria · Esc fecha' : 'Esc fecha'}</span>
          <div className="flex gap-2">
            {passo > 0 && <Botao onClick={() => setPasso(passo - 1)}>Voltar</Botao>}
            <Botao variante="primario" onClick={avancar} disabled={!podeAvancar || criando || (passo === 3 && !previa)}>
              {passo < 3 ? 'Continuar' : criando ? 'Criando…' : 'Criar planejamento'}
            </Botao>
          </div>
        </div>
      </div>
    </Modal>
  )
}
