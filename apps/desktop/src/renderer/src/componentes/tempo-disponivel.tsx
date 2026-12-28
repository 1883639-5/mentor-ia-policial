// SPEC 6.31 — a escolha do tempo disponível (quantidade por dia ou horários fixos), no assistente e em Configurações.
// Prévia aprovada em docs/design/previas/horarios.
import { paraOrdemDaTela, somaDasFaixas, FAIXAS_POR_DIA, type Faixa } from '@pf/core-engine'
import { X } from 'lucide-react'
import type { Tempo } from '../../../shared/canais'
import { duracaoCurta } from '../formato'
import { copiarFaixas, erroDoDia, erroDoTempo, horaTexto, lerHora, novaFaixa } from '../horarios'
import { DIAS_SEMANA } from '../textos'
import { Botao, Opcao, campoBase, cx, lerInteiro } from './ui'

/** Os índices dos dias na ordem da tela: domingo primeiro. */
const NA_TELA = paraOrdemDaTela([0, 1, 2, 3, 4, 5, 6])

export function TempoDisponivel({ valor, onChange }: { valor: Tempo; onChange(t: Tempo): void }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div role="radiogroup" aria-label="Tempo disponível" className="grid grid-cols-2 gap-2.5 celular:grid-cols-1">
        <Opcao on={!valor.ativo} titulo="Quantidade por dia" texto="Você diz quanto tempo tem em cada dia e estuda na hora que der." onClick={() => onChange({ ...valor, ativo: false })} />
        <Opcao on={valor.ativo} titulo="Horários fixos" texto="Você diz em que horas estuda, e cada bloco ganha começo e fim." onClick={() => onChange({ ...valor, ativo: true })} />
      </div>
      {valor.ativo ? <Faixas valor={valor} onChange={onChange} /> : <Minutos valor={valor} onChange={onChange} />}
    </div>
  )
}

function Minutos({ valor, onChange }: { valor: Tempo; onChange(t: Tempo): void }) {
  return (
    <>
      <div className="grid grid-cols-7 gap-2 celular:grid-cols-3">
        {NA_TELA.map((d) => (
          <label key={d} className="flex flex-col gap-1.5 text-xs text-mu">
            {DIAS_SEMANA[d]} (min)
            <input
              type="number"
              min={0}
              max={1440}
              step={15}
              value={valor.minutos[d]}
              onChange={(e) => onChange({ ...valor, minutos: valor.minutos.map((m, i) => (i === d ? Math.min(1440, lerInteiro(e.target.value)) : m)) })}
              className={cx(campoBase, 'num w-full min-w-0 font-bold')}
            />
          </label>
        ))}
      </div>
      <span className="num text-sm font-bold text-gold-tx">{duracaoCurta(valor.minutos.reduce((a, b) => a + b, 0))} por semana</span>
    </>
  )
}

