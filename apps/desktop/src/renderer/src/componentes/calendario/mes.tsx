// Etapa B, tarefa 10: o mês, em semanas de domingo a sábado. Até 4 entradas por dia (3 e "+N" quando passa disso).
import { DIAS_DA_SEMANA, diaDoCalendario, diaMes, NOMES_MESES } from '../../calendario'
import { horas } from '../../formato'
import { useFormato } from '../../formato-tela'
import { TIPOS_UI } from '../../tipos-estudo'
import { cx } from '../ui'
import { alvoDoDia, arrastandoMarcada, diaSoltavel, diaVazio, Entrada, maisRevisoes, naoCumprida, totalDoDia, type PropsGrade } from './entrada'

/** `mes` é "AAAA-MM": os dias de outros meses, que completam as semanas, ficam em cinza. */
export function Mes({ mes, ...p }: PropsGrade & { mes: string }) {
  const celular = useFormato() === 'celular'
  return (
    <div className="cal-mes">
      {DIAS_DA_SEMANA.map((d) => (
        <span key={d} className="cal-ds" aria-hidden>
          {d.slice(0, 3)}
        </span>
      ))}
      {p.cal.dias.map((d) => {
        const k = diaDoCalendario(d.data)
        const visiveis = d.entradas.length > 4 ? 3 : 4
        const total = totalDoDia(d)
        const ativo = p.alvo === d.data && p.arrastando !== null && diaSoltavel(d, arrastandoMarcada(p.cal, p.arrastando))
        const classes = cx('cal-cel', d.estado === 'passado' && 'cal-passado', d.estado === 'hoje' && 'hoje', d.noCronograma && 'dentro', diaVazio(d, p.cal) && 'vazio', d.data.slice(0, 7) !== mes && 'outro', ativo && 'alvo')
        if (celular)
          return (
            <button
              key={d.data}
              type="button"
              aria-label={`Abrir o dia ${DIAS_DA_SEMANA[k]}, ${diaMes(d.data)}${d.entradas.length ? `, ${d.entradas.length} no dia` : ''}`}
              aria-current={d.estado === 'hoje' ? 'date' : undefined}
              onClick={() => p.onAbrirDia(d.data)}
              className={classes}
            >
              <span aria-hidden>{Number(d.data.slice(8))}</span>
              <span className="cal-pontos" aria-hidden>
                {d.entradas.slice(0, 4).map((e) => (
                  <i key={e.chave} className={cx('cal-ponto', TIPOS_UI[e.tipo].cor, naoCumprida(e) && 'falha')} />
                ))}
              </span>
            </button>
          )
        return (
          <section
            key={d.data}
            aria-label={`${DIAS_DA_SEMANA[k]}, ${diaMes(d.data)}`}
            aria-current={d.estado === 'hoje' ? 'date' : undefined}
            {...alvoDoDia(d, p)}
            className={classes}
          >
            <header>
              <button type="button" aria-label={`Abrir o dia ${DIAS_DA_SEMANA[k]}, ${diaMes(d.data)}`} onClick={() => p.onAbrirDia(d.data)}>
                {Number(d.data.slice(8))}
                {d.data.endsWith('-01') ? ` ${NOMES_MESES[Number(d.data.slice(5, 7)) - 1]!.slice(0, 3)}` : ''}
              </button>
              <small className="num">{total > 0 ? horas(total) : ''}</small>
            </header>
            {maisRevisoes(d) > 0 && <small className="num font-semibold text-revisao">+ {horas(maisRevisoes(d))}</small>}
            {d.entradas.slice(0, visiveis).map((e) => (
              <Entrada key={e.chave} e={e} modo="mes" aberto={p.aberto !== null && p.aberto === e.itemId} arrastando={p.arrastando !== null && p.arrastando === e.itemId} onAbrir={(x) => p.onAbrirEntrada(x, d.data)} onArrastar={p.onArrastar} />
            ))}
            {d.entradas.length > visiveis && (
              <button type="button" className="cal-mais" aria-label={`Mais ${d.entradas.length - visiveis} no dia ${diaMes(d.data)}`} onClick={() => p.onAbrirDia(d.data)}>
                +{d.entradas.length - visiveis}
              </button>
            )}
            {p.cal.proximoEm === d.data && <small className="text-mu">O próximo cronograma é montado neste dia.</small>}
          </section>
        )
      })}
    </div>
  )
}
