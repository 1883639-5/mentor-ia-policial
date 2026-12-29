// SPEC 4.14 e 4.15 — o mascote, as falas, as medalhas, os brevês, as graduações e o avatar.
import { faixaDoBreve, MENTORES, type Expressao, type Desafio, type Fala, type IdTrilha } from '@pf/core-engine'
import { useMemo } from 'react'
import { svgMentor } from '../arte/corujas'
import { svgAvatar } from '../arte/avatares'
import { svgBreve, svgGraduacao, svgLendario, svgMedalha } from '../arte/insignias'
import { useEstado } from '../estado'
import { cx } from './ui'

/** A arte é SVG em texto, gerada por nós: nada do usuário entra nela. */
function Arte({ svg, className }: { svg: string; className?: string | undefined }) {
  return <span className={cx('arte', className)} dangerouslySetInnerHTML={{ __html: svg }} />
}

export function useNivelMentor() {
  const { config } = useEstado()
  return config?.nivelMentor ?? 'medio'
}

export function Mentor({ expressao = 'neutro', corte = 'busto', nivel, className }: { expressao?: Expressao; corte?: 'busto' | 'corpo'; nivel?: 'facil' | 'medio' | 'dificil' | undefined; className?: string | undefined }) {
  const atual = useNivelMentor()
  const especie = MENTORES[nivel ?? atual].especie
  const svg = useMemo(() => svgMentor(especie, expressao, corte), [especie, expressao, corte])
  return <Arte svg={svg} className={className} />
}

/** O Inspetor Coruja falando: retrato, nome e o recado. */
export function FalaDoMentor({ fala, className }: { fala: Fala; className?: string | undefined }) {
  const cobra = fala.expressao === 'bravo' || fala.expressao === 'cobrando'
  return (
    <section aria-label="Recado do Inspetor Coruja" className={cx('cartao flex min-h-20 items-center gap-5 rounded border bg-sf pr-6', cobra && 'border-al!', className)}>
      <span className="quadro">
        <Mentor expressao={fala.expressao} />
      </span>
      <div className="min-w-0 flex-1 py-3">
        <strong className={cx('text-sm', cobra && 'text-al-tx')}>Inspetor Coruja</strong>
        <p className="m-0 text-base leading-normal text-pretty">{fala.texto}</p>
      </div>
    </section>
  )
}

export function Insignia({ trilha, nivel, nova = false, rotulo, className }: { trilha: IdTrilha; nivel: number; nova?: boolean; rotulo: string; className?: string }) {
  const svg = useMemo(() => svgMedalha(trilha, nivel, nova, rotulo), [trilha, nivel, nova, rotulo])
  return <Arte svg={svg} className={className} />
}

/** O brevê do desafio; antes de cumprir, fica apagado e sem estrelas. O cumprido antes de a dificuldade ser gravada conta como Médio. */
export function Breve({ desafio, ganho = true, className }: { desafio: Pick<Desafio, 'tipo' | 'nome' | 'alvo' | 'unidade' | 'dificuldade' | 'lendario'>; ganho?: boolean; className?: string }) {
  const { tipo, nome, alvo, unidade, dificuldade, lendario } = desafio
  const svg = useMemo(
    () => (tipo === 'lendario' ? svgLendario({ id: lendario!, apagado: !ganho }) : svgBreve({ tipo, nome, texto: faixaDoBreve({ tipo, alvo, unidade, dificuldade }), dificuldade: ganho ? (dificuldade ?? 2) : 0 })),
    [tipo, nome, alvo, unidade, dificuldade, lendario, ganho]
  )
  return <Arte svg={svg} className={className} />
}

/** A luva de ombro da graduação, na ordem de PATENTES (6.24). */
export function Graduacao({ indice, apagada = false, className }: { indice: number; apagada?: boolean; className?: string }) {
  const svg = useMemo(() => svgGraduacao(indice, apagada), [indice, apagada])
  return <Arte svg={svg} className={className} />
}

export function Avatar({ tamanho = 40, escolha, className }: { tamanho?: number; escolha?: string; className?: string }) {
  const { config } = useEstado()
  const id = escolha ?? config?.avatar ?? 'onca'
  if (id === 'foto' && config?.fotoAvatar) return <img src={config.fotoAvatar} width={tamanho} height={tamanho} alt="Sua foto" className={cx('block flex-none object-cover', className)} />
  return <Arte svg={svgAvatar(id, tamanho)} className={cx('flex-none', className)} />
}

/** Uma divisa por bloco do dia; a que acaba de ser preenchida entra da esquerda. */
export function Divisas({ feitos, total }: { feitos: number; total: number }) {
  const n = Math.min(8, total)
  const cheias = total > 0 ? Math.round((feitos / total) * n) : 0
  const altura = 76 + n * 40
  return (
    <svg viewBox={`0 0 260 ${altura}`} role="img" aria-label={`${feitos} de ${total} blocos feitos`} className="divisas">
      {Array.from({ length: n }, (_, i) => {
        const y = altura - 110 - i * 40
        const pontos = `4,${y + 76} 130,${y + 6} 256,${y + 76} 256,${y + 104} 130,${y + 34} 4,${y + 104}`
        return (
          <g key={i}>
            <polygon className="dv-f" points={pontos} />
            <polygon className={cx('dv-c', i < cheias && 'on')} points={pontos} />
          </g>
        )
      })}
    </svg>
  )
}
