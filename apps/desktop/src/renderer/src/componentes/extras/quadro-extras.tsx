// Matérias extras (desenho de 2026-12-26, seção 5) — no passo Matérias: a linha de matéria, o quadro das extras e a
// fatia do tempo delas. Prévia aprovada em docs/design/previas/materias-extras.
import { FATIA_EXTRAS } from '@pf/core-engine'
import { Botao, cx } from '../ui'

/** `barra`: o tamanho da barra de peso, de 0 a 1 */
export type MateriaDoPlano = { id: string; nome: string; nivel: number; extra: boolean; assuntos: number; barra: number }

/** Uma matéria a marcar, com o que se sabe dela e a barra de peso. */
export function LinhaDeMateria({ nome, marcada, onAlternar, detalhe, larguraDoDetalhe, nivel, barra }: {
  nome: string
  marcada: boolean
  onAlternar(): void
  detalhe: string
  larguraDoDetalhe: string
  nivel: number
  barra: number
}) {
  return (
    // shrink-0: numa lista com rolagem, a altura mínima de toque deixaria um nome de três linhas ser espremido
    <label className={cx('flex shrink-0 cursor-pointer items-center gap-3 border-b border-bd px-3 py-2 last:border-b-0', marcada ? 'bg-gold-bg' : 'hover:bg-hv')}>
      <input type="checkbox" checked={marcada} onChange={onAlternar} className="h-4 w-4 accent-[var(--gold)]" />
      <span className="min-w-0 flex-1 text-sm font-medium break-words">{nome}</span>
      <span className={cx('num text-right text-xs text-mu celular:w-auto', larguraDoDetalhe)}>{detalhe}</span>
      <span className="num w-[60px] text-right text-xs text-mu celular:w-auto">nível {nivel}</span>
      <span className="h-1.5 w-[90px] rounded-sm bg-bd celular:hidden" aria-hidden>
        <span className="block h-1.5 rounded-sm bg-gold" style={{ width: `${barra * 100}%` }} />
      </span>
    </label>
  )
}

/** `materias`: todas as do concurso, para saber se há uma do edital marcada (sem ela, a fatia não vale). */
export function QuadroExtras({ materias, escolhidas, fatia, onAlternar, onFatia, onAdicionar }: {
  materias: MateriaDoPlano[]
  escolhidas: ReadonlySet<string>
  fatia: number
  onAlternar(id: string): void
  onFatia(f: number): void
  onAdicionar(): void
}) {
  const extras = materias.filter((m) => m.extra)
  const divide = extras.some((m) => escolhidas.has(m.id)) && materias.some((m) => !m.extra && escolhidas.has(m.id))
  // aria-disabled, não disabled: o foco fica no botão quando ele chega ao limite
  const passo = (sentido: 1 | -1) => {
    const novo = fatia + sentido * FATIA_EXTRAS.passo
    const pode = novo >= FATIA_EXTRAS.min && novo <= FATIA_EXTRAS.max
    return (
      <button
        type="button"
        aria-label={`${sentido > 0 ? 'Aumentar' : 'Diminuir'} o tempo das extras`}
        aria-disabled={!pode}
        onClick={() => pode && onFatia(novo)}
        className="min-h-8 w-8 cursor-pointer border-0 bg-transparent text-[17px] toque:min-h-11 toque:w-11 leading-none font-semibold text-tx hover:bg-hv aria-disabled:cursor-not-allowed aria-disabled:text-mu aria-disabled:opacity-55 aria-disabled:hover:bg-transparent"
      >
        {sentido > 0 ? '+' : '−'}
      </button>
    )
  }
  return (
    <section aria-label="Matérias extras" className="flex flex-col gap-2.5 rounded-lg border border-bd bg-sf2 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h3 className="m-0 text-sm font-bold">Matérias extras</h3>
        <Botao tamanho="sm" onClick={onAdicionar}>
          Adicionar matérias
        </Botao>
      </div>
      {extras.length ? (
        <div className="flex flex-col rounded-lg border border-bd bg-sf">
          {extras.map((m) => (
            <LinhaDeMateria
              key={m.id}
              nome={m.nome}
              marcada={escolhidas.has(m.id)}
              onAlternar={() => onAlternar(m.id)}
              detalhe={m.assuntos ? `${m.assuntos} ${m.assuntos === 1 ? 'assunto' : 'assuntos'}` : 'sem assuntos'}
              larguraDoDetalhe="w-[84px]"
              nivel={m.nivel}
              barra={m.barra}
            />
          ))}
        </div>
      ) : (
        <p className="m-0 text-[13px] leading-normal text-mu">Estuda também para outro concurso? Acrescente aqui as matérias que este edital não tem.</p>
      )}
      {divide && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-[13px] leading-normal">
              <b>Tempo para as extras</b>
              <br />
              <span className="text-mu">Todas juntas. O resto fica para o edital.</span>
            </span>
            <span className="inline-flex items-stretch rounded border border-bd2 bg-sf2">
              {passo(-1)}
              <output aria-label="Tempo para as extras" className="num flex w-[62px] items-center justify-center border-x border-bd2 text-[13px] font-bold">
                {fatia}%
              </output>
              {passo(1)}
            </span>
          </div>
          <div aria-hidden className="num flex h-[22px] gap-0.5 text-xs font-bold whitespace-nowrap">
            <span className="flex min-w-0 items-center justify-center overflow-hidden bg-gold text-sobre-gold" style={{ flex: 100 - fatia }}>
              Edital {100 - fatia}%
            </span>
            <span className="flex min-w-0 items-center justify-center overflow-hidden border border-bd2 bg-fed-bg text-fed-tx" style={{ flex: fatia }}>
              {fatia < 15 ? (
                <span className={fatia < 10 ? 'celular:hidden' : undefined}>{fatia}%</span>
              ) : (
                // um só elemento em linha: dentro da barra (flex), o espaço entre a palavra e o número some
                <span>
                  <span className={fatia < 30 ? 'celular:hidden' : undefined}>Extras </span>
                  {fatia}%
                </span>
              )}
            </span>
          </div>
        </>
      )}
      {extras.length > 0 && <p className="m-0 text-xs text-mu">As extras não entram na nota projetada, no simulado nem no % do edital.</p>}
    </section>
  )
}
