// Etapa B, tarefa 10: a semana de domingo a sábado, com as cores por tipo e o histórico.
import { DIAS_DA_SEMANA, diaDoCalendario, diaMes } from '../../calendario'
import { duracaoCurta, horas } from '../../formato'
import { faixaTexto, linhaDoTempo } from '../../horarios'
import { useMinuto } from '../../minuto'
import { TIPOS_UI } from '../../tipos-estudo'
import { cx } from '../ui'
import { alvoDoDia, arrastandoMarcada, diaSoltavel, diaVazio, Entrada, maisRevisoes, totalDoDia, type PropsGrade } from './entrada'

export function GradeSemana({ ...p }: PropsGrade) {
  const minuto = useMinuto()
  return (
    <div className="cal-sem">
      {p.cal.dias.map((d) => {
        const k = diaDoCalendario(d.data)
        const total = totalDoDia(d)
        const ativo = p.alvo === d.data && p.arrastando !== null && diaSoltavel(d, arrastandoMarcada(p.cal, p.arrastando))
        const cheio = d.estado !== 'passado' && d.noCronograma && d.previstoMin > d.disponivelMin
        return (
          <section
            key={d.data}
            aria-label={`${DIAS_DA_SEMANA[k]}, ${diaMes(d.data)}`}
            aria-current={d.estado === 'hoje' ? 'date' : undefined}
            {...alvoDoDia(d, p)}
            className={cx('cal-cel', d.estado === 'passado' && 'cal-passado', d.estado === 'hoje' && 'hoje', d.noCronograma && 'dentro', diaVazio(d, p.cal) && 'vazio', ativo && 'alvo')}
          >
            <header>
              <button type="button" aria-label={`Abrir o dia ${DIAS_DA_SEMANA[k]}, ${diaMes(d.data)}`} onClick={() => p.onAbrirDia(d.data)}>
                {Number(d.data.slice(8))} <span className="text-mu" style={{ fontSize: 12, textTransform: 'uppercase', fontWeight: 600 }}>{DIAS_DA_SEMANA[k]!.slice(0, 3)}</span>
              </button>
              <small className="num">{total > 0 ? horas(total) : ''}</small>
            </header>
            {maisRevisoes(d) > 0 && <small className="num font-semibold text-revisao">+ {horas(maisRevisoes(d))} de revisões</small>}
            {d.estado !== 'passado' && d.noCronograma && (
              <>
                <small className="num text-mu">de {horas(d.disponivelMin)} disponíveis</small>
                <div className="h-[3px] rounded-sm bg-bd" aria-hidden>
                  <div className={cx('h-[3px] rounded-sm', cheio ? 'bg-gold' : 'bg-mu')} style={{ width: `${d.disponivelMin ? Math.min(100, (d.previstoMin / d.disponivelMin) * 100) : 0}%` }} />
                </div>
              </>
            )}
            {/* 6.31: com horários fixos, os intervalos livres entre os blocos e a Arena no fim; sem eles, só os blocos */}
            {linhaDoTempo(d, null).map((l, i) => {
              if (l.tipo === 'livre')
                return (
                  <div key={i} className="cal-vao num">
                    {duracaoCurta(l.min)} livres
                  </div>
                )
              if (l.tipo === 'arena')
                return (
                  <div key={i} className={cx('cal-reserva num', TIPOS_UI.arena.cor)}>
                    <b>{faixaTexto(l.hora)}</b>
                    Arena
                  </div>
                )
              if (l.tipo === 'agora') return null
              const e = l.entrada
              const passou = d.estado === 'hoje' && e.situacao === 'programado' && !!e.horario && e.horario.fim <= minuto
              return <Entrada key={e.chave} e={e} modo="semana" passou={passou} aberto={p.aberto !== null && p.aberto === e.itemId} arrastando={p.arrastando !== null && p.arrastando === e.itemId} onAbrir={(x) => p.onAbrirEntrada(x, d.data)} onArrastar={p.onArrastar} />
            })}
            {p.cal.proximoEm === d.data && <small className="text-mu">O próximo cronograma é montado neste dia.</small>}
          </section>
        )
      })}
    </div>
  )
}
