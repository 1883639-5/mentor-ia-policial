// Matérias extras na tela Edital (desenho de 2026-12-26, seção 5): as que a pessoa acrescentou, com os assuntos dela.
import { Pencil, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { LIMITES_EXTRAS } from '@pf/core-engine'
import type { DisciplinaEdital, TopicoEdital } from '../../../../shared/canais'
import { pf } from '../../api'
import { useEstado } from '../../estado'
import { SeletorNivel } from '../../telas/Onboarding'
import { BotaoIcone, CabecalhoColunas, CabecalhoMateria, LinhaAssunto, useMudarIncidencia, useMudarSituacao } from '../linhas-do-edital'
import { Botao, Cartao, campoBase, cx } from '../ui'
import { AdicionarMaterias } from './adicionar-materias'
import { avisoDaExclusao, avisoDeAcrescentadas, avisoDosAssuntos, vizinhoDe } from './contas'
import { ExcluirExtra } from './excluir-extra'

type Aviso = { texto: string; acao: 'planejamento' | 'refazer' | null }

const BOTAO_PEQUENO = 'min-h-[30px] toque:min-h-11 cursor-pointer rounded border border-bd2 bg-transparent px-2.5 text-xs font-semibold text-tx hover:bg-hv'

export function MateriasExtras() {
  const { versaoMotor, versaoBizu, avisar, recarregar, navegar, setPlanejamentoAberto } = useEstado()
  const [lista, setLista] = useState<DisciplinaEdital[] | null>(null)
  const [aberta, setAberta] = useState<string | null>(null)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [adicionando, setAdicionando] = useState(false)
  const [excluindo, setExcluindo] = useState<string | null>(null)
  const [refazendo, setRefazendo] = useState(false)
  // excluída, o botão que abriu a janela deixa de existir: o foco vai para o título do quadro
  const titulo = useRef<HTMLHeadingElement>(null)
  const focarTitulo = useRef(false)
  useEffect(() => {
    if (excluindo || !focarTitulo.current) return
    focarTitulo.current = false
    titulo.current?.focus()
  }, [excluindo])

  const ler = useCallback(
    () =>
      pf('editalProgresso')
        .then((ds) => {
          const extras = ds.filter((d) => d.extra)
          setLista(extras)
          return extras
        })
        .catch((e: Error): DisciplinaEdital[] => (avisar('erro', e.message), [])),
    [avisar]
  )
  useEffect(() => void ler(), [ler, versaoMotor, versaoBizu])

  const adicionadas = async (ids: string[]) => {
    setAdicionando(false)
    const [, extras] = await Promise.all([recarregar(), ler()])
    const nomes = ids.flatMap((id) => extras.find((d) => d.id === id)?.nome ?? [])
    setAviso({ texto: avisoDeAcrescentadas(nomes), acao: 'planejamento' })
  }

  const excluida = ({ nome, blocos, ciclo }: { nome: string; blocos: number; ciclo: boolean }) => {
    focarTitulo.current = true
    setExcluindo(null)
    setAberta(null)
    setAviso({ texto: avisoDaExclusao(nome, blocos, ciclo), acao: blocos && !ciclo ? 'refazer' : null })
    void Promise.all([recarregar(), ler()])
  }

  const refazer = () => {
    setRefazendo(true)
    pf('metaRegerar')
      .then(async () => {
        setAviso(null)
        avisar('ok', 'Cronograma refeito de hoje em diante. O que já foi feito, o que ficou para trás e os reforços continuam.')
        await recarregar()
      })
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setRefazendo(false))
  }

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 ref={titulo} tabIndex={-1} className="m-0 font-titulo text-lg font-bold">
            Matérias extras
          </h2>
          <p className="m-0 text-[13px] text-mu">Fora do edital: não contam no % dele, no simulado nem na nota projetada.</p>
        </div>
        <Botao tamanho="sm" onClick={() => setAdicionando(true)}>
          Adicionar matérias
        </Botao>
      </div>

      <div role="status" className={aviso?.texto ? undefined : 'sr-only'}>
        {aviso?.texto && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded border border-l-[3px] border-bd2 border-l-gold bg-sf px-3 py-2.5 text-[13px]">
            <span className="num">{aviso.texto}</span>
            {aviso.acao === 'planejamento' && (
              <Botao tamanho="sm" onClick={() => (setPlanejamentoAberto(true), navegar('semana'))}>
                Novo planejamento
              </Botao>
            )}
            {aviso.acao === 'refazer' && (
              <Botao tamanho="sm" onClick={refazer} disabled={refazendo}>
                Refazer cronograma
              </Botao>
            )}
          </div>
        )}
      </div>

      {lista && (
        <Cartao className="flex flex-col overflow-hidden">
          {lista.length === 0 && <p className="m-0 px-4 py-[18px] text-[13px] text-mu">Nenhuma matéria extra. Acrescente as que quer estudar para outro concurso.</p>}
          {lista.map((d) => (
            <div key={d.id} className="border-b border-bd last:border-b-0">
              <CabecalhoMateria d={d} aberta={aberta === d.id} semAssuntos="sem assuntos" onAlternar={() => setAberta((a) => (a === d.id ? null : d.id))} />
              {aberta === d.id && <Dentro d={d} ler={ler} onAviso={(texto) => setAviso(texto ? { texto, acao: null } : null)} onExcluir={() => setExcluindo(d.id)} />}
            </div>
          ))}
        </Cartao>
      )}

      {adicionando && <AdicionarMaterias onFechar={() => setAdicionando(false)} onAdicionadas={(ids) => void adicionadas(ids)} />}
      {excluindo && <ExcluirExtra id={excluindo} onFechar={() => setExcluindo(null)} onExcluida={excluida} />}
    </>
  )
}

