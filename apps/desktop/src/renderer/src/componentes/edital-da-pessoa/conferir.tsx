// Subir edital, passo 3: conferir tudo antes de criar, e a mesma tela em "Corrigir edital" (prévia subir-edital, tela 5).
import { X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { contasDoEdital, pendencias, type BlocoDaPessoa, type EditalDaPessoa, type MateriaDaPessoa, type Pagina } from '@pf/core-engine'
import { useEstado } from '../../estado'
import { nomeDoFormato } from '../../perfil'
import { Modal } from '../modal'
import { Botao, campoBase, cx, Segmentado } from '../ui'
import * as ed from './edicao'
import { LinhaDasQuestoes, Materia, type Mudar } from './materia'
import { Destaque, Fim } from './moldura'
import { avisoDasPontas, contar, pagina, paraConferir } from './textos'

type Janela = { j: 'dados' } | { j: 'materia'; bloco: string; m: MateriaDaPessoa | null } | { j: 'bloco'; b: BlocoDaPessoa | null }

const nomeDoBloco = (b: BlocoDaPessoa): string => (b.nome ? `Bloco ${b.id} · ${b.nome}` : `Bloco ${b.id}`)

function Rotulo({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs font-semibold text-mu">
      {texto}
      {children}
    </label>
  )
}

/** Formulário de uma janela: a recusa de `aoGuardar` (um erro) aparece aqui, e a janela continua aberta. */
function Formulario({ aoGuardar, onFechar, children, tirar }: { aoGuardar(): void; onFechar(): void; children: ReactNode; tirar?: ReactNode }) {
  const [erro, setErro] = useState('')
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(x) => {
        x.preventDefault()
        try {
          aoGuardar()
          onFechar()
        } catch (e) {
          setErro((e as Error).message)
        }
      }}
    >
      {children}
      {erro && (
        <p role="alert" className="m-0 text-[13px] font-medium text-al-tx">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {tirar}
        <Fim>
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao type="submit" variante="primario">
            Guardar
          </Botao>
        </Fim>
      </div>
    </form>
  )
}

const campo = cx(campoBase, 'w-full font-normal')

function JanelaDosDados({ e, trocar, onFechar }: { e: EditalDaPessoa; trocar(fn: (e: EditalDaPessoa) => EditalDaPessoa): void; onFechar(): void }) {
  const [d, setD] = useState<ed.DadosDoConcurso>({ cargo: e.cargo, instituicao: e.instituicao, banca: e.banca, formato: e.formato })
  const [total, setTotal] = useState(e.total.valor === null ? '' : String(e.total.valor))
  return (
    <Modal titulo="Dados do concurso" onFechar={onFechar} largura={480}>
      <Formulario
        onFechar={onFechar}
        aoGuardar={() => {
          const valor = ed.lerQuestoes(total)
          trocar((x) => (valor === x.total.valor ? ed.mudarDados(x, d) : ed.mudarQuestoes(ed.mudarDados(x, d), 'prova', valor)))
        }}
      >
        <Rotulo texto="Cargo">
          <input value={d.cargo} onChange={(x) => setD({ ...d, cargo: x.target.value })} className={campo} />
        </Rotulo>
        <Rotulo texto="Instituição">
          <input value={d.instituicao} onChange={(x) => setD({ ...d, instituicao: x.target.value })} className={campo} />
        </Rotulo>
        <Rotulo texto="Banca">
          <input value={d.banca ?? ''} placeholder="não informado" onChange={(x) => setD({ ...d, banca: x.target.value })} className={campo} />
        </Rotulo>
        <Segmentado
          rotulo="Formato da prova"
          opcoes={[
            { v: 'me', r: nomeDoFormato('me') },
            { v: 'ce', r: nomeDoFormato('ce') }
          ]}
          valor={d.formato}
          onChange={(formato) => setD({ ...d, formato })}
        />
        <Rotulo texto="Total de questões da prova">
          <input value={total} inputMode="numeric" placeholder="não informado" onChange={(x) => setTotal(x.target.value)} className={cx('num', campo)} />
        </Rotulo>
      </Formulario>
    </Modal>
  )
}

function JanelaDaMateria({ e, bloco, m, preso, trocar, onFechar }: { e: EditalDaPessoa; bloco: string; m: MateriaDaPessoa | null; preso: string | undefined; trocar(fn: (e: EditalDaPessoa) => EditalDaPessoa): void; onFechar(): void }) {
  const [nome, setNome] = useState(m?.nome ?? '')
  const [onde, setOnde] = useState(bloco)
  return (
    <Modal titulo={m ? 'Mudar a matéria' : 'Acrescentar matéria'} onFechar={onFechar} largura={480}>
      <Formulario
        onFechar={onFechar}
        aoGuardar={() => trocar((x) => (m ? ed.mudarMateria(x, m.id, { nome, bloco: onde }) : ed.acrescentarMateria(x, onde, nome)))}
        tirar={
          m &&
          !preso && (
            <Botao variante="perigo" onClick={() => (trocar((x) => ed.tirarMateria(x, m.id)), onFechar())}>
              Tirar matéria
            </Botao>
          )
        }
      >
        <Rotulo texto="Nome">
          <input value={nome} onChange={(x) => setNome(x.target.value)} className={campo} />
        </Rotulo>
        {e.blocos.length > 1 && (
          <Rotulo texto="Bloco">
            <select value={onde} onChange={(x) => setOnde(x.target.value)} className={campo}>
              {e.blocos.map((b) => (
                <option key={b.id} value={b.id}>
                  {nomeDoBloco(b)}
                </option>
              ))}
            </select>
          </Rotulo>
        )}
        {preso && <p className="m-0 text-[13px] text-mu">Não dá para tirar: {preso}</p>}
      </Formulario>
    </Modal>
  )
}

function JanelaDoBloco({ b, trocar, onFechar }: { b: BlocoDaPessoa | null; trocar(fn: (e: EditalDaPessoa) => EditalDaPessoa): void; onFechar(): void }) {
  const [nome, setNome] = useState(b?.nome ?? '')
  const [total, setTotal] = useState(b?.questoes.valor == null ? '' : String(b.questoes.valor))
  return (
    <Modal titulo={b ? `Bloco ${b.id}` : 'Acrescentar bloco'} onFechar={onFechar} largura={480}>
      <Formulario
        onFechar={onFechar}
        aoGuardar={() => {
          const valor = ed.lerQuestoes(total)
          trocar((x) => {
            const y = b ? ed.mudarBloco(x, b.id, nome) : ed.acrescentarBloco(x, nome)
            const id = b?.id ?? y.blocos.at(-1)!.id
            return valor === (b?.questoes.valor ?? null) ? y : ed.mudarQuestoes(y, id, valor)
          })
        }}
        tirar={
          b?.materias.length === 0 && (
            <Botao variante="perigo" onClick={() => (trocar((x) => ed.tirarBloco(x, b.id)), onFechar())}>
              Tirar bloco
            </Botao>
          )
        }
      >
        <Rotulo texto="Nome">
          <input value={nome} onChange={(x) => setNome(x.target.value)} className={campo} />
        </Rotulo>
        <Rotulo texto="Questões do bloco">
          <input value={total} inputMode="numeric" placeholder="não informado" onChange={(x) => setTotal(x.target.value)} className={cx('num', campo)} />
        </Rotulo>
      </Formulario>
    </Modal>
  )
}

type Props = {
  e: EditalDaPessoa
  onMudar(e: EditalDaPessoa): void
  corrigindo?: boolean
  digitalizado?: boolean
  paginas?: Pagina[]
  /** o que já tem estudo e não pode sair, com o motivo */
  presos?: Record<string, string>
  onAbrirPdf?(pagina: number): void
  onFechar(): void
  /** "Descartar" ao criar, "Cancelar" ao corrigir */
  onDesistir(): void
  onPronto(): Promise<void>
}
const NADA = {}
const SEM_PAGINAS: Pagina[] = []

export function Conferir({ e, onMudar, corrigindo = false, digitalizado = false, paginas = SEM_PAGINAS, presos = NADA, onAbrirPdf = () => undefined, onFechar, onDesistir, onPronto }: Props) {
  const { avisar } = useEstado()
  const [janela, setJanela] = useState<Janela | null>(null)
  const [enviando, setEnviando] = useState(false)
  const cabeca = useRef<HTMLHeadingElement>(null)
  useEffect(() => cabeca.current?.focus(), [])

  const atual = useRef(e)
  atual.current = e
  /** Lança a recusa, para o formulário mostrar. */
  const trocar = (fn: (e: EditalDaPessoa) => EditalDaPessoa) => onMudar((atual.current = fn(atual.current)))
  const mudar: Mudar = (fn) => {
    try {
      trocar(fn)
      return true
    } catch (x) {
      avisar('erro', (x as Error).message)
      return false
    }
  }
  const contas = useMemo(() => contasDoEdital(e), [e])
  const falta = useMemo(() => pendencias(e), [e])
  const varios = e.blocos.length > 1
  // no digitalizado a pessoa já compara tudo com o PDF; na correção não houve leitura
  const pontas = corrigindo || digitalizado ? null : avisoDasPontas(e.blocos.flatMap((b) => b.materias))
  const pronto = () => {
    setEnviando(true)
    void onPronto().finally(() => setEnviando(false))
  }
  const celula = 'border-l border-bd px-4 py-[11px] first:border-l-0'

  return (
    <div className="mx-auto flex max-w-[1000px] flex-col gap-3.5 text-sm">
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="m-0 text-[13px] text-mu">{corrigindo ? 'Corrigir edital' : 'Passo 3 de 3 · Conferir'}</p>
          <h1 ref={cabeca} tabIndex={-1} className="m-0 font-titulo text-[26px] leading-[1.15] font-bold normal-case! outline-none! [overflow-wrap:anywhere]">
            {e.cargo || 'Concurso sem nome'} · {e.instituicao}
          </h1>
        </div>
        <button type="button" aria-label="Fechar" onClick={onFechar} className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-mu hover:bg-hv hover:text-tx toque:w-11">
          <X size={18} aria-hidden />
        </button>
      </div>

      <dl className="cartao m-0 grid grid-cols-3 border bg-sf celular:grid-cols-1 [&_dd]:m-0 [&_dd]:text-[15px] [&_dd]:font-semibold [&_dt]:text-xs [&_dt]:font-semibold [&_dt]:text-mu">
        <div className={celula}>
          <dt>Prova</dt>
          <dd className="num">
            {e.total.valor === null ? 'não informado' : contar(e.total.valor, 'questão', 'questões')}
            {e.total.pagina !== null && <span className="text-xs font-normal text-mu"> {pagina(e.total.pagina)}</span>}
          </dd>
        </div>
        <div className={cx(celula, 'celular:border-t celular:border-l-0')}>
          <dt>Formato</dt>
          <dd>{e.formato ? nomeDoFormato(e.formato) : <span className="text-al-tx">escolha o formato</span>}</dd>
        </div>
        <div className={cx(celula, 'celular:border-t celular:border-l-0')}>
          <dt>Banca</dt>
          <dd>{e.banca ?? 'não informado'}</dd>
        </div>
      </dl>
      <div className="flex flex-col gap-2">
        <LinhaDasQuestoes dono="prova" de="na prova" n={e.total} mudar={mudar} />
        <Botao tamanho="sm" className="self-start" onClick={() => setJanela({ j: 'dados' })}>
          Corrigir os dados
        </Botao>
      </div>

      {e.pesos && (
        <Destaque>
          <b>As questões têm pesos diferentes.</b> O edital diz: “{e.pesos.trecho}” ({pagina(e.pesos.pagina)}). O app conta questões, não pontos. A nota projetada pode ficar diferente da oficial.
        </Destaque>
      )}
      {contas.problemas.length > 0 && (
        <ul role="alert" className="m-0 flex list-none flex-col gap-1 p-0 text-[13px] font-medium text-al-tx">
          {contas.problemas.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}

      {e.blocos.map((b) => (
        <div key={b.id} className="flex flex-col gap-2">
          {(varios || b.nome) && (
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3.5 gap-y-1">
              <h2 className="m-0 font-titulo text-[17px] leading-tight font-bold uppercase">{varios ? nomeDoBloco(b) : b.nome}</h2>
              <span className="num flex items-center gap-2.5 text-[13px]">
                <span>
                  {b.questoes.valor === null ? 'total não informado' : contar(b.questoes.valor, 'questão', 'questões')}
                  {b.questoes.pagina !== null && <span className="text-xs text-mu"> {pagina(b.questoes.pagina)}</span>}
                </span>
                <Botao tamanho="sm" aria-label={`Corrigir o Bloco ${b.id}`} onClick={() => setJanela({ j: 'bloco', b })}>
                  Corrigir
                </Botao>
              </span>
            </div>
          )}
          <LinhaDasQuestoes dono={b.id} de={varios ? `no Bloco ${b.id}` : 'no bloco'} n={b.questoes} mudar={mudar} />
          <div className="cartao border bg-sf">
            {b.materias.map((m) => (
              <Materia key={m.id} m={m} contas={contas} digitalizado={digitalizado} presos={presos} paginas={paginas} mudar={mudar} onEditar={() => setJanela({ j: 'materia', bloco: b.id, m })} onAbrirPdf={onAbrirPdf} />
            ))}
            {b.materias.length === 0 && <p className="m-0 px-4 py-3 text-[13px] text-mu">Nenhuma matéria neste bloco.</p>}
          </div>
        </div>
      ))}
      <div className="flex flex-wrap gap-2">
        <Botao tamanho="sm" disabled={e.blocos.length === 0} onClick={() => setJanela({ j: 'materia', bloco: e.blocos.at(-1)!.id, m: null })}>
          Acrescentar matéria
        </Botao>
        <Botao tamanho="sm" variante="fantasma" onClick={() => setJanela({ j: 'bloco', b: null })}>
          Acrescentar bloco
        </Botao>
      </div>

      <div className="sticky bottom-0 z-[2] flex flex-wrap items-center gap-x-3.5 gap-y-2.5 border border-bd2 bg-sf px-4 py-3.5 shadow-sombra">
        <p id="situacao-do-edital" role="status" className="m-0 flex-[1_1_260px] text-[13px]">
          {falta.quantos > 0 ? (
            <>
              <b className="block text-al-tx">{paraConferir(falta.quantos)}</b>
              <span className="text-mu">
                {falta.textos[0]}
                {falta.textos.length > 1 && ` E mais ${contar(falta.textos.length - 1, 'aviso', 'avisos')}.`}
              </span>
            </>
          ) : (
            <>
              <b className="block">{pontas ? 'Falta só comparar o começo e o fim.' : 'Tudo conferido.'}</b>
              <span className="text-mu">{pontas ?? (corrigindo ? 'O estudo já registrado continua nas mesmas matérias e assuntos.' : 'Dá para corrigir o edital depois também.')}</span>
            </>
          )}
        </p>
        <Fim>
          <Botao onClick={onDesistir}>{corrigindo ? 'Cancelar' : 'Descartar'}</Botao>
          <Botao variante="primario" disabled={falta.quantos > 0 || enviando} aria-describedby="situacao-do-edital" onClick={pronto}>
            {corrigindo ? 'Salvar edital' : 'Criar concurso'}
          </Botao>
        </Fim>
      </div>

      {janela?.j === 'dados' && <JanelaDosDados e={e} trocar={trocar} onFechar={() => setJanela(null)} />}
      {janela?.j === 'materia' && <JanelaDaMateria e={e} bloco={janela.bloco} m={janela.m} preso={janela.m ? presos[janela.m.id] : undefined} trocar={trocar} onFechar={() => setJanela(null)} />}
      {janela?.j === 'bloco' && <JanelaDoBloco b={janela.b} trocar={trocar} onFechar={() => setJanela(null)} />}
    </div>
  )
}
