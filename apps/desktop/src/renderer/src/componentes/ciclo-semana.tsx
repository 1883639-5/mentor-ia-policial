// SPEC 6.17 — a Semana em modo Ciclo: faixa das matérias, sequência da volta, sugestão de hoje e projeção.
import type { Partes } from '@pf/core-engine'
import type { CicloVisao } from '../../../shared/canais'
import { useState } from 'react'
import { pf } from '../api'
import type { Conta } from '../divisao-tempo'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { chaveLocal } from '../recursos'
import { DivisaoTempo } from './divisao-tempo'
import { Modal } from './modal'
import { PizzaDoCiclo } from './pizza-do-ciclo'
import { Botao, Cartao, Segmentado, cx } from './ui'

/** 6.46: como ver a volta, lembrado neste aparelho. */
const chaveDaVista = () => chaveLocal('pf.ciclo-visao')
function lerVista(): 'cartoes' | 'pizza' {
  try {
    return localStorage.getItem(chaveDaVista()) === 'pizza' ? 'pizza' : 'cartoes'
  } catch {
    return 'cartoes'
  }
}

export function FaixaCiclo({ c, onAjustar, onEditar }: { c: CicloVisao; onAjustar(): void; onEditar(): void }) {
  const [vista, setVista] = useState(lerVista)
  const verComo = (v: 'cartoes' | 'pizza') => {
    setVista(v)
    try {
      localStorage.setItem(chaveDaVista(), v)
    } catch {
      // sem armazenamento, vale até fechar
    }
  }
  const feitas = c.sequencia.filter((x) => x.status === 'feita').length
  const sigla = (id: string) => {
    const palavras = (c.resumo.find((r) => r.disciplinaId === id)?.disciplina ?? id).split(/[\s.]+/)
    return palavras[0] === 'Direito' && palavras[1] ? `D.${palavras[1].slice(0, 3)}` : palavras[0]!.slice(0, 4)
  }
  return (
    <Cartao aria-label="Volta do ciclo" className="flex flex-col gap-4 p-5 celular:p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="m-0 font-titulo text-base font-bold">Volta {c.volta} do ciclo</h2>
        <Segmentado rotulo="Como ver a volta" opcoes={[{ v: 'cartoes', r: 'Cartões' }, { v: 'pizza', r: 'Pizza' }]} valor={vista} onChange={verComo} />
      </div>
      {vista === 'pizza' ? (
        <PizzaDoCiclo c={c} sigla={sigla} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
          {c.resumo.map((r) => {
            const pct = r.previstoMin ? Math.min(100, Math.round((r.feitoMin / r.previstoMin) * 100)) : 0
            const prox = r.status === 'proxima'
            return (
              <div key={r.disciplinaId} className={cx('flex flex-col gap-1.5 rounded border bg-sf px-3.5 py-2.5', prox ? 'border-gold ring-1 ring-gold' : 'border-bd')}>
                <strong className="text-[13px]">{r.disciplina}</strong>
                <div className="h-1.5 overflow-hidden rounded-sm bg-neutro-bg" role="progressbar" aria-label={`${r.disciplina}: ${pct}% da volta`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                  <div className={cx('h-1.5', prox ? 'bg-gold' : 'bg-ok')} style={{ width: `${pct}%` }} />
                </div>
                <span className="num text-[11px] text-mu">
                  {horas(r.feitoMin)} de {horas(r.previstoMin)}
                </span>
                <span className={cx('text-[11px]', prox ? 'font-semibold text-gold-tx' : r.status === 'fechada' ? 'text-ok-tx' : 'text-mu')}>
                  {prox ? `Próxima sessão${r.proximoTopico ? ` · ${r.proximoTopico}` : ''}` : r.status === 'fechada' ? 'Fechada nesta volta' : `Saldo ${horas(Math.max(0, r.previstoMin - r.feitoMin))}`}
                </span>
              </div>
            )
          })}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mu">
        <strong className="num">Sequência da volta {c.volta}</strong>
        <span className="flex flex-wrap items-center gap-1" aria-label="Ordem das sessões">
          {c.sequencia.map((x, k) => (
            <span key={x.itemId} className={cx('num rounded px-1.5 py-px text-[11px]', x.status === 'feita' ? 'bg-ok-bg text-ok-tx' : x.status === 'proxima' ? 'bg-gold font-bold text-sobre-gold' : 'bg-neutro-bg text-mu')}>
              {sigla(x.disciplinaId)}
              {x.status === 'feita' ? ' ✓' : x.status === 'proxima' ? ' ▶' : ''}
              <span className="sr-only">{`, sessão ${k + 1}`}</span>
            </span>
          ))}
        </span>
        <span className="num">
          {feitas} de {c.sequencia.length} sessões · {horas(c.sequencia.reduce((a, x) => a + x.minutos, 0))}
        </span>
        <span className="ml-auto flex gap-2 celular:ml-0 celular:w-full celular:[&>button]:flex-1">
          <Botao tamanho="sm" onClick={onEditar}>
            Editar volta
          </Botao>
          <Botao tamanho="sm" onClick={onAjustar}>
            Ajustar ciclo
          </Botao>
        </span>
      </div>
    </Cartao>
  )
}

export function AjustarCiclo({ c, onFechar, onSalvo }: { c: CicloVisao; onFechar(): void; onSalvo(): void }) {
  const { avisar, recarregar } = useEstado()
  // a matéria que saiu do planejamento só mostra o que já foi feito: não dá para ajustar
  const materias = c.resumo.filter((r) => r.noPlano)
  // em meias horas; "Recalcular" volta ao que a volta tinha quando a janela abriu
  const [inicial] = useState<Partes>(() => ({ valores: Object.fromEntries(materias.map((r) => [r.disciplinaId, Math.max(1, Math.round(r.previstoMin / 30))])), ajustadas: [] }))
  const [partes, setPartes] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)
  const conta: Conta = { modo: 'ciclo', blocoMin: c.blocoMin, linhas: materias.map((r) => ({ id: r.disciplinaId, nome: r.disciplina, s: r.s })) }
  const salvar = () =>
    void pf('cicloAjustar', Object.fromEntries(Object.entries(partes.valores).map(([d, n]) => [d, n * 30])))
      .then(() => (avisar('ok', 'Ciclo ajustado. As sessões pendentes da volta foram refeitas; o que você já estudou conta.'), recarregar(), onSalvo()))
      .catch((e: Error) => setErro(e.message))
  return (
    <Modal titulo={`Ajustar a volta ${c.volta}`} onFechar={onFechar} largura={640}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] leading-normal text-mu">Vale para esta volta e para as próximas. O que você já estudou é descontado, e as sessões pendentes são refeitas.</p>
        {c.ordemGuardada === 'ligada' && <p className="m-0 rounded border border-gold bg-gold-bg px-3 py-2 text-[13px] leading-snug">A ordem que você guardou será refeita.</p>}
        <DivisaoTempo conta={conta} partes={partes} onMudar={setPartes} onRecalcular={() => setPartes(inicial)} />
        {erro && (
          <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar}>
            Salvar ajuste
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
