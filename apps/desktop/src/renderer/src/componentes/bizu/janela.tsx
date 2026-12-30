// SPEC 4.8 — janela do Bizu: um por assunto, com páginas e salvamento automático (docs/plano-bizu.md).
import type { Editor } from '@tiptap/core'
import { EditorContent, useEditor } from '@tiptap/react'
import { ArrowDown, ArrowUp, Check, Copy, Download, GripVertical, Lightbulb, Maximize, Minimize, MoreHorizontal, PanelLeft, Pencil, Plus, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DOC_VAZIO, docVazio, normalizarDoc, textoDoDoc, type DocBizu } from '@pf/core-engine'
import type { TopicoEdital } from '../../../../shared/canais'
import { pf } from '../../api'
import { escondeuOCartao } from '../../cartao-escondido'
import { useEstado } from '../../estado'
import { usePedirTelaCheia } from '../../pedir-tela-cheia'
import { entrouEmTelaCheia } from '../../tela-cheia-aberta'
import { useVoltar } from '../../voltar'
import { registrarPendencia } from '../../pendencias'
import { recursos } from '../../recursos'
import { criarSalvador, type EstadoSalvamento } from '../../salvamento'
import { Markdown } from '../markdown'
import { Botao, campoBase, campoCompacto, cx } from '../ui'
import { BarraBizu, type MenuAberto } from './barra'
import { guardarCheia, lerCheia, passoDeSaida } from './cheia'
import { ExportarBizu } from './exportar'
import { extensoesBizu } from './extensoes'
import { TempoNoBizu } from './tempo'

/** De onde a lâmpada foi clicada: um assunto, ou um bloco sem assunto (que pede um antes). */
export type AlvoJanela = { topicoId: string } | { metaItemId: string; disciplinaId: string; disciplina: string }

type Pagina = { chave: string; id: string | null; titulo: string; conteudo: DocBizu }
type Dados = { titulo: string; conteudo: unknown }
const RASCUNHO = 'novo'
const DICA = 'Escreva aqui. A página cresce com o texto, sem limite. Para separar outro tema, crie uma nova página ao lado.'
const tituloPadrao = (i: number) => `Página ${i + 1}`

/** Uma instância do editor por página: assim o "desfazer" não leva o texto de uma página para outra. */
function Folha({ conteudo, aoEditar, aoMontar }: { conteudo: DocBizu; aoEditar(e: Editor): void; aoMontar(e: Editor | null): void }) {
  const extensoes = useMemo(() => extensoesBizu(DICA), [])
  const editor = useEditor({
    extensions: extensoes,
    content: conteudo,
    autofocus: 'end',
    editorProps: { attributes: { class: 'bizu-doc', 'aria-label': 'Texto da página', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ editor: e }) => aoEditar(e)
  })
  useEffect(() => {
    aoMontar(editor)
    return () => aoMontar(null)
  }, [editor, aoMontar])
  return <EditorContent editor={editor} />
}

function Caixa({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div role="alertdialog" aria-label={rotulo} className="absolute inset-0 z-20 flex items-center justify-center bg-veu p-6">
      <div className="flex w-[420px] max-w-full flex-col gap-3 rounded-xl border border-bd bg-sf p-5 shadow-sombra">{children}</div>
    </div>
  )
}

