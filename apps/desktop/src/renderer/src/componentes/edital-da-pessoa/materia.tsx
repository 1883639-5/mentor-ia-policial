// Subir edital, passo 3: uma matéria, com as questões, os assuntos e o que sobrou dela (prévia subir-edital, tela 5).
import { ChevronRight } from 'lucide-react'
import { memo, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { AssuntoDaPessoa, ContasDoEdital, EditalDaPessoa, MateriaDaPessoa, Pagina } from '@pf/core-engine'
import { Botao, cx } from '../ui'
import * as ed from './edicao'
import { Sobras } from './sobras'
import { contar, motivoDoAssunto, pagina, planoDaMateria } from './textos'

export type Mudar = (fn: (e: EditalDaPessoa) => EditalDaPessoa) => boolean

/** Uma linha da lista. `duvida`: o motivo de ela estar para conferir. */
export function Item({ id, duvida, children, acoes }: { id?: string; duvida?: string | null; children: ReactNode; acoes: ReactNode }) {
  return (
    <div data-item={id} className={cx('flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-bd py-2 first:border-t-0', duvida && 'border border-al bg-al-bg px-3 first:border-t')}>
      <span className="min-w-0 flex-[1_1_300px] [overflow-wrap:anywhere] celular:flex-[1_1_180px]">
        {children}
        {duvida && <small className="block text-xs font-medium text-al-tx">{duvida}</small>}
      </span>
      <span className={cx('flex flex-wrap gap-1.5', duvida && 'celular:w-full celular:*:flex-1')}>{acoes}</span>
    </div>
  )
}

/** Campo de uma linha da lista: o texto digitado fica aqui dentro, e a lista não é refeita a cada tecla. Enter guarda, Esc cancela. */
export function Campo({ id, rotulo, inicial, numero = false, acoes, extra, onGuardar, onCancelar }: { id?: string; rotulo: string; inicial: string; numero?: boolean; acoes?: ReactNode; extra?: ReactNode; onGuardar(v: string): void; onCancelar(): void }) {
  const [v, setV] = useState(inicial)
  const [erro, setErro] = useState('')
  const idDoErro = useId()
  const guardar = () => {
    try {
      onGuardar(v)
    } catch (e) {
      setErro((e as Error).message)
    }
  }
  const cancelar = () => {
    onCancelar()
    // o campo some: o foco volta para o botão que o abriu
    if (id) requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-item="${id}"] button:last-of-type`)?.focus({ preventScroll: true }))
  }
  const comum = {
    value: v,
    'aria-label': rotulo,
    'aria-invalid': !!erro,
    'aria-describedby': erro ? idDoErro : undefined,
    autoFocus: true,
    // o cursor abre no fim do texto, onde se costuma continuar
    onFocus: (e: { target: HTMLInputElement | HTMLTextAreaElement }) => e.target.setSelectionRange(e.target.value.length, e.target.value.length),
    onChange: (e: { target: { value: string } }) => (setV(e.target.value), setErro('')),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') (e.preventDefault(), guardar())
      if (e.key === 'Escape') (e.stopPropagation(), cancelar())
    }
  }
  const classe = 'min-w-0 flex-[1_1_260px] rounded border border-bd2 bg-sf2 px-2.5 py-1.5 text-sm text-tx'
  return (
    <div className="flex flex-col gap-1.5 border-t border-bd py-2 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {numero ? <input {...comum} inputMode="numeric" placeholder="não informado" className={cx('num h-9', classe)} /> : <textarea {...comum} rows={Math.min(6, Math.ceil((inicial.length + 1) / 70))} className={cx('field-sizing-content resize-y', classe)} />}
        <span className="flex flex-wrap gap-1.5 celular:w-full celular:*:flex-1">
          <Botao tamanho="sm" onClick={guardar}>
            Guardar
          </Botao>
          {acoes}
          <Botao tamanho="sm" variante="fantasma" onClick={cancelar}>
            Cancelar
          </Botao>
        </span>
      </div>
      {extra}
      {erro && (
        <p id={idDoErro} role="alert" className="m-0 text-[13px] font-medium text-al-tx">
          {erro}
        </p>
      )}
    </div>
  )
}

/** Questões da prova, de um bloco ou de uma matéria. Sem `sempre`, só aparece quando há o que conferir. */
export function LinhaDasQuestoes({ dono, de, n, sempre = false, mudar }: { dono: string; de: string; n: ContasDaLinha; sempre?: boolean; mudar: Mudar }) {
  const [editando, setEditando] = useState(false)
  const duvida = n.situacao === 'conferir'
  if (editando)
    return (
      <Campo
        id={dono}
        rotulo={`Questões ${de}`}
        inicial={n.valor === null ? '' : String(n.valor)}
        numero
        onGuardar={(v) => {
          const valor = ed.lerQuestoes(v)
          mudar((e) => ed.mudarQuestoes(e, dono, valor))
          setEditando(false)
        }}
        onCancelar={() => setEditando(false)}
      />
    )
  if (!duvida && !sempre) return null
  return (
    <Item
      id={dono}
      duvida={duvida ? (n.pagina === null ? 'não encontrei esse número no PDF' : `não encontrei esse número na página ${n.pagina}`) : null}
      acoes={
        <>
          {duvida && (
            <Botao tamanho="sm" onClick={() => mudar((e) => ed.confirmarQuestoes(e, dono))}>
              Está certo
            </Botao>
          )}
          <Botao tamanho="sm" aria-label={`${n.valor === null ? 'Informar' : 'Corrigir'} questões ${de}`} onClick={() => setEditando(true)}>
            {n.valor === null ? 'Informar' : 'Corrigir'}
          </Botao>
        </>
      }
    >
      {duvida ? `${n.valor === null ? 'Questões' : contar(n.valor, 'questão', 'questões')} ${de}` : <span className="num text-[13px] text-mu">Questões: {n.valor ?? 'o edital não informa'}</span>}
    </Item>
  )
}
type ContasDaLinha = MateriaDaPessoa['questoes']

const Assunto = memo(function Assunto({ a, preso, comoLista, mudar }: { a: AssuntoDaPessoa; preso: string | undefined; comoLista: boolean; mudar: Mudar }) {
  const [editando, setEditando] = useState(false)
  // no PDF digitalizado quem se confere é a matéria inteira
  const duvida = a.situacao === 'conferir' && !comoLista
  const tirar = preso ? null : (
    <Botao tamanho="sm" aria-label={`Tirar ${a.titulo}`} onClick={() => mudar((e) => ed.tirarAssunto(e, a.id))}>
      Tirar
    </Botao>
  )
  if (editando)
    return (
      <Campo
        id={a.id}
        rotulo="Assunto"
        inicial={a.titulo}
        onGuardar={(v) => {
          ed.assuntoDe(v)
          mudar((e) => ed.corrigirAssunto(e, a.id, v))
          setEditando(false)
        }}
        onCancelar={() => setEditando(false)}
        acoes={tirar}
        extra={
          <>
            <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px]">
              <input type="checkbox" checked={a.leiSeca} onChange={(x) => mudar((e) => ed.mudarLeiSeca(e, a.id, x.target.checked))} className="size-4 accent-gold" />
              É lei seca
            </label>
            {preso && <p className="m-0 text-xs text-mu">Não dá para tirar: {preso}</p>}
          </>
        }
      />
    )
  return (
    <Item
      id={a.id}
      duvida={duvida ? motivoDoAssunto(a) : null}
      acoes={
        <>
          {duvida && (
            <Botao tamanho="sm" onClick={() => mudar((e) => ed.confirmarAssunto(e, a.id))}>
              Está certo
            </Botao>
          )}
          <Botao tamanho="sm" aria-label={`Corrigir ${a.titulo}`} onClick={() => setEditando(true)}>
            Corrigir
          </Botao>
          {duvida && tirar}
        </>
      }
    >
      {a.titulo}
      {a.pagina !== null && !duvida && <span className="num text-xs whitespace-nowrap text-mu"> {pagina(a.pagina)}</span>}
      {a.leiSeca && <span className="ml-1.5 rounded bg-neutro-bg px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap">lei seca</span>}
    </Item>
  )
})

type Props = {
  m: MateriaDaPessoa
  contas: ContasDoEdital
  digitalizado: boolean
  presos: Record<string, string>
  paginas: Pagina[]
  mudar: Mudar
  onEditar(): void
  onAbrirPdf(pagina: number): void
}

/** Quantos itens desta matéria ainda pedem uma decisão. */
export function quantosDaMateria(m: MateriaDaPessoa, digitalizado: boolean): number {
  if (digitalizado) return m.situacao === 'conferir' || m.assuntos.length === 0 ? 1 : 0
  return (m.assuntos.length === 0 ? 1 : 0) + (m.questoes.situacao === 'conferir' ? 1 : 0) + m.assuntos.filter((a) => a.situacao === 'conferir').length + m.sobras.filter((s) => !s.ignorada).length
}

export function Materia({ m, contas, digitalizado, presos, paginas, mudar, onEditar, onAbrirPdf }: Props) {
  const n = quantosDaMateria(m, digitalizado)
  const aMao = digitalizado && m.situacao === 'conferir'
  const [aberta, setAberta] = useState<boolean | null>(null)
  const [novo, setNovo] = useState(false)
  const on = aberta ?? (n > 0 && !digitalizado)
  const secao = useRef<HTMLElement>(null)
  const idDoCorpo = useId()

  // o botão clicado some com a linha dele: o foco segue para a próxima dúvida da matéria ou, sem nenhuma, para o cabeçalho
  const perdeu = useRef(false)
  useEffect(() => {
    if (!perdeu.current) return
    perdeu.current = false
    if (document.activeElement && document.activeElement !== document.body) return
    ;(secao.current?.querySelector<HTMLElement>('.bg-al-bg button, [data-sobra] button') ?? secao.current?.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true })
  })
  const mudarAqui = useRef(mudar)
  mudarAqui.current = mudar
  const [mudarDaqui] = useState<Mudar>(() => (fn: Parameters<Mudar>[0]) => {
    setAberta(true) // resolver a última dúvida não fecha a matéria debaixo do clique
    perdeu.current = true
    return mudarAqui.current(fn)
  })

  const duvidas = digitalizado ? [] : m.assuntos.filter((a) => a.situacao === 'conferir')
  const resto = digitalizado ? m.assuntos : m.assuntos.filter((a) => a.situacao !== 'conferir')
  return (
    <section ref={secao} aria-label={m.nome} className="border-t border-bd first:border-t-0">
      <button
        type="button"
        aria-expanded={on}
        aria-controls={idDoCorpo}
        onClick={() => setAberta(!on)}
        className={cx(
          'grid min-h-[52px] w-full cursor-pointer grid-cols-[14px_minmax(0,1fr)_190px_150px] items-center gap-3 border-0 px-4 py-2 text-left text-sm text-tx hover:bg-sf2 celular:grid-cols-[14px_minmax(0,1fr)] celular:gap-x-3 celular:gap-y-1 celular:px-3 celular:py-2.5',
          on ? 'bg-sf2' : 'bg-transparent'
        )}
      >
        <ChevronRight size={14} aria-hidden className={cx('text-mu transition-transform motion-reduce:transition-none', on && 'rotate-90')} />
        <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{m.nome}</span>
        <span className="num text-[13px] celular:col-start-2">
          {m.questoes.valor === null ? (
            <>
              não informado
              <small className="block text-xs text-mu">{planoDaMateria(m.id, contas)}</small>
            </>
          ) : (
            <>
              {contar(m.questoes.valor, 'questão', 'questões')}
              {m.questoes.pagina !== null && <span className="text-xs text-mu"> {pagina(m.questoes.pagina)}</span>}
            </>
          )}
        </span>
        <span className="num text-right text-[13px] text-mu celular:col-start-2 celular:text-left">
          <span className="block celular:mr-2 celular:inline">{contar(m.assuntos.length, 'assunto', 'assuntos')}</span>
          {n > 0 ? <span className="font-semibold text-al-tx">{aMao ? 'conferir à mão' : `${n} para conferir`}</span> : 'conferido'}
        </span>
      </button>
      {on && (
        <div id={idDoCorpo} className="flex flex-col gap-3 pt-3 pr-4 pb-4 pl-[42px] text-sm celular:p-3">
          {aMao && (
            <div className="flex flex-col gap-2 border border-l-[3px] border-bd2 border-l-gold bg-sf px-3 py-2 text-[13px]">
              Este PDF é uma imagem: o app não consegue comparar. Abra a página, confira a lista e as questões e confirme.
              <span className="flex flex-wrap gap-1.5 celular:*:flex-1">
                {m.assuntos[0]?.pagina != null && (
                  <Botao tamanho="sm" onClick={() => onAbrirPdf(m.assuntos[0]!.pagina!)}>
                    Abrir o PDF na página {m.assuntos[0].pagina}
                  </Botao>
                )}
                <Botao tamanho="sm" disabled={m.assuntos.length === 0} onClick={() => (mudarDaqui((e) => ed.confirmarMateria(e, m.id)), setAberta(false))}>
                  Conferi esta matéria
                </Botao>
              </span>
            </div>
          )}
          <div>
            <LinhaDasQuestoes dono={m.id} de={`de ${m.nome}`} n={aMao ? { ...m.questoes, situacao: 'pessoa' } : m.questoes} sempre mudar={mudarDaqui} />
            {m.assuntos.length === 0 && <p className="m-0 border-t border-bd py-2 text-[13px] font-medium text-al-tx">Sem assunto. Acrescente os assuntos ou tire a matéria.</p>}
            {duvidas.map((a) => (
              <Assunto key={a.id} a={a} preso={presos[a.id]} comoLista={false} mudar={mudarDaqui} />
            ))}
            {resto.map((a) => (
              <Assunto key={a.id} a={a} preso={presos[a.id]} comoLista={digitalizado} mudar={mudarDaqui} />
            ))}
            {novo && (
              <Campo
                rotulo="Novo assunto"
                inicial=""
                onGuardar={(v) => {
                  ed.assuntoDe(v)
                  mudarDaqui((e) => ed.acrescentarAssunto(e, m.id, v))
                  setNovo(false)
                }}
                onCancelar={() => setNovo(false)}
              />
            )}
          </div>
          <Sobras m={m} paginas={paginas} mudar={mudarDaqui} />
          <div className="flex flex-wrap gap-1.5">
            <Botao tamanho="sm" onClick={() => setNovo(true)}>
              Acrescentar assunto
            </Botao>
            <Botao tamanho="sm" variante="fantasma" onClick={onEditar}>
              Mudar a matéria
            </Botao>
          </div>
        </div>
      )}
    </section>
  )
}
