// SPEC 6.46 — a volta do ciclo em pizza: uma fatia por sessão, na ordem. Prévia aprovada em docs/design/previas/oito-pedidos.
import { coresDasMaterias, fatiasDaVolta, type FatiaDaVolta } from '@pf/core-engine'
import { useState } from 'react'
import type { CicloVisao } from '../../../shared/canais'
import { useEstado } from '../estado'
import { duracaoCurta, horas } from '../formato'

const SITUACAO: Record<FatiaDaVolta['status'], string> = { feita: 'feita', proxima: 'próxima', pendente: 'a fazer' }

/** Um setor de anel, de `ini` a `fim` voltas a partir do alto. O círculo inteiro para um fio antes, senão o arco some. */
function arco(dentro: number, fora: number, ini: number, fim: number): string {
  const [a, b] = [ini * 2 * Math.PI, Math.min(fim, ini + 0.9999) * 2 * Math.PI]
  const p = (r: number, t: number): string => `${150 + r * Math.sin(t)},${150 - r * Math.cos(t)}`
  const grande = b - a > Math.PI ? 1 : 0
  return `M${p(fora, a)}A${fora},${fora} 0 ${grande} 1 ${p(fora, b)}L${p(dentro, b)}A${dentro},${dentro} 0 ${grande} 0 ${p(dentro, a)}Z`
}

/** O miolo tem lugar para um nome curto. */
const encurtar = (nome: string): string => {
  const n = nome.replace(/^Direito /, 'D. ').replace(/^Língua /, '').replace(/^Contabilidade/, 'Contab.')
  return n.length > 20 ? `${n.slice(0, 19).trimEnd()}…` : n
}

export function PizzaDoCiclo({ c, sigla }: { c: CicloVisao; sigla(disciplinaId: string): string }) {
  const { disciplinas } = useEstado()
  const [vista, setVista] = useState<string | null>(null)
  const fatias = fatiasDaVolta(c.sequencia)
  const cores = coresDasMaterias(c.sequencia.map((s) => s.disciplinaId), disciplinas.map((d) => d.id))
  const cor = (id: string): string => (cores[id] ? `var(--materia-${cores[id]})` : 'var(--mu)')
  const nomes = new Map(c.resumo.map((r) => [r.disciplinaId, r.disciplina]))
  const previsto = c.resumo.reduce((a, r) => a + r.previstoMin, 0)
  const feito = c.resumo.reduce((a, r) => a + r.feitoMin, 0)
  const pct = previsto ? Math.min(100, Math.round((feito / previsto) * 100)) : 0
  const proxima = fatias.find((f) => f.status === 'proxima')
  const i = fatias.findIndex((f) => f.itemId === vista)
  const sel = fatias[i]

  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4" data-pizza>
      <svg viewBox="0 0 300 300" role="group" aria-label={`Volta ${c.volta}: ${pct}% feita`} className="w-full max-w-[380px] flex-[1_1_300px]">
        {fatias.map((f, k) => {
          const meio = (f.ini + f.fim) * Math.PI
          return (
            <g
              key={f.itemId}
              role="button"
              tabIndex={0}
              aria-label={`Sessão ${k + 1}, ${nomes.get(f.disciplinaId) ?? ''}, ${duracaoCurta(f.minutos)}, ${SITUACAO[f.status]}`}
              onMouseEnter={() => setVista(f.itemId)}
              onMouseLeave={() => setVista(null)}
              onFocus={() => setVista(f.itemId)}
              onBlur={() => setVista(null)}
              onClick={() => setVista(f.itemId)}
              className="cursor-pointer outline-none"
            >
              <path d={arco(126, 144, f.ini, f.fim)} fill={f.status === 'feita' ? 'var(--ok)' : 'var(--neutro-bg)'} stroke="var(--sf)" strokeWidth="2" />
              <path d={arco(80, 122, f.ini, f.fim)} fill={cor(f.disciplinaId)} stroke="var(--sf)" strokeWidth="2.5" opacity={sel && sel !== f ? 0.45 : 1} />
              {f.status === 'feita' && <path d={`M${146 + 135 * Math.sin(meio)},${150 - 135 * Math.cos(meio)}l3,3l5,-6`} fill="none" stroke="var(--sobre-gold)" strokeWidth="2" />}
              {!cores[f.disciplinaId] && (
                <text x={150 + 101 * Math.sin(meio)} y={154 - 101 * Math.cos(meio)} textAnchor="middle" fontSize="10" fontWeight="700" fill="var(--sf)">
                  {sigla(f.disciplinaId)}
                </text>
              )}
            </g>
          )
        })}
        {[...(proxima ? [{ f: proxima, tinta: 'var(--tx)' }] : []), ...(sel && sel !== proxima ? [{ f: sel, tinta: 'var(--gold)' }] : [])].map(({ f, tinta }) => (
          <path key={f.itemId} d={arco(78, 146, f.ini, f.fim)} fill="none" stroke={tinta} strokeWidth="2.5" pointerEvents="none" />
        ))}
        {sel ? (
          <>
            <text x="150" y="136" textAnchor="middle" fontSize="11" fill="var(--mu)">
              Sessão {i + 1} · {SITUACAO[sel.status]}
            </text>
            <text x="150" y="155" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--tx)">
              {encurtar(nomes.get(sel.disciplinaId) ?? '')}
            </text>
            <text x="150" y="172" textAnchor="middle" className="num" fontSize="12" fill="var(--mu)">
              {duracaoCurta(sel.minutos)}
            </text>
          </>
        ) : (
          <>
            <text x="150" y="148" textAnchor="middle" className="num" fontSize="32" fontWeight="700" fill="var(--tx)">
              {pct}%
            </text>
            <text x="150" y="170" textAnchor="middle" className="num" fontSize="12.5" fill="var(--mu)">
              {horas(feito)} de {horas(previsto)}
            </text>
          </>
        )}
      </svg>
      <div className="flex min-w-[260px] flex-[1_1_300px] flex-col">
        <ul className="m-0 flex list-none flex-col p-0">
          {c.resumo.map((r) => (
            <li key={r.disciplinaId} className="flex items-center gap-2.5 border-b border-bd py-2 text-[13px]">
              <span aria-hidden className="h-3 w-3 flex-none rounded-sm" style={{ background: cor(r.disciplinaId) }} />
              <span className="min-w-0 flex-1 truncate font-medium">{r.disciplina}</span>
              {!cores[r.disciplinaId] && <span className="num text-xs text-mu">{sigla(r.disciplinaId)}</span>}
              <span className="num text-xs text-mu">{c.sequencia.filter((s) => s.disciplinaId === r.disciplinaId).length}×</span>
              <span className="num min-w-[92px] text-right text-xs whitespace-nowrap">
                {horas(r.feitoMin)} de {horas(r.previstoMin)}
              </span>
            </li>
          ))}
        </ul>
        {proxima && (
          <p className="mt-3 mb-0 text-xs text-mu">
            <b className="text-tx">Próxima:</b> {nomes.get(proxima.disciplinaId)}, {duracaoCurta(proxima.minutos)}. É a fatia com contorno. A volta gira no sentido do relógio.
          </p>
        )}
      </div>
    </div>
  )
}