function Escrita({ topicoId, aoFechar, cheia, aoMudarCheia }: { topicoId: string; aoFechar(): void; cheia: boolean; aoMudarCheia(v: boolean): void }) {
  const { avisar } = useEstado()
  const [assunto, setAssunto] = useState<{ topico: string; disciplina: string } | null>(null)
  const [paginas, setPaginas] = useState<Pagina[]>([])
  const paginasRef = useRef<Pagina[]>([])
  const [ativa, setAtiva] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const [estado, setEstado] = useState<EstadoSalvamento>('salvo')
  const [erro, setErro] = useState<string | null>(null)
  const [mexeu, setMexeu] = useState(false)
  const [menu, setMenu] = useState<MenuAberto>(null)
  const [renomeando, setRenomeando] = useState<string | null>(null)
  const [excluir, setExcluir] = useState<string | null>(null)
  const [semSalvar, setSemSalvar] = useState(false)
  const [arrastada, setArrastada] = useState<string | null>(null)
  const [exportando, setExportando] = useState(false)
  /** em tela cheia as páginas ficam recolhidas; esta é a lista aberta por cima da folha */
  const [lista, setLista] = useState(false)
  const ids = useRef(new Map<string, string>())
  const ocupado = useRef(false)

  const mudarPaginas = useCallback((f: (ps: Pagina[]) => Pagina[]) => {
    paginasRef.current = f(paginasRef.current)
    setPaginas(paginasRef.current)
  }, [])
  const atual = useCallback((chave: string) => paginasRef.current.find((p) => p.chave === chave), [])

  const [salvador] = useState(() =>
    criarSalvador<Dados>({
      async gravar(chave, dados) {
        let id = ids.current.get(chave)
        if (!id) {
          // assunto sem Bizu: só passa a existir quando há o que guardar
          if (docVazio(normalizarDoc(dados.conteudo)) && /^(Página \d+)?$/.test(dados.titulo.trim())) return
          id = (await pf('bizuPaginaCriar', topicoId, { titulo: dados.titulo })).id
          ids.current.set(chave, id)
        }
        await pf('bizuPaginaSalvar', id, dados as { titulo: string; conteudo: DocBizu })
      },
      aoMudar: (e, msg) => (setEstado(e), setErro(msg))
    })
  )

  const carregar = useCallback(
    async (selecionar?: string | number) => {
      const r = await pf('bizuAbrir', topicoId)
      setAssunto({ topico: r.topico, disciplina: r.disciplina })
      const novas: Pagina[] = r.paginas.length
        ? r.paginas.map((p) => ({ chave: p.id, id: p.id, titulo: p.titulo, conteudo: p.conteudo }))
        : [{ chave: RASCUNHO, id: null, titulo: tituloPadrao(0), conteudo: DOC_VAZIO }]
      ids.current = new Map(r.paginas.map((p) => [p.id, p.id]))
      mudarPaginas(() => novas)
      const alvo = typeof selecionar === 'number' ? novas[Math.min(selecionar, novas.length - 1)] : (novas.find((p) => p.chave === selecionar) ?? novas[0])
      setAtiva(alvo!.chave)
    },
    [topicoId, mudarPaginas]
  )
  useEffect(() => void carregar().catch((e: Error) => (avisar('erro', e.message), aoFechar())), [carregar]) // eslint-disable-line react-hooks/exhaustive-deps

  const marcarMudanca = useCallback(
    (chave: string, ed: Editor | null) => {
      setMexeu(true)
      // o conteúdo só é lido na hora de gravar
      salvador.mudou(chave, () => {
        if (ed) mudarPaginas((ps) => ps.map((p) => (p.chave === chave ? { ...p, conteudo: ed.getJSON() as DocBizu } : p)))
        const p = atual(chave)!
        return { titulo: p.titulo, conteudo: p.conteudo }
      })
    },
    [salvador, mudarPaginas, atual]
  )
  const aoEditar = useCallback((e: Editor) => marcarMudanca(ativa, e), [ativa, marcarMudanca])

  /** Uma operação nas páginas por vez, sempre depois de gravar o que falta. */
  const operar = async (f: () => Promise<void>) => {
    if (ocupado.current) return
    ocupado.current = true
    setMenu(null)
    // nada se digita no meio da operação: a página pode mudar de identificador ou deixar de existir
    editor?.setEditable(false, false)
    try {
      if (await salvador.gravarJa()) await f()
    } catch (e) {
      avisar('erro', (e as Error).message)
    } finally {
      if (editor && !editor.isDestroyed) editor.setEditable(true, false)
      ocupado.current = false
    }
  }
  const garantirId = async (chave: string): Promise<string> => {
    let id = ids.current.get(chave)
    if (!id) {
      id = (await pf('bizuPaginaCriar', topicoId, { titulo: atual(chave)!.titulo })).id
      ids.current.set(chave, id)
    }
    return id
  }
  const indice = (chave: string) => paginasRef.current.findIndex((p) => p.chave === chave)

  const trocar = (chave: string) => {
    setLista(false)
    if (chave !== ativa) void operar(async () => setAtiva(chave))
  }
  const nova = () =>
    void operar(async () => {
      setLista(false)
      for (const p of paginasRef.current) await garantirId(p.chave)
      const { id } = await pf('bizuPaginaCriar', topicoId, {})
      await carregar(id)
      setMexeu(true)
    })
  const duplicar = (chave: string) =>
    void operar(async () => {
      const { id } = await pf('bizuPaginaDuplicar', await garantirId(chave))
      await carregar(id)
      setMexeu(true)
    })
  const apagar = (chave: string) =>
    void operar(async () => {
      const i = indice(chave)
      const id = ids.current.get(chave)
      if (id) await pf('bizuPaginaExcluir', id)
      setExcluir(null)
      await carregar(chave === ativa ? i : ativa)
      setMexeu(true)
    })
  const mover = (chave: string, para: number) =>
    void operar(async () => {
      const de = indice(chave)
      if (para < 0 || para >= paginasRef.current.length || para === de) return
      const ordem: string[] = []
      for (const p of paginasRef.current) ordem.push(await garantirId(p.chave))
      ordem.splice(para, 0, ...ordem.splice(de, 1))
      await pf('bizuPaginasOrdenar', topicoId, ordem)
      await carregar(ids.current.get(ativa))
      setMexeu(true)
    })
  const renomear = (chave: string, titulo: string) => {
    setRenomeando(null)
    const i = indice(chave)
    const novo = titulo.trim() || tituloPadrao(i)
    if (i < 0 || novo === atual(chave)!.titulo) return
    mudarPaginas((ps) => ps.map((p) => (p.chave === chave ? { ...p, titulo: novo } : p)))
    marcarMudanca(chave, chave === ativa ? editor : null)
    void salvador.gravarJa()
  }

  const fechar = useCallback(async () => {
    if (await salvador.gravarJa()) aoFechar()
    else setSemSalvar(true)
  }, [salvador, aoFechar])
  /** `doTeclado`: o botão de entrar ou sair some ao ser acionado, e o foco volta ao texto */
  const mudarCheia = (v: boolean, doTeclado = false) => {
    setLista(false)
    setMenu(null)
    aoMudarCheia(v)
    if (doTeclado) requestAnimationFrame(() => editor?.commands.focus())
  }

  // Esc e o voltar do aparelho dão um passo de cada vez; fechar grava antes, como o botão
  const algoAberto = !!(menu || exportando || excluir || semSalvar || renomeando || lista)
  const fecharAberto = () => {
    if (menu) setMenu(null)
    else if (exportando) setExportando(false)
    else if (excluir) setExcluir(null)
    else if (semSalvar) setSemSalvar(false)
    else if (renomeando) setRenomeando(null)
    else setLista(false)
  }
  const esc = useRef(() => {})
  esc.current = () => {
    const passo = passoDeSaida({ algoAberto, cheia })
    if (passo === 'fechar_aberto') fecharAberto()
    else if (passo === 'sair_da_cheia') mudarCheia(false)
    else void fechar()
  }
  // com texto por gravar, o voltar não dispensa o aviso: tenta gravar de novo, e ele continua à vista
  const voltar = () => (semSalvar ? void fechar() : esc.current())
  useVoltar(true, voltar)
  useVoltar(cheia, voltar)
  useVoltar(lista, voltar)
  // o Esc do navegador em tela cheia não chega como tecla: com algo aberto, fecha isso e a folha segue cobrindo o app
  usePedirTelaCheia(cheia, () => (algoAberto ? fecharAberto() : mudarCheia(false)))
  // o recado novo espera (6.37) e o cartão do cronômetro some: o tempo está no alto
  useEffect(() => {
    if (!cheia) return
    const saiu = entrouEmTelaCheia()
    const voltou = escondeuOCartao()
    return () => (saiu(), voltou())
  }, [cheia])

  // Esc e Ctrl+S valem para a janela, antes dos atalhos das telas que estão atrás dela
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') (e.stopPropagation(), esc.current())
      else if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 's') (e.preventDefault(), e.stopPropagation(), void salvador.gravarJa())
    }
    const fora = (e: MouseEvent) => !(e.target as Element).closest?.('[data-menu]') && (setMenu(null), setLista(false))
    // fechar o app com texto por gravar: segura o fechamento, grava e fecha.
    // No navegador, quem decide se sai é a pessoa, no aviso dele: aqui só se grava
    const saindo = (e: BeforeUnloadEvent) => {
      if (!salvador.temPendencia()) return
      e.preventDefault()
      void salvador.gravarJa().then((ok) => (ok ? recursos().fechaJanela && window.close() : setSemSalvar(true)))
    }
    window.addEventListener('keydown', tecla, true)
    window.addEventListener('mousedown', fora)
    // aba ou janela escondida: o texto por gravar vai agora (na web, a aba pode ser descartada sem aviso)
    const escondida = () => {
      if (document.hidden) void salvador.gravarJa()
    }
    window.addEventListener('beforeunload', saindo)
    document.addEventListener('visibilitychange', escondida)
    return () => {
      window.removeEventListener('keydown', tecla, true)
      window.removeEventListener('mousedown', fora)
      window.removeEventListener('beforeunload', saindo)
      document.removeEventListener('visibilitychange', escondida)
      void salvador.gravarJa()
      antes?.focus()
    }
  }, [salvador])

  const topico = assunto?.topico ?? ''
  useEffect(
    () =>
      registrarPendencia({
        temPendencia: salvador.temPendencia,
        gravarJa: salvador.gravarJa,
        texto: () => [topico, ...paginasRef.current.map((p) => `${p.titulo}\n${textoDoDoc(normalizarDoc(p.conteudo))}`)].join('\n\n')
      }),
    [salvador, topico]
  )

  const paginaAtiva = paginas.find((p) => p.chave === ativa)
  const paraExcluir = paginas.find((p) => p.chave === excluir)
  const itemMenu = 'flex cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2.5 py-1.5 text-left text-[13px] text-tx hover:bg-hv disabled:cursor-default disabled:opacity-40'

  return (
    <>
      <header className={cx('flex items-center gap-3 border-b border-bd celular:flex-wrap celular:gap-2 celular:pr-2 celular:pb-2', cheia ? 'py-1.5 pt-[calc(6px+env(safe-area-inset-top))] pr-2 pl-3' : 'py-3 pr-4 pl-[18px] celular:pt-[calc(8px+env(safe-area-inset-top))]')}>
        {cheia ? (
          <>
            <div data-menu className="flex-none">
              <button type="button" aria-expanded={lista} onClick={() => setLista(!lista)} className="flex h-8 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent px-2 text-[13px] font-bold whitespace-nowrap text-tx hover:bg-hv toque:h-11">
                <PanelLeft size={16} aria-hidden /> Página {paginas.findIndex((p) => p.chave === ativa) + 1} de {paginas.length}
              </button>
            </div>
            <h2 className="m-0 min-w-0 flex-1 truncate text-[13.5px] font-normal text-mu" title={assunto?.topico}>
              {assunto?.disciplina} · <b className="font-semibold text-tx">{assunto?.topico}</b>
            </h2>
          </>
        ) : (
          <>
            <Lightbulb size={20} className="flex-none text-gold-tx" aria-hidden />
            <div className="min-w-0 flex-1">
              <span className="block text-xs text-mu">Bizu · {assunto?.disciplina}</span>
              <h2 className="m-0 truncate font-titulo text-base font-bold" title={assunto?.topico}>{assunto?.topico}</h2>
            </div>
          </>
        )}
        <div role="status" className="flex items-center gap-2 text-[12.5px] whitespace-nowrap">
          {estado === 'erro' ? (
            <>
              <span className="max-w-[360px] truncate text-al-tx celular:max-w-[45vw]" title={erro ?? ''}>Não salvo: {erro}</span>
              <Botao tamanho="sm" onClick={() => void salvador.gravarJa()}>Tentar de novo</Botao>
            </>
          ) : estado !== 'salvo' ? (
            <span className="text-mu">Salvando…</span>
          ) : mexeu ? (
            <span className="flex items-center gap-1 text-ok-tx">
              <Check size={14} aria-hidden /> Salvo
            </span>
          ) : null}
        </div>
        {/* no celular o tempo e os botões vão para a 2ª linha; o × fica com o título */}
        <div className="contents celular:order-2 celular:flex celular:basis-full celular:items-center celular:justify-end celular:gap-2">
          <TempoNoBizu />
          {/* onde só o ícone aparece, o nome fica no aria-label: texto escondido por `sr-only` dentro do botão conta como cortado */}
          {!cheia && recursos().bizuCheia && (
            <Botao aria-label="Tela cheia" title="Tela cheia" onMouseDown={(e) => e.preventDefault()} onClick={(e) => mudarCheia(true, e.detail === 0)}>
              <Maximize size={15} aria-hidden /> <span className="celular:hidden">Tela cheia</span>
            </Botao>
          )}
          {/* o PDF sai do que está no banco: grava antes de abrir */}
          <Botao aria-label="Exportar PDF" title="Exportar PDF" onClick={() => void operar(async () => setExportando(true))}>
            <Download size={15} aria-hidden />
            {cheia ? <span className="max-[1100px]:hidden">PDF</span> : <span className="celular:hidden">Exportar PDF</span>}
            {!cheia && <span className="hidden celular:inline">PDF</span>}
          </Botao>
          {cheia && (
            <Botao aria-label="Sair da tela cheia" title="Sair da tela cheia" onMouseDown={(e) => e.preventDefault()} onClick={(e) => mudarCheia(false, e.detail === 0)}>
              <Minimize size={15} aria-hidden /> <span className="max-[1100px]:hidden">Sair da tela cheia</span>
            </Botao>
          )}
        </div>
        <button type="button" aria-label="Fechar" onClick={() => void fechar()} className="flex h-8 w-8 flex-none cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-hv hover:text-tx celular:order-1">
          <X size={18} aria-hidden />
        </button>
      </header>

      {editor && !editor.isDestroyed && <BarraBizu key={ativa} editor={editor} menu={menu} setMenu={setMenu} semNomes={cheia} />}

      {/* no celular o editor não é ajustado (SPEC 4.18): as páginas vão para cima do texto, para ele ter a largura toda e dar para ler.
          Em tela cheia a árvore é a mesma, para o editor não ser recriado: só as classes mudam */}
      <div className={cx('grid min-h-0 flex-1', cheia ? 'relative grid-cols-1 grid-rows-[minmax(0,1fr)]' : 'grid-cols-[232px_minmax(0,1fr)] celular:grid-cols-1 celular:grid-rows-[auto_minmax(0,1fr)]')}>
        <nav
          aria-label="Páginas do Bizu"
          data-menu={cheia ? true : undefined}
          className={cx(
            'min-h-0 flex-col gap-[3px] overflow-y-auto border-r border-bd px-2.5 py-3',
            !cheia && 'flex celular:max-h-28 celular:border-r-0 celular:border-b',
            cheia && (lista ? 'absolute inset-y-0 left-0 z-10 flex w-[232px] bg-sf shadow-sombra' : 'hidden')
          )}
        >
          <div className="flex justify-between px-2 pb-1.5 text-xs text-mu">
            <span>Páginas</span>
            <span className="num">{paginas.length}</span>
          </div>
          <ol className="m-0 flex list-none flex-col gap-[3px] p-0">
            {paginas.map((p, i) => (
              <li
                key={p.chave}
                draggable={renomeando !== p.chave && paginas.length > 1}
                onDragStart={(e) => (setArrastada(p.chave), e.dataTransfer.setData('text/plain', p.titulo))}
                onDragEnd={() => setArrastada(null)}
                onDragOver={(e) => arrastada && e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  if (arrastada) mover(arrastada, i)
                }}
                className={cx('relative flex items-center gap-1 rounded-lg pr-1', p.chave === ativa ? 'bg-gold font-semibold text-sobre-gold' : 'hover:bg-hv', arrastada === p.chave && 'opacity-50')}
              >
                {renomeando === p.chave ? (
                  <input
                    autoFocus
                    aria-label="Título da página"
                    defaultValue={p.titulo}
                    maxLength={120}
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => e.key === 'Enter' && renomear(p.chave, e.currentTarget.value)}
                    onBlur={(e) => renomear(p.chave, e.target.value)}
                    className={cx(campoCompacto, 'm-0.5 w-full min-w-0')}
                  />
                ) : (
                  <button type="button" aria-current={p.chave === ativa ? 'page' : undefined} onClick={() => trocar(p.chave)} onDoubleClick={() => setRenomeando(p.chave)} className="grid min-w-0 flex-1 cursor-pointer grid-cols-[16px_1fr] items-center gap-2 border-0 bg-transparent px-2 py-2 text-left text-[13.5px] leading-snug text-inherit">
                    <span className={cx('num text-[11.5px]', p.chave !== ativa && 'text-mu')}>{i + 1}</span>
                    <span className="break-words">{p.titulo}</span>
                  </button>
                )}
                {p.chave === ativa && renomeando !== p.chave ? (
                  <div data-menu>
                    <button type="button" aria-label={`Ações da página ${p.titulo}`} aria-haspopup="menu" aria-expanded={menu === 'pagina'} onClick={() => setMenu(menu === 'pagina' ? null : 'pagina')} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-inherit hover:bg-hv">
                      <MoreHorizontal size={15} aria-hidden />
                    </button>
                    {menu === 'pagina' && (
                      <div role="menu" aria-label="Ações da página" className="absolute top-9 right-0 z-10 flex w-48 flex-col gap-0.5 rounded-lg border border-bd bg-sf p-1.5 font-normal text-tx shadow-sombra">
                        <button type="button" role="menuitem" className={itemMenu} onClick={() => (setMenu(null), setRenomeando(p.chave))}>
                          <Pencil size={14} aria-hidden /> Renomear
                        </button>
                        <button type="button" role="menuitem" className={itemMenu} disabled={i === 0} onClick={() => mover(p.chave, i - 1)}>
                          <ArrowUp size={14} aria-hidden /> Mover para cima
                        </button>
                        <button type="button" role="menuitem" className={itemMenu} disabled={i === paginas.length - 1} onClick={() => mover(p.chave, i + 1)}>
                          <ArrowDown size={14} aria-hidden /> Mover para baixo
                        </button>
                        <button type="button" role="menuitem" className={itemMenu} onClick={() => duplicar(p.chave)}>
                          <Copy size={14} aria-hidden /> Duplicar
                        </button>
                        {(p.chave !== RASCUNHO || ids.current.has(p.chave)) && (
                          <button type="button" role="menuitem" className={cx(itemMenu, 'text-al-tx')} onClick={() => (setMenu(null), setExcluir(p.chave))}>
                            <Trash2 size={14} aria-hidden /> Excluir
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  paginas.length > 1 && renomeando !== p.chave && <GripVertical size={14} className="mr-1.5 flex-none cursor-grab text-mu" aria-hidden />
                )}
              </li>
            ))}
          </ol>
          <button type="button" onClick={nova} className="mt-1.5 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-mu bg-transparent px-2 py-2 text-left text-[13.5px] font-semibold text-tx hover:bg-hv">
            <Plus size={15} aria-hidden /> Nova página
          </button>
        </nav>

        <div className={cx('flex min-h-0 justify-center overflow-y-auto bg-sf2 pt-5 celular:p-0', cheia ? 'px-6 toque:px-2 toque:pt-2' : 'px-5')}>
          <article className={cx('min-h-full w-full flex-none self-start rounded-t-md border border-b-0 border-bd bg-sf px-[50px] py-[34px] celular:border-0 celular:px-4 celular:py-4', cheia ? 'max-w-[1100px] toque:max-w-none' : 'max-w-[730px]')}>
            {paginaAtiva && <Folha key={paginaAtiva.chave} conteudo={paginaAtiva.conteudo} aoEditar={aoEditar} aoMontar={setEditor} />}
          </article>
        </div>
      </div>

      {exportando && <ExportarBizu topicoId={topicoId} onFechar={() => setExportando(false)} />}
      {paraExcluir && (
        <Caixa rotulo="Excluir a página">
          <p className="m-0 text-sm">
            Excluir a página <b>{paraExcluir.titulo}</b>? O texto dela será apagado.{paginas.length === 1 && ' É a última página: o Bizu deste assunto deixa de existir.'}
          </p>
          <div className="flex justify-end gap-2">
            <Botao onClick={() => setExcluir(null)}>Cancelar</Botao>
            <Botao variante="primario" onClick={() => apagar(paraExcluir.chave)}>Excluir</Botao>
          </div>
        </Caixa>
      )}
      {semSalvar && estado === 'erro' && (
        <Caixa rotulo="O texto não foi salvo">
          <p className="m-0 text-sm">Não consegui salvar: {erro}. Se fechar agora, o que você escreveu por último se perde.</p>
          <div className="flex justify-end gap-2">
            <Botao onClick={() => (salvador.descartar(), aoFechar())}>Fechar sem salvar</Botao>
            <Botao variante="primario" onClick={() => setSemSalvar(false)}>Voltar ao texto</Botao>
          </div>
        </Caixa>
      )}
    </>
  )
}

/** Bloco sem assunto: o Bizu fica num assunto, então escolhe-se um antes. */
function EscolherAssunto({ alvo, aoEscolher, aoFechar }: { alvo: Extract<AlvoJanela, { metaItemId: string }>; aoEscolher(topicoId: string): void; aoFechar(): void }) {
  const { avisar } = useEstado()
  const [topicos, setTopicos] = useState<TopicoEdital[] | null>(null)
  const [antigo, setAntigo] = useState('')
  const [escolha, setEscolha] = useState('')
  useVoltar(true, aoFechar)
  useEffect(() => {
    void Promise.all([pf('editalProgresso'), pf('bizuAntigoDoBloco', alvo.metaItemId)])
      .then(([ds, md]) => (setTopicos(ds.find((d) => d.id === alvo.disciplinaId)?.topicos ?? []), setAntigo(md)))
      .catch((e: Error) => avisar('erro', e.message))
  }, [alvo, avisar])
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && (e.stopPropagation(), aoFechar())
    window.addEventListener('keydown', tecla, true)
    return () => window.removeEventListener('keydown', tecla, true)
  }, [aoFechar])

  const abrir = () =>
    void pf('bizuAdotarDoBloco', alvo.metaItemId, escolha)
      .then(() => aoEscolher(escolha))
      .catch((e: Error) => avisar('erro', e.message))

  return (
    <div className="flex min-h-0 flex-col gap-3.5 overflow-y-auto p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="m-0 font-titulo text-[17px] font-bold">Bizu · {alvo.disciplina}</h2>
        <button type="button" aria-label="Fechar" onClick={aoFechar} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-mu hover:bg-hv hover:text-tx">
          <X size={16} aria-hidden />
        </button>
      </div>
      {topicos && !topicos.length ? (
        <p className="m-0 text-sm text-mu">Esta matéria ainda não tem assuntos no edital, e o Bizu fica num assunto.</p>
      ) : (
        <>
          <p className="m-0 text-sm text-mu">Este bloco não tem assunto. O Bizu fica no assunto: escolha um.</p>
          <label className="flex flex-col gap-1 text-xs text-mu">
            Assunto
            <select autoFocus value={escolha} onChange={(e) => setEscolha(e.target.value)} className={campoBase}>
              <option value="">Escolha…</option>
              {topicos?.map((t) => (
                <option key={t.id} value={t.id}>{t.titulo}</option>
              ))}
            </select>
          </label>
          <div className="flex justify-end">
            <Botao variante="primario" disabled={!escolha} onClick={abrir}>Abrir o Bizu</Botao>
          </div>
        </>
      )}
      {antigo && (
        <div className="flex flex-col gap-1.5 rounded-lg border border-bd bg-sf2 p-3">
          <span className="text-xs text-mu">Texto que já estava neste bloco. Ele vai para o Bizu do assunto escolhido.</span>
          <Markdown texto={antigo} />
        </div>
      )}
    </div>
  )
}

