// SPEC 4.15, 6.24 e 6.25 — Conquistas: Insígnias e Desafios (prévias em docs/design/previas/mentoria e /medalhas).
import { DIVISAS_NO_TOTAL, PATENTES, type TrilhaVisao } from '@pf/core-engine'
import { X } from 'lucide-react'
import { useState } from 'react'
import type { ConquistasVisao } from '../../../shared/canais'
import { CartaDesafio, CartaLendario, useDesafios } from '../componentes/desafio'
import { Breve, Graduacao, Insignia } from '../componentes/mentor'
import { useConquistas } from '../componentes/premio'
import { Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { dataBR, hojeISO, formatarNumero } from '../formato'

function Barra({ fracao }: { fracao: number }) {
  return (
    <span aria-hidden className="block h-1.5 w-full rounded-sm bg-neutro-bg">
      <span className="an-barra block h-1.5 rounded-sm bg-gold" style={{ width: `${Math.min(100, fracao * 100)}%` }} />
    </span>
  )
}

export function FaixaPatente({ c }: { c: ConquistasVisao }) {
  const { indice, nome, proxima, faltam } = c.patente
  const de = PATENTES[indice]!.divisas
  const ate = PATENTES[indice + 1]?.divisas ?? DIVISAS_NO_TOTAL
  return (
    <Cartao aria-label="Graduação" className="grid grid-cols-[104px_minmax(0,1fr)] items-center gap-x-8 gap-y-3 p-5 celular:grid-cols-[64px_minmax(0,1fr)] celular:gap-x-4 celular:p-4">
      <Graduacao indice={indice} />
      <div className="min-w-0">
        <span className="block text-xs text-mu">Graduação</span>
        <strong className="block text-3xl leading-tight font-semibold">{nome}</strong>
        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
          <span className="num">
            <strong>{c.divisas}</strong> de {DIVISAS_NO_TOTAL} divisas
          </span>
          {proxima && (
            <span className="text-sm text-mu">
              {faltam === 1 ? 'Falta 1' : `Faltam ${faltam}`} para {proxima}
            </span>
          )}
        </div>
      </div>
      <ol aria-label="Escada de graduações" className="escada col-span-2">
          {PATENTES.map((p, i) => (
            <li key={p.nome} aria-current={i === indice ? 'step' : undefined} className={cx(i === indice ? 'font-semibold text-tx' : i < indice ? 'text-tx' : 'text-mu')}>
              <Graduacao indice={i} apagada={i > indice} className="mx-auto w-[38px]" />
              <i style={{ '--p': i < indice ? 1 : i === indice ? Math.max(0.12, (c.divisas - de) / Math.max(1, ate - de)) : 0 } as React.CSSProperties} />
              <span>{p.nome}</span>
            </li>
          ))}
        </ol>
    </Cartao>
  )
}

const faltaTexto = (t: TrilhaVisao): string => `${t.falta === 1 ? 'Falta 1' : `Faltam ${formatarNumero(t.falta)}`} para ${formatarNumero(t.proximo!)} ${t.unidade}.`

function Insignias({ c }: { c: ConquistasVisao }) {
  const [filtro, setFiltro] = useState<'todas' | 'ganhas' | 'faltam'>('todas')
  const [aberta, setAberta] = useState<string | null>(null)
  const lista = c.trilhas.filter((t) => filtro === 'todas' || (filtro === 'ganhas') === t.nivel > 0)
  const sel = c.trilhas.find((t) => t.id === aberta)
  const mp = c.maisPerto
  return (
    <>
      <FaixaPatente c={c} />
      {mp && (
        <section className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-6 border border-gold bg-sf2 px-6 py-4">
          <Insignia trilha={mp.id} nivel={mp.nivel} rotulo={mp.nome} />
          <div className="flex flex-col gap-1.5">
            <h2 className="m-0 font-titulo text-base">
              Mais perto: {mp.nome}, nível {mp.nivel + 1}
            </h2>
            <p className="m-0 text-sm">{faltaTexto(mp)}</p>
            <Barra fracao={mp.fracao} />
          </div>
        </section>
      )}
      <Cartao className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 font-titulo text-lg">Insígnias</h2>
          <div role="group" aria-label="Filtrar insígnias" className="flex gap-1">
            {(
              [
                ['todas', 'Todas'],
                ['ganhas', 'Conquistadas'],
                ['faltam', 'Bloqueadas']
              ] as const
            ).map(([k, r]) => (
              <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k)} className={cx('cursor-pointer rounded border-0 px-3 py-2 text-sm font-medium', filtro === k ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:bg-hv hover:text-tx')}>
                {r}
              </button>
            ))}
          </div>
        </div>
        {sel && (
          <div className="an-lista mt-4 bg-sf2 p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="m-0 font-titulo text-base">{sel.nome}: os cinco níveis</h3>
              <button type="button" aria-label="Fechar" onClick={() => setAberta(null)} className="flex size-8 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-hv hover:text-tx">
                <X size={16} aria-hidden />
              </button>
            </div>
            <ol className="m-0 mt-2 grid list-none grid-cols-5 gap-4 p-0">
              {sel.marcas.map((m, i) => (
                <li key={m} className="flex flex-col items-center text-center">
                  <Insignia trilha={sel.id} nivel={i + 1} rotulo={sel.nome} className={cx('mb-2 w-[72px]', i >= sel.nivel && 'opacity-35')} />
                  <strong className={cx('num', i >= sel.nivel && 'text-mu')}>{formatarNumero(m)}</strong>
                  <span className="text-xs text-mu">{sel.unidade}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
        {lista.length === 0 ? (
          <p className="m-0 pt-4 text-sm text-mu">{filtro === 'ganhas' ? 'Nenhuma insígnia ainda. A primeira está perto: registre um estudo.' : 'Você já abriu todas as trilhas.'}</p>
        ) : (
          <ul className="grade">
            {lista.map((t) => (
              <li key={t.id}>
                <button type="button" aria-expanded={aberta === t.id} onClick={() => setAberta(aberta === t.id ? null : t.id)} className={cx(aberta === t.id && 'bg-hv')}>
                  <Insignia trilha={t.id} nivel={t.nivel} rotulo={t.nome} className="mb-2 w-[92px]" />
                  <strong className="text-[17px] font-semibold">{t.nome}</strong>
                  <span className="text-xs text-mu">{t.nivel ? `Nível ${t.nivel} de 5` : 'Ainda bloqueada'}</span>
                  <span className="mt-2 flex w-full flex-col gap-1.5">
                    <Barra fracao={t.fracao} />
                    <span className="num text-xs text-mu">
                      {formatarNumero(t.valor)} de {formatarNumero(t.proximo ?? t.marcas[4]!)} {t.unidade}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  )
}

const ESTADOS = { aberto: 'em andamento', encerrado: 'encerrado', por_abrir: 'ainda não abriu' }

function Desafios() {
  const { dados, agir } = useDesafios()
  if (!dados) return null
  const abertos = dados.lendarios.filter((l) => l.estado === 'aberto')
  return (
    <>
      {abertos.map((l) => (
        <CartaLendario key={l.id} l={l} />
      ))}
      {dados.atual && <CartaDesafio d={dados.atual} agir={agir} />}
      {dados.queda && <CartaDesafio d={dados.queda} agir={agir} sozinho={!dados.atual} />}
      {!dados.atual && !dados.queda && abertos.length === 0 && <Cartao className="p-5 text-sm text-mu">Nenhum desafio agora. Ele sai no domingo, ou quando o Coruja vê uma queda.</Cartao>}
      <Cartao className="p-5">
        <h2 className="m-0 font-titulo text-lg">Lendários de 2027</h2>
        <ul aria-label="Lendários de 2027" className="m-0 mt-4 grid list-none grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-4 p-0">
          {dados.lendarios.map((l) => (
            <li key={l.id} className="flex flex-col items-center gap-1 text-center">
              <Breve desafio={{ tipo: 'lendario', lendario: l.id, nome: l.nome, alvo: 0, unidade: '', dificuldade: 3 }} ganho={l.estado === 'ganho' || l.estado === 'aberto'} className="w-full max-w-[190px]" />
              <strong className="text-sm font-semibold">{l.nome}</strong>
              <span className="num text-xs text-mu">{l.estado === 'ganho' ? `ganho em ${dataBR(hojeISO(new Date(l.ganhoEm!)))}` : ESTADOS[l.estado]}</span>
            </li>
          ))}
        </ul>
      </Cartao>
      <Cartao className="p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="m-0 font-titulo text-lg">Desafios cumpridos</h2>
          <span className="num text-sm text-mu">
            {dados.cumpridos.length} {dados.cumpridos.length === 1 ? 'brevê' : 'brevês'}
          </span>
        </div>
        {dados.cumpridos.length === 0 ? (
          <p className="m-0 pt-3 text-sm text-mu">O primeiro brevê aparece aqui quando você cumprir um desafio.</p>
        ) : (
          <ul className="m-0 mt-5 grid list-none grid-cols-3 gap-7 p-0 max-[1180px]:grid-cols-1">
            {dados.cumpridos.map((d) => (
              <li key={d.id} className="grid grid-cols-[132px_minmax(0,1fr)] items-start gap-4">
                <Breve desafio={d.desafio} />
                <div className="flex flex-col gap-0.5">
                  <strong className="text-base font-semibold">{d.desafio.nome}</strong>
                  <span className="num text-xs text-mu">{dataBR(d.encerradoEm!.slice(0, 10))}</span>
                  <p className="m-0 mt-1.5 text-sm">{d.desafio.texto}.</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Cartao>
    </>
  )
}

export function Conquistas() {
  const { abaConquistas, setAbaConquistas } = useEstado()
  const c = useConquistas()
  return (
    <>
      <Titulo sub={abaConquistas === 'insignias' ? 'Somam o estudo de todos os seus concursos' : 'Até dois por semana, e os lendários de data marcada'}>Conquistas</Titulo>
      <div role="tablist" aria-label="Conquistas" className="flex gap-1 border-b border-bd">
        {(
          [
            ['insignias', 'Insígnias'],
            ['desafios', 'Desafios']
          ] as const
        ).map(([k, r]) => (
          <button key={k} type="button" role="tab" aria-selected={abaConquistas === k} onClick={() => setAbaConquistas(k)} className={cx('cursor-pointer border-0 border-b-2 bg-transparent px-4 py-2.5 text-sm font-semibold uppercase', abaConquistas === k ? 'border-gold text-tx' : 'border-transparent text-mu hover:text-tx')}>
            {r}
          </button>
        ))}
      </div>
      {abaConquistas === 'insignias' ? c && <Insignias c={c} /> : <Desafios />}
    </>
  )
}
