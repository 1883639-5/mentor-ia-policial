// SPEC 6.17 — a Semana em modo Ciclo: faixa das matérias, sequência da volta, sugestão de hoje e projeção.
import type { CicloVisao, SessaoVisao } from '../../../shared/canais'
import { useState } from 'react'
import { pf } from '../api'
import { useEstado } from '../estado'
import { horas } from '../formato'
import { NOMES_ATIVIDADE } from '@pf/core-engine'
import { Modal } from './modal'
import { Botao, campoBase, cx, lerInteiro } from './ui'

/** Uma sessão do ciclo (sugestão de hoje ou projeção) como card do calendário. */
export function CartaoSessao({ s, hoje, aberto, onAbrir }: { s: SessaoVisao; hoje: boolean; aberto: boolean; onAbrir(id: string): void }) {
  const titulo = `${s.disciplina}${s.topico ? ` · ${s.topico}` : ''}`
  const detalhe = `${s.tipo ? NOMES_ATIVIDADE[s.tipo] : 'Livre'} · ${s.minutos}`
  const corpo = (
    <>
      <b className={cx('text-xs leading-tight font-semibold', !hoje && 'text-mu')}>{titulo}</b>
      <span className="num text-[10.5px] text-mu">
        {detalhe}
        {s.voltaNova ? ' · volta nova' : ''}
      </span>
    </>
  )
  const base = cx('flex min-w-0 flex-col gap-[3px] rounded-[7px] border px-1.5 py-[7px] text-left', hoje ? 'border-gold bg-sf' : 'border-dashed border-bd bg-transparent', aberto && 'ring-1 ring-gold')
  return s.itemId ? (
    <button type="button" aria-label={`${hoje ? 'Sugestão de hoje' : 'Projeção'}: ${titulo}, ${detalhe} min`} aria-pressed={aberto} onClick={() => onAbrir(s.itemId!)} className={cx(base, 'cursor-pointer text-tx')}>
      {corpo}
    </button>
  ) : (
    <div className={base}>{corpo}</div>
  )
}

export function FaixaCiclo({ c, onAjustar }: { c: CicloVisao; onAjustar(): void }) {
  const feitas = c.sequencia.filter((x) => x.status === 'feita').length
  const sigla = (id: string) => {
    const palavras = (c.resumo.find((r) => r.disciplinaId === id)?.disciplina ?? id).split(/[\s.]+/)
    return palavras[0] === 'Direito' && palavras[1] ? `D.${palavras[1].slice(0, 3)}` : palavras[0]!.slice(0, 4)
  }
  return (
    <section aria-label="Volta do ciclo" className="flex flex-col gap-3">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-2.5">
        {c.resumo.map((r) => {
          const pct = r.previstoMin ? Math.min(100, Math.round((r.feitoMin / r.previstoMin) * 100)) : 0
          const prox = r.status === 'proxima'
          return (
            <div key={r.disciplinaId} className={cx('flex flex-col gap-1.5 rounded-[10px] border bg-sf px-3.5 py-2.5', prox ? 'border-gold ring-1 ring-gold' : 'border-bd')}>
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
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mu">
        <strong className="num tracking-[1.5px]">SEQUÊNCIA DA VOLTA {c.volta}</strong>
        <span className="flex flex-wrap items-center gap-1" aria-label="Ordem das sessões">
          {c.sequencia.map((x, k) => (
            <span key={x.itemId} className={cx('num rounded px-1.5 py-px text-[11px]', x.status === 'feita' ? 'bg-ok-bg text-ok-tx' : x.status === 'proxima' ? 'bg-gold-bg font-bold text-gold-tx' : 'bg-neutro-bg text-mu')}>
              {sigla(x.disciplinaId)}
              {x.status === 'feita' ? ' ✓' : x.status === 'proxima' ? ' ▶' : ''}
              <span className="sr-only">{`, sessão ${k + 1}`}</span>
            </span>
          ))}
        </span>
        <span className="num">
          {feitas} de {c.sequencia.length} sessões · {horas(c.sequencia.reduce((a, x) => a + x.minutos, 0))}
        </span>
        <Botao tamanho="sm" onClick={onAjustar} className="ml-auto">
          Ajustar ciclo
        </Botao>
      </div>
    </section>
  )
}

export function AjustarCiclo({ c, onFechar, onSalvo }: { c: CicloVisao; onFechar(): void; onSalvo(): void }) {
  const { avisar, recarregar } = useEstado()
  const [v, setV] = useState<Record<string, number>>(() => Object.fromEntries(c.resumo.map((r) => [r.disciplinaId, r.previstoMin])))
  const [erro, setErro] = useState<string | null>(null)
  const salvar = () =>
    void pf('cicloAjustar', v)
      .then(() => (avisar('ok', 'Ciclo ajustado. As sessões pendentes da volta foram refeitas; o que você já estudou conta.'), recarregar(), onSalvo()))
      .catch((e: Error) => setErro(e.message))
  const total = Object.values(v).reduce((a, b) => a + b, 0)
  return (
    <Modal titulo={`Ajustar a volta ${c.volta}`} onFechar={onFechar} largura={520}>
      <div className="flex flex-col gap-3">
        <p className="m-0 text-[13px] leading-normal text-mu">Minutos de cada matéria nesta volta e nas próximas (30 ou mais). O que você já estudou na volta é descontado; as sessões pendentes são refeitas.</p>
        <div className="rounded-lg border border-bd">
          {c.resumo.map((r) => (
            <label key={r.disciplinaId} className="flex items-center justify-between gap-3 border-t border-bd px-3 py-1.5 text-[13px] first:border-t-0">
              <span>{r.disciplina}</span>
              <span className="flex items-center gap-1.5">
                <input type="number" min={30} step={30} aria-label={`Minutos de ${r.disciplina}`} value={v[r.disciplinaId] || ''} onChange={(e) => setV({ ...v, [r.disciplinaId]: lerInteiro(e.target.value) })} className={cx(campoBase, 'num h-8 w-[88px] font-semibold')} />
                <span className="num w-[52px] text-xs text-mu">{horas(v[r.disciplinaId] ?? 0)}</span>
              </span>
            </label>
          ))}
        </div>
        <span className="num text-xs text-mu">Total da volta: {horas(total)}</span>
        {erro && (
          <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar} disabled={Object.values(v).some((x) => x < 30)}>
            Salvar ajuste
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