function Faixas({ valor, onChange }: { valor: Tempo; onChange(t: Tempo): void }) {
  // os minutos acompanham os dias já certos: voltando a "Quantidade por dia", ficam os que as faixas somavam
  const mudar = (faixas: Faixa[][]) => onChange({ ...valor, faixas, minutos: faixas.map((f, i) => (f === valor.faixas[i] || erroDoDia(f) ? valor.minutos[i]! : somaDasFaixas(f))) })
  const doDia = (d: number, faixas: Faixa[]) => mudar(valor.faixas.map((f, i) => (i === d ? faixas : f)))
  const erro = erroDoTempo(valor)
  const errada = valor.faixas.some(erroDoDia)
  return (
    <div className="flex flex-col">
      {NA_TELA.map((d) => (
        <Dia key={d} dia={d} faixas={valor.faixas[d] ?? []} onMudar={(f) => doDia(d, f)} onCopiar={() => mudar(copiarFaixas(valor.faixas, d, d < 5 ? 'uteis' : 'todos'))} />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-bd pt-3 text-[13px]">
        <span className="text-mu">Cada dia vai até 24:00. Faixas de 30 min ou mais, até {FAIXAS_POR_DIA} por dia.</span>
        {erro ? (
          <strong className="text-al-tx">{errada ? 'Corrija a faixa marcada.' : erro}</strong>
        ) : (
          <strong className="num text-gold-tx">{duracaoCurta(valor.faixas.reduce((a, f) => a + somaDasFaixas(f), 0))} por semana</strong>
        )}
      </div>
    </div>
  )
}

function Dia({ dia, faixas, onMudar, onCopiar }: { dia: number; faixas: Faixa[]; onMudar(f: Faixa[]): void; onCopiar(): void }) {
  const nome = DIAS_SEMANA[dia]!
  const erro = erroDoDia(faixas)
  const trocar = (i: number, k: 0 | 1, texto: string) =>
    onMudar(faixas.map((f, j): Faixa => (j !== i ? f : k === 0 ? [lerHora(texto, false) ?? Number.NaN, f[1]] : [f[0], lerHora(texto, true) ?? Number.NaN])))
  const para = dia < 5 ? 'Copiar seg a sex' : 'Copiar a todos'
  return (
    <div className="grid min-h-[52px] grid-cols-[76px_minmax(0,1fr)_48px_112px] items-center gap-x-2 gap-y-1.5 border-t border-bd py-2 celular:grid-cols-[1fr_auto]">
      <strong className="text-sm font-semibold text-tx">{nome}</strong>
      <div className="flex min-w-0 flex-wrap items-center gap-2 celular:col-span-full celular:row-start-2">
        {faixas.map((f, i) => (
          <span key={i} className={cx('inline-flex items-center gap-1 rounded-sm border bg-sf2 py-0.5 pr-0.5 pl-1.5', erro ? 'border-al' : 'border-bd2')}>
            <Hora rotulo={`${nome}, faixa ${i + 1}, começo`} valor={f[0]} onChange={(t) => trocar(i, 0, t)} />
            <span className="text-xs text-mu">às</span>
            <Hora rotulo={`${nome}, faixa ${i + 1}, fim`} valor={f[1]} onChange={(t) => trocar(i, 1, t)} />
            <button type="button" aria-label={`Tirar a faixa ${i + 1} de ${nome}`} onClick={() => onMudar(faixas.filter((_, j) => j !== i))} className="inline-flex h-[38px] w-8 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent text-mu hover:bg-hv hover:text-tx">
              <X size={15} aria-hidden />
            </button>
          </span>
        ))}
        {faixas.length === 0 && <span className="text-[13px] text-mu">Sem estudo</span>}
        {faixas.length < FAIXAS_POR_DIA && (
          <Botao tamanho="sm" aria-label={`+ Faixa em ${nome}`} onClick={() => onMudar([...faixas, novaFaixa(faixas)])}>
            + Faixa
          </Botao>
        )}
      </div>
      <span className="num text-right text-sm font-bold text-tx">{!erro && faixas.length > 0 ? duracaoCurta(somaDasFaixas(faixas)) : ''}</span>
      {faixas.length > 0 ? (
        <button type="button" aria-label={`${para}: faixas de ${nome}`} onClick={onCopiar} className="cursor-pointer justify-self-end border-0 bg-transparent p-0 text-[12.5px] font-semibold text-gold-tx underline-offset-2 hover:underline celular:col-span-full celular:row-start-3 celular:justify-self-start">
          {para}
        </button>
      ) : (
        <span className="celular:hidden" />
      )}
      {erro && (
        <span role="alert" className="col-start-2 -col-end-1 text-[12.5px] font-semibold text-al-tx celular:col-span-full">
          {erro}
        </span>
      )}
    </div>
  )
}

/** Campo apagado vale NaN: a linha fica e pede a hora. */
function Hora({ rotulo, valor, onChange }: { rotulo: string; valor: number; onChange(texto: string): void }) {
  return (
    <input
      type="time"
      step={300}
      aria-label={rotulo}
      value={Number.isNaN(valor) ? '' : horaTexto(valor % 1440)}
      onChange={(e) => onChange(e.target.value)}
      className="num h-8 border-0 bg-transparent p-0 text-sm font-semibold text-tx [&::-webkit-calendar-picker-indicator]:hidden"
    />
  )
}