/** A matéria aberta: o nível dela, os assuntos e o que se faz com eles. Fechar descarta o que estava pela metade. */
function Dentro({ d, ler, onAviso, onExcluir }: { d: DisciplinaEdital; ler(): Promise<unknown>; onAviso(texto: string): void; onExcluir(): void }) {
  const { avisar, recarregar } = useEstado()
  const mudarIncidencia = useMudarIncidencia(ler)
  const mudarSituacao = useMudarSituacao(ler)
  /** o id do assunto, ou o da própria matéria */
  const [renomeando, setRenomeando] = useState<string | null>(null)
  const [colando, setColando] = useState(false)
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  // a recusa de excluir fica na linha do assunto: no pé de uma lista longa ninguém a veria
  const [recusa, setRecusa] = useState<{ id: string; texto: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  // o botão que abriu o campo recebe o foco de volta quando ele fecha
  const voltarA = useRef<string | null>(null)
  const volta = (chave: string) => (el: HTMLElement | null) => {
    if (!el || voltarA.current !== chave) return
    voltarA.current = null
    el.focus()
  }

  const fecharNome = (id: string) => {
    voltarA.current = id
    setRenomeando(null)
  }
  const fecharColar = () => {
    voltarA.current = 'colar'
    setColando(false)
    setTexto('')
    setErro(null)
  }

  const mudarNivel = (n: number) =>
    void pf('niveisSalvar', { [d.id]: n })
      .then(() => Promise.all([recarregar(), ler()]))
      .catch((e: Error) => avisar('erro', e.message))

  const excluirAssunto = (t: TopicoEdital) => {
    setRecusa(null)
    // o foco vai para o assunto vizinho; sem nenhum, para "Adicionar assuntos"
    const vizinho = vizinhoDe(d.topicos.map((x) => x.id), t.id)
    pf('assuntoExcluir', t.id)
      .then(() => {
        voltarA.current = vizinho ? `lixo:${vizinho}` : 'colar'
        avisar('ok', `“${t.titulo}” foi apagado.`)
        return ler()
      })
      .catch((e: Error) => setRecusa({ id: t.id, texto: t.estudo || t.bateria || t.revisao ? `“${t.titulo}” já tem estudo registrado e não pode ser excluído. Você pode renomear.` : e.message }))
  }

  const colar = () => {
    setEnviando(true)
    setErro(null)
    pf('assuntosAcrescentar', d.id, texto)
      .then(async (r) => {
        await ler()
        onAviso(avisoDosAssuntos(r, d.nome))
        fecharColar()
      })
      .catch((e: Error) => setErro(e.message))
      .finally(() => setEnviando(false))
  }

  return (
    <div className="flex flex-col border-t border-bd">
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-3 celular:px-3.5">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold text-mu">Seu nível</span>
          <SeletorNivel nome={d.nome} valor={d.nivelEfetivo} onChange={mudarNivel} />
        </div>
        {renomeando === d.id ? (
          <CampoNome
            rotulo="Nome da matéria"
            inicial={d.nome}
            maxLength={LIMITES_EXTRAS.nome}
            onSalvar={async (nome) => {
              await pf('extraRenomear', d.id, nome)
              await Promise.all([recarregar(), ler()])
            }}
            onFechar={() => fecharNome(d.id)}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" ref={volta(d.id)} className={BOTAO_PEQUENO} aria-label={`Renomear a matéria ${d.nome}`} onClick={() => setRenomeando(d.id)}>
              Renomear matéria
            </button>
            <Botao variante="perigo" tamanho="sm" className="border-al!" onClick={onExcluir}>
              Excluir matéria
            </Botao>
          </div>
        )}
      </div>

      {d.topicos.length === 0 ? (
        <p className="m-0 border-t border-bd px-4 py-4 text-[13px] text-mu">Sem assuntos. O Mentor alterna teoria e questões da matéria inteira.</p>
      ) : (
        /* lista longa rola na própria caixa; no celular a caixa mostraria dois assuntos e pareceria a lista toda */
        <div className="max-h-[420px] overflow-auto border-t border-bd celular:max-h-none celular:overflow-visible">
          <CabecalhoColunas extra fixo />
          <div className="divide-y divide-bd">
          {d.topicos.map((t) => (
            <LinhaAssunto
              key={t.id}
              t={t}
              extra
              onIncidencia={mudarIncidencia}
              onSituacao={mudarSituacao}
              recusa={recusa?.id === t.id ? recusa.texto : null}
              campo={
                renomeando === t.id ? (
                  <CampoNome
                    rotulo="Nome do assunto"
                    inicial={t.titulo}
                    onSalvar={async (titulo) => {
                      await pf('assuntoRenomear', t.id, titulo)
                      await ler()
                    }}
                    onFechar={() => fecharNome(t.id)}
                  />
                ) : undefined
              }
              acoes={
                <>
                  <BotaoIcone nome={`Renomear ${t.titulo}`} dica="Renomear" botaoRef={volta(t.id)} onClick={() => setRenomeando(t.id)}>
                    <Pencil size={15} aria-hidden />
                  </BotaoIcone>
                  <BotaoIcone nome={`Excluir ${t.titulo}`} dica="Excluir" botaoRef={volta(`lixo:${t.id}`)} onClick={() => excluirAssunto(t)}>
                    <Trash2 size={15} aria-hidden />
                  </BotaoIcone>
                </>
              }
            />
          ))}
          </div>
        </div>
      )}

      {colando ? (
        <div className="flex flex-col gap-2.5 border-t border-bd bg-sf2 p-4">
          <label className="flex flex-col gap-1 text-xs font-semibold text-mu">
            Um assunto por linha
            <textarea autoFocus rows={6} value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && fecharColar()} className="w-full rounded border border-bd2 bg-sf2 px-2.5 py-2 text-sm font-medium text-tx" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao tamanho="sm" onClick={fecharColar} disabled={enviando}>
              Cancelar
            </Botao>
            <Botao tamanho="sm" variante="primario" onClick={colar} disabled={enviando}>
              Adicionar assuntos
            </Botao>
          </div>
        </div>
      ) : (
        <div ref={(el) => volta('colar')(el?.querySelector('button') ?? null)} className="border-t border-bd px-4 py-3 celular:px-3.5">
          <Botao tamanho="sm" onClick={() => (setColando(true), setErro(null))}>
            Adicionar assuntos
          </Botao>
        </div>
      )}
      {erro && (
        <p role="alert" className="m-0 px-4 pb-3 text-[13px] font-medium text-al-tx">
          {erro}
        </p>
      )}
    </div>
  )
}

