// Os quatro mostradores do cronômetro (SPEC 4.3): desenhos do mesmo número, na tela e na tela cheia.
// As medidas são as da prévia aprovada (docs/design/previas/cronometros); os tamanhos ficam em estilos.css.
import type { LeituraCronometro, ModoCronometro } from '@pf/core-engine'
import { useReducedMotion } from 'motion/react'
import { useState } from 'react'
import { partesDoRelogio, rotuloDoMostrador } from '../cronometro'
import type { Mostrador } from '../preferencias-cronometro'
import { cx } from './ui'

/** A animação e os bits têm componente próprio (`cena-do-cronometro.tsx` e `bits-do-cronometro.tsx`). */
type Desenhado = Exclude<Mostrador, 'animacao' | 'bits'>
type Desenho = { leitura: LeituraCronometro; modo: ModoCronometro; partes: string[]; texto: string; descanso: boolean; tinta: string }

const RAIO = 136
const CIRC = 2 * Math.PI * RAIO

function Circulo({ leitura, texto, descanso, tinta }: Desenho) {
  return (
    <svg className="mostr-redondo num" viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r={RAIO} fill="none" stroke="var(--bd)" strokeWidth="10" />
      {leitura.fracao > 0 && (
        <circle cx="150" cy="150" r={RAIO} fill="none" stroke={tinta} strokeWidth="10" strokeLinecap="round" strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - leitura.fracao)} transform="rotate(-90 150 150)" style={{ transition: 'stroke-dashoffset 250ms linear' }} />
      )}
      <text x="150" y={descanso ? 166 : 172} textAnchor="middle" fontSize={texto.length > 5 ? 52 : 66} fontWeight="700" fill="var(--tx)">
        {texto}
      </text>
      {descanso && (
        <text x="150" y="196" textAnchor="middle" fontSize="16" fill="var(--mu)">
          descanso
        </text>
      )}
    </svg>
  )
}

const ponto = (graus: number, raio: number): [number, number] => [Number((150 + raio * Math.sin((graus * Math.PI) / 180)).toFixed(2)), Number((150 - raio * Math.cos((graus * Math.PI) / 180)).toFixed(2))]

const TRACOS = Array.from({ length: 60 }, (_, i) => {
  const cheio = i % 5 === 0
  const [x1, y1] = ponto(i * 6, 140)
  const [x2, y2] = ponto(i * 6, cheio ? 128 : 134)
  return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={cheio ? 'var(--tx)' : 'var(--bd2)'} strokeWidth={cheio ? 3 : 1.5} />
})
const NUMEROS = Array.from({ length: 12 }, (_, i) => {
  const [x, y] = ponto((i + 1) * 30, 111)
  return (
    <text key={i} x={x} y={y + 6} textAnchor="middle" fontSize="17" fontWeight="600" fill="var(--mu)">
      {(i + 1) * 5}
    </text>
  )
})

function Ponteiros({ leitura, modo, texto, tinta }: Desenho) {
  const seg = leitura.mostradorSeg
  // o que falta, quando passa de uma hora, não cabe numa volta: a fatia fica cheia
  const inteiro = seg >= 3600 && modo !== 'livre'
  const minutos = (seg % 3600) / 10
  const [fx, fy] = ponto(minutos, 94)
  const [mx, my] = ponto(minutos, 102)
  const [sx, sy] = ponto((seg % 60) * 6, 124)
  const [cx0, cy0] = ponto((seg % 60) * 6 + 180, 22)
  const janela = texto.length > 5 ? 92 : 70
  return (
    <svg className="mostr-redondo num" viewBox="0 0 300 300" aria-hidden="true">
      <circle cx="150" cy="150" r="146" fill="var(--sf2)" stroke="var(--bd2)" strokeWidth="2" />
      {inteiro ? <circle cx="150" cy="150" r="94" fill={tinta} opacity=".3" /> : minutos > 0 && <path d={`M150 150V56A94 94 0 ${minutos > 180 ? 1 : 0} 1 ${fx} ${fy}Z`} fill={tinta} opacity=".3" />}
      {TRACOS}
      {NUMEROS}
      <line x1="150" y1="150" x2={mx} y2={my} stroke={tinta} strokeWidth="7" strokeLinecap="round" />
      <line x1={cx0} y1={cy0} x2={sx} y2={sy} stroke="var(--tx)" strokeWidth="2" />
      <circle cx="150" cy="150" r="7" fill="var(--tx)" />
      <rect x={150 - janela / 2} y="186" width={janela} height="30" fill="var(--sf)" stroke="var(--bd2)" />
      <text x="150" y="208" textAnchor="middle" fontSize="20" fontWeight="700" fill="var(--tx)">
        {texto}
      </text>
    </svg>
  )
}

const SEGMENTOS: Record<string, string> = {
  a: '12,4 48,4 42,12 18,12',
  b: '52,8 52,46 44,42 44,16',
  c: '52,54 52,92 44,84 44,58',
  d: '12,96 48,96 42,88 18,88',
  e: '8,54 8,92 16,84 16,58',
  f: '8,8 8,46 16,42 16,16',
  g: '14,50 20,46 40,46 46,50 40,54 20,54'
}
const ACESOS = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg']