export function JanelaBizu({ alvo, onFechar }: { alvo: AlvoJanela; onFechar(): void }) {
  const [topicoId, setTopicoId] = useState('topicoId' in alvo ? alvo.topicoId : null)
  const caixa = useRef<HTMLDivElement>(null)
  const [cheia, setCheia] = useState(() => !!recursos().bizuCheia && lerCheia())
  const mudarCheia = useCallback((v: boolean) => (guardarCheia(v), setCheia(v)), [])
  // sem assunto escolhido ainda não há folha para cobrir a tela
  const coberto = cheia && !!topicoId

  /** Tab não sai da janela. Dentro de uma lista o editor usa o Tab antes. */
  const prenderFoco = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || e.defaultPrevented || !caixa.current) return
    const foco = [...caixa.current.querySelectorAll<HTMLElement>('button, input, select, [contenteditable="true"]')].filter((x) => !x.hasAttribute('disabled'))
    const [primeiro, ultimo] = [foco[0], foco.at(-1)]
    if (e.shiftKey && document.activeElement === primeiro) (e.preventDefault(), ultimo?.focus())
    else if (!e.shiftKey && document.activeElement === ultimo) (e.preventDefault(), primeiro?.focus())
  }

  return createPortal(
    // data-bizu-aberto desliga os atalhos globais (Ctrl+B é negrito aqui, não "Registrar bateria")
    <div data-bizu-aberto className={cx('an-veu fixed inset-0 z-40 flex items-center justify-center bg-veu', !coberto && 'p-6 celular:p-0')}>
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-label="Bizu"
        onKeyDown={prenderFoco}
        className={cx('an-caixa relative flex flex-col overflow-hidden bg-sf', coberto ? 'h-full w-full' : cx('max-h-full rounded border border-bd shadow-sombra', topicoId ? 'h-full max-h-[900px] w-[1176px] max-w-full' : 'w-[520px] max-w-full'))}
      >
        {topicoId ? (
          <Escrita key={topicoId} topicoId={topicoId} aoFechar={onFechar} cheia={cheia} aoMudarCheia={mudarCheia} />
        ) : (
          <EscolherAssunto alvo={alvo as Extract<AlvoJanela, { metaItemId: string }>} aoEscolher={setTopicoId} aoFechar={onFechar} />
        )}
      </div>
    </div>,
    document.body
  )
}