/** O campo de renomear, no lugar do nome. A recusa aparece embaixo, sem perder o que foi digitado. Esc desiste. */
function CampoNome({ rotulo, inicial, maxLength, onSalvar, onFechar }: { rotulo: string; inicial: string; maxLength?: number; onSalvar(valor: string): Promise<void>; onFechar(): void }) {
  const [valor, setValor] = useState(inicial)
  const [erro, setErro] = useState<string | null>(null)

  const salvar = (e: FormEvent) => {
    e.preventDefault()
    if (valor.trim() === inicial) return onFechar()
    setErro(null)
    onSalvar(valor)
      .then(onFechar)
      .catch((x: Error) => setErro(x.message))
  }

  return (
    <form onSubmit={salvar} onKeyDown={(e) => e.key === 'Escape' && onFechar()} className="flex min-w-[240px] flex-1 flex-col gap-1">
      <span className="flex gap-2">
        {/* sem maxLength no assunto: um título copiado de edital pode passar do limite e entra inteiro no campo */}
        <input autoFocus aria-label={rotulo} aria-invalid={!!erro} value={valor} maxLength={maxLength} onChange={(e) => setValor(e.target.value)} className={cx(campoBase, 'min-w-0 flex-1')} />
        <button type="submit" className={BOTAO_PEQUENO}>
          Salvar
        </button>
      </span>
      {erro && (
        <span role="alert" className="text-[13px] font-medium text-al-tx">
          {erro}
        </span>
      )}
    </form>
  )
}
