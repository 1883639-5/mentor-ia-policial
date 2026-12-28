// SPEC 6.36 — depois de escolher o arquivo: conferir o que foi lido, ligar os assuntos ao edital e importar. Prévia aprovada em docs/design/previas/baralho-anki.
import { useState } from 'react'
import type { AssuntoNaConferencia, Conferencia, DisciplinaEdital, Ligacao } from '../../../../shared/canais'
import { agruparSemMateria, inteiro, linhasDaLeitura, megas, separarAssuntos } from '../../baralho-textos'
import { useEstado } from '../../estado'
import { Modal } from '../modal'
import { Botao, campoBase, campoCompacto, cx } from '../ui'
import { ChipsDeTopicos, EscolherTopicos, type LigacaoEscolhida } from './topicos'

export type Lido = Conferencia & { cabe: boolean; faltamMb: number }

const SEM = 'sem'
export const AVISO_DE_DIREITOS = 'Importe só material que você pode usar. Ele fica na sua conta e ninguém mais vê.'

const Numero = ({ rotulo, valor, nota }: { rotulo: string; valor: number; nota?: string }) => (
  <div className="flex flex-col">
    <span className="text-xs text-mu">{rotulo}</span>
    <b className="num font-titulo text-2xl">{inteiro(valor)}</b>
    {nota && <span className="text-xs text-mu">{nota}</span>}
  </div>
)