function Digital({ leitura, partes, descanso, tinta }: Desenho) {
  const hora = partes.length > 2
  const cor = descanso ? 'var(--mu)' : 'var(--tx)'
  return (
    <div className="mostr-larg" aria-hidden="true">
      <div className={cx('mostr-dig', hora && 'mostr-h')}>
        {partes.flatMap((grupo, i) => [
          i > 0 && (
            <svg key={`dois${i}`} className="mostr-dois" viewBox="0 0 12 100" style={{ width: hora ? '3%' : '4.4%' }}>
              <rect x="1" y="28" width="10" height="10" fill={cor} />
              <rect x="1" y="62" width="10" height="10" fill={cor} />
            </svg>
          ),
          <svg key={i} className="mostr-num" viewBox={`0 0 ${grupo.length * 60} 100`} style={{ width: hora ? (grupo.length > 1 ? '33%' : '16.5%') : '44%' }}>
            {[...grupo].map((n, j) => (
              <g key={j} transform={`translate(${j * 60} 0)`}>
                {Object.entries(SEGMENTOS).map(([nome, pontos]) =>
                  ACESOS[Number(n)]!.includes(nome) ? <polygon key={nome} points={pontos} fill={cor} /> : <polygon key={nome} points={pontos} fill="var(--bd)" opacity=".55" />
                )}
              </g>
            ))}
          </svg>
        ])}
      </div>
      <div className="h-1 bg-neutro-bg">
        <div className="h-full" style={{ width: `${leitura.fracao * 100}%`, background: tinta }} />
      </div>
    </div>
  )
}

const Meia = ({ lado, n }: { lado: string; n: string }) => (
  <div className={`placa-meia ${lado}`}>
    <span>{n}</span>
  </div>
)

/** Uma placa: guarda o algarismo anterior e só gira quando ele muda. */
function Placa({ n }: { n: string }) {
  const calmo = useReducedMotion()
  const [guardado, setGuardado] = useState({ n, antes: n })
  if (guardado.n !== n) setGuardado({ n, antes: guardado.n })
  const gira = !calmo && guardado.antes !== n
  return (
    <div className="placa">
      <Meia lado="placa-t" n={n} />
      <Meia lado="placa-d" n={gira ? guardado.antes : n} />
      {gira && (
        <>
          <Meia key={`cai${n}`} lado="placa-t placa-cai" n={guardado.antes} />
          <Meia key={`sobe${n}`} lado="placa-d placa-sobe" n={n} />
        </>
      )}
    </div>
  )
}

function Placas({ partes, descanso }: Desenho) {
  return (
    // a chave recomeça as placas quando a hora aparece: sem ela, todas girariam de lugar
    <div key={partes.length} className={cx('mostr-placas num', partes.length > 2 && 'mostr-h', descanso && 'mostr-descanso')} aria-hidden="true">
      {partes.map((grupo, i) => (
        <div key={i} className="mostr-par">
          {[...grupo].map((n, j) => (
            <Placa key={j} n={n} />
          ))}
        </div>
      ))}
    </div>
  )
}

const DESENHOS = { circulo: Circulo, ponteiros: Ponteiros, digital: Digital, placas: Placas }

export function MostradorDoCronometro({ mostrador, leitura, modo, grande }: { mostrador: Desenhado; leitura: LeituraCronometro; modo: ModoCronometro; grande?: boolean }) {
  const Desenhar = DESENHOS[mostrador]
  const partes = partesDoRelogio(leitura.mostradorSeg)
  const descanso = leitura.situacao === 'descansando' || leitura.situacao === 'esperando'
  return (
    <div className={cx('mostr', grande && 'mostr-grande')} role="timer" aria-live="off" aria-label={rotuloDoMostrador(leitura, modo)}>
      <Desenhar leitura={leitura} modo={modo} partes={partes} texto={partes.join(':')} descanso={descanso} tinta={descanso ? 'var(--mu)' : 'var(--gold)'} />
    </div>
  )
}

const ICONES: Record<Mostrador, string> = {
  circulo: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18z',
  ponteiros: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 6v6l4 3',
  digital: 'M2 6h20v12H2zM7 9v6M11 9h3v3h-3v3h3M17 9v6',
  placas: 'M3 4h8v16H3zM13 4h8v16h-8zM3 12h8M13 12h8',
  animacao: 'M2 5h20v14H2zM6 15h3v-3h3V9h3v3h3v3h2',
  bits: 'M5 4v5M5 15v5M11 4h3v5h-3zM19 4v5M10 15h3v5h-3zM19 15v5'
}
const NOMES: Record<Mostrador, string> = { circulo: 'Círculo', ponteiros: 'Ponteiros', digital: 'Digital', placas: 'Placas', animacao: 'Animação', bits: 'Bits' }

export function SeletorMostrador({ valor, onChange }: { valor: Mostrador; onChange(m: Mostrador): void }) {
  return (
    <div role="group" aria-label="Mostrador" className="inline-flex border border-bd2 celular:grid celular:w-full celular:grid-cols-3">
      {(Object.keys(NOMES) as Mostrador[]).map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={valor === m}
          onClick={() => onChange(m)}
          className="flex cursor-pointer flex-col items-center gap-[3px] border-0 bg-transparent px-[11px] py-[7px] text-[11.5px] font-semibold text-mu hover:bg-hv aria-pressed:bg-fed-bg aria-pressed:text-tx aria-pressed:shadow-[inset_0_-2px_var(--gold)] toque:min-h-11 celular:flex-1 celular:px-1"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d={ICONES[m]} />
          </svg>
          {NOMES[m]}
        </button>
      ))}
    </div>
  )
}