/** `onFechar`: desistiu; `onImportado`: entrou. */
export function Importacao({ lido, materias, onFechar, onImportado }: { lido: Lido; materias: DisciplinaEdital[]; onFechar(): void; onImportado(): void }) {
  const { avisar } = useEstado()
  const [passo, setPasso] = useState<'leitura' | 'materias' | 'assuntos'>('leitura')
  const [ligacoes, setLigacoes] = useState(() => new Map<string, LigacaoEscolhida>(lido.assuntos.map((a) => [a.caminho, { disciplinaId: a.disciplinaId, topicos: a.topicos }])))
  const [mexeu, setMexeu] = useState(false)
  const [importando, setImportando] = useState(false)
  const [grupos] = useState(() => agruparSemMateria(lido.assuntos))
  const [escolhaDoGrupo, setEscolhaDoGrupo] = useState<Record<string, string>>({})

  const desistir = () => {
    if (importando) return
    if (mexeu && !window.confirm('Sair sem importar? As ligações que você mudou se perdem.')) return
    onFechar()
  }

  if (!lido.cabe)
    return (
      <Modal titulo="Não há espaço para este baralho" largura={520} onFechar={onFechar} focoNaCaixa>
        <p className="m-0 text-sm leading-normal">
          Ele tem {megas(lido.bytes)} MB. Remova um baralho que libere pelo menos {lido.faltamMb} MB e tente de novo.
        </p>
        <div className="flex justify-end">
          <Botao variante="primario" onClick={onFechar}>
            Fechar
          </Botao>
        </div>
      </Modal>
    )

  if (passo === 'leitura') {
    const linhas = linhasDaLeitura(lido)
    return (
      <Modal titulo="O que encontrei no arquivo" largura={620} onFechar={desistir} focoNaCaixa>
        <span className="text-xs text-mu">
          {lido.nome} · passo 1 de 2
        </span>
        <div className="grid grid-cols-4 gap-3 celular:grid-cols-2">
          <Numero rotulo="Cards" valor={lido.cards} nota={`em ${inteiro(lido.assuntos.length)} ${lido.assuntos.length === 1 ? 'assunto' : 'assuntos'}`} />
          <Numero rotulo="Certo/Errado" valor={lido.porTipo.cebraspe} />
          <Numero rotulo="Múltipla escolha" valor={lido.porTipo.multipla_escolha} />
          <Numero rotulo="Pergunta e resposta" valor={lido.porTipo.pergunta_resposta} />
        </div>
        {linhas.length > 0 && (
          <div>
            {linhas.map(([rotulo, valor]) => (
              <div key={rotulo} className="flex justify-between gap-3 border-t border-bd py-2 text-sm">
                <span>{rotulo}</span>
                <b className="num">{valor}</b>
              </div>
            ))}
          </div>
        )}
        {lido.jaExiste && <p className="m-0 rounded border border-bd bg-sf2 px-3.5 py-2.5 text-sm">Este baralho já foi importado. O texto será atualizado e o seu progresso continua.</p>}
        <p className="m-0 text-xs leading-normal text-mu">{AVISO_DE_DIREITOS}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Botao onClick={desistir}>Cancelar</Botao>
          <Botao variante="primario" onClick={() => setPasso(grupos.length ? 'materias' : 'assuntos')}>
            Conferir assuntos
          </Botao>
        </div>
      </Modal>
    )
  }

  if (passo === 'materias') {
    const um = grupos.length === 1
    const faltam = grupos.some((g) => !escolhaDoGrupo[g.grupo])
    const continuar = () => {
      setLigacoes((antes) => {
        const depois = new Map(antes)
        for (const g of grupos) {
          const materia = escolhaDoGrupo[g.grupo]!
          for (const c of g.caminhos) {
            const atual = depois.get(c)!
            const disciplinaId = materia === SEM ? null : materia
            // voltar e continuar de novo não apaga os tópicos já escolhidos
            if (atual.disciplinaId !== disciplinaId) depois.set(c, { disciplinaId, topicos: [] })
          }
        }
        return depois
      })
      setPasso('assuntos')
    }
    return (
      <Modal titulo={um ? 'De qual matéria é?' : 'De qual matéria é cada parte?'} nome="Matéria dos assuntos" largura={560} onFechar={desistir} focoNaCaixa>
        <p className="m-0 text-sm leading-normal">
          {um ? 'O arquivo não diz a matéria destes cards.' : 'O arquivo não diz a matéria destas partes do baralho.'}
        </p>
        <div className="flex flex-col">
          {grupos.map((g) => (
            <label key={g.grupo} className="flex flex-wrap items-center justify-between gap-2 border-t border-bd py-2.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <b className="font-semibold [overflow-wrap:anywhere]">{g.grupo}</b>
                <span className="num text-xs text-mu">
                  {inteiro(g.cards)} cards · {g.caminhos.length} {g.caminhos.length === 1 ? 'assunto' : 'assuntos'}
                </span>
              </span>
              <select aria-label={`Matéria de ${g.grupo}`} value={escolhaDoGrupo[g.grupo] ?? ''} onChange={(e) => (setMexeu(true), setEscolhaDoGrupo((x) => ({ ...x, [g.grupo]: e.target.value })))} className={cx(campoBase, 'w-64 max-w-full toque:h-11 celular:w-full')}>
                <option value="">Escolha a matéria</option>
                {materias.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
                <option value={SEM}>Sem matéria (fica fora da fila)</option>
              </select>
            </label>
          ))}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Botao onClick={() => setPasso('leitura')}>Voltar</Botao>
          <Botao variante="primario" disabled={faltam} onClick={continuar}>
            Continuar
          </Botao>
        </div>
      </Modal>
    )
  }

  const importar = () => {
    setImportando(true)
    const todas: Ligacao[] = lido.assuntos.map((a) => ({ caminho: a.caminho, ...ligacoes.get(a.caminho)! }))
    void window.pf.baralhoAnki!.importar(todas).then((r) => {
      if (!r.ok) {
        setImportando(false)
        return avisar('erro', r.erro)
      }
      avisar('ok', 'Baralho importado. O envio para a sua conta continua sozinho.')
      onImportado()
    })
  }

  return (
    <Assuntos
      lido={lido}
      materias={materias}
      ligacoes={ligacoes}
      importando={importando}
      onLigar={(caminho, v) => {
        setMexeu(true)
        setLigacoes((m) => new Map(m).set(caminho, v))
      }}
      onVoltar={() => setPasso(grupos.length ? 'materias' : 'leitura')}
      onImportar={importar}
      onFechar={desistir}
    />
  )
}

/** Passo 2: os sem par e em dúvida primeiro; os sugeridos, recolhidos por matéria. */
function Assuntos({ lido, materias, ligacoes, importando, onLigar, onVoltar, onImportar, onFechar }: { lido: Lido; materias: DisciplinaEdital[]; ligacoes: Map<string, LigacaoEscolhida>; importando: boolean; onLigar(caminho: string, v: LigacaoEscolhida): void; onVoltar(): void; onImportar(): void; onFechar(): void }) {
  // a separação é a da sugestão: mudar a ligação não tira a linha do lugar
  const { paraConferir, sugeridos } = separarAssuntos(lido.assuntos)
  const [mostrar, setMostrar] = useState<'conferir' | 'sugeridos'>(paraConferir.length ? 'conferir' : 'sugeridos')
  const [materia, setMateria] = useState('')
  const [editando, setEditando] = useState<AssuntoNaConferencia | null>(null)
  const nome = (id: string | null) => materias.find((m) => m.id === id)?.nome ?? 'Sem matéria'
  const doFiltro = (lista: AssuntoNaConferencia[]) => (materia ? lista.filter((a) => (ligacoes.get(a.caminho)!.disciplinaId ?? SEM) === materia) : lista)
  const linhas = doFiltro(mostrar === 'conferir' ? paraConferir : sugeridos)
  const porMateria = [...materias.map((m) => m.id), null].map((id) => [id, linhas.filter((a) => ligacoes.get(a.caminho)!.disciplinaId === id)] as const).filter(([, l]) => l.length)

  const linha = (a: AssuntoNaConferencia) => {
    const l = ligacoes.get(a.caminho)!
    return (
      <div key={a.caminho} className="flex items-center gap-3 border-t border-bd py-2 text-sm celular:flex-col celular:items-stretch celular:gap-1.5">
        <span className="flex min-w-0 flex-[5] flex-col">
          <span className="[overflow-wrap:anywhere]">{a.nome}</span>
          <span className="num text-xs text-mu">
            {nome(l.disciplinaId)} · {inteiro(a.cards)} cards
          </span>
        </span>
        <span className="min-w-0 flex-[6]">
          <ChipsDeTopicos materias={materias} ligacao={l} />
        </span>
        <Botao tamanho="sm" className="flex-none toque:h-11" aria-label={`${l.topicos.length ? 'Mudar' : 'Escolher'} os tópicos de ${a.nome}`} onClick={() => setEditando(a)}>
          {l.topicos.length ? 'Mudar' : 'Escolher'}
        </Botao>
      </div>
    )
  }

  return (
    <Modal titulo="Ligar os assuntos ao edital" largura={760} onFechar={onFechar} focoNaCaixa>
      <span className="text-xs text-mu">{lido.nome} · passo 2 de 2</span>
      <p className="m-0 text-sm leading-normal">Quando você estuda um tópico, entram na fila os cards dos assuntos ligados a ele.</p>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Mostrar" className="flex gap-0.5 rounded-lg border border-bd p-[3px] toque:p-0 celular:w-full">
          {(
            [
              ['conferir', `Para conferir (${paraConferir.length})`],
              ['sugeridos', `Sugeridos (${sugeridos.length})`]
            ] as const
          ).map(([v, r]) => (
            <button key={v} type="button" aria-pressed={mostrar === v} onClick={() => setMostrar(v)} className={cx('h-8 cursor-pointer rounded-md border-0 px-3 text-[13px] font-semibold toque:h-11 celular:flex-1', mostrar === v ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}>
              {r}
            </button>
          ))}
        </div>
        <select aria-label="Filtrar por matéria" value={materia} onChange={(e) => setMateria(e.target.value)} className={cx(campoCompacto, 'toque:h-11 celular:w-full')}>
          <option value="">Todas as matérias</option>
          {materias.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nome}
            </option>
          ))}
          <option value={SEM}>Sem matéria</option>
        </select>
      </div>
      <div className="max-h-[50vh] overflow-y-auto celular:max-h-none celular:overflow-visible">
        {mostrar === 'conferir'
          ? linhas.map(linha)
          : porMateria.map(([id, l]) => (
              <details key={id ?? SEM} open={!!materia} className="border-t border-bd">
                <summary className="cursor-pointer py-2.5 text-sm font-semibold toque:py-3">
                  {nome(id)} <span className="num font-normal text-mu">· {l.length}</span>
                </summary>
                {l.map(linha)}
              </details>
            ))}
        {!linhas.length && <p className="m-0 border-t border-bd py-3 text-sm text-mu">Nada aqui.</p>}
      </div>
      <p className="m-0 text-xs leading-normal text-mu">Assunto sem tópico também é importado, mas só entra na fila quando você liberar.</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao disabled={importando} onClick={onVoltar}>
          Voltar
        </Botao>
        <Botao variante="primario" disabled={importando} onClick={onImportar}>
          {importando ? 'Importando…' : `Importar ${inteiro(lido.cards)} cards`}
        </Botao>
      </div>
      {editando && (
        <EscolherTopicos
          assunto={editando.nome}
          materias={materias}
          inicial={ligacoes.get(editando.caminho)!}
          onFechar={() => setEditando(null)}
          onSalvar={(v) => {
            onLigar(editando.caminho, v)
            setEditando(null)
          }}
        />
      )}
    </Modal>
  )
}
