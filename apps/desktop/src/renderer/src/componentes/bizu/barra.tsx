// SPEC 4.8 — barra de formatação (prévias b1 e b2).
import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { AlignCenter, AlignJustify, AlignLeft, List, ListOrdered, Redo2, RemoveFormatting, Undo2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { CORES_BIZU, MARCAS_BIZU, TAMANHO_BIZU, type AlinhamentoBizu, type FonteBizu } from '@pf/core-engine'
import { cx } from '../ui'
import { alinhar } from './extensoes'

export type MenuAberto = 'tipo' | 'fonte' | 'pagina' | null

const FONTES: { v: FonteBizu; nome: string; uso: string }[] = [
  { v: 'inter', nome: 'Inter', uso: 'para tudo' },
  { v: 'serif', nome: 'Source Serif', uso: 'leitura longa' },
  { v: 'mono', nome: 'JetBrains Mono', uso: 'fórmulas, códigos' },
  { v: 'mao', nome: 'Patrick Hand', uso: 'manuscrita' }
]
const TIPOS = [
  { nivel: 0, nome: 'Texto', tamanho: TAMANHO_BIZU.padrao },
  { nivel: 1, nome: 'Título', tamanho: 24 },
  { nivel: 2, nome: 'Subtítulo', tamanho: 18 }
] as const
const TAMANHOS = [12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32]

const botao = 'flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-md border-0 px-1.5 text-[14px] disabled:cursor-default disabled:opacity-40'
// as cores ficam só aqui: somadas às do botão, o CSS escolhia as dele e o ligado não aparecia
const ligado = 'bg-gold-bg text-gold-tx'
const desligado = 'bg-transparent text-tx hover:bg-hv'
const caixa = 'flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-2.5 text-[13px]'
/** Clicar na barra não pode tirar a seleção do texto. */
const manterSelecao = (e: { preventDefault(): void }) => e.preventDefault()

function Lista({ nome, rotulo, aberto, aoAbrir, children }: { nome: string; rotulo: string; aberto: boolean; aoAbrir(v: boolean): void; children: ReactNode }) {
  return (
    <div className="relative" data-menu>
      <button type="button" aria-label={`${nome}: ${rotulo}`} aria-haspopup="menu" aria-expanded={aberto} onMouseDown={manterSelecao} onClick={() => aoAbrir(!aberto)} className={cx(caixa, aberto ? 'border-gold bg-gold-bg text-gold-tx' : 'border-bd bg-sf2 text-tx')}>
        {rotulo} <span aria-hidden className="text-[10px] text-mu">▾</span>
      </button>
      {aberto && (
        <div role="menu" aria-label={nome} className="absolute top-10 left-0 z-10 flex w-72 flex-col gap-0.5 rounded border border-bd bg-sf p-1.5 shadow-sombra">
          {children}
        </div>
      )}
    </div>
  )
}

function Opcao({ marcada, onClick, children }: { marcada: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button type="button" role="menuitemradio" aria-checked={marcada} onMouseDown={manterSelecao} onClick={onClick} className={cx('flex cursor-pointer items-center justify-between gap-6 rounded-md border-0 px-3 py-2 text-left', marcada ? ligado : desligado)}>
      {children}
    </button>
  )
}

const Separador = () => <span aria-hidden className="mx-1.5 h-[22px] w-px bg-bd" />

export function BarraBizu({ editor, menu, setMenu, semNomes }: { editor: Editor; menu: MenuAberto; setMenu(m: MenuAberto): void; /** em tela cheia, para caber numa linha: os nomes ficam para o leitor de tela */ semNomes?: boolean }) {
  const e = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const estilo = ed.getAttributes('estilo') as { fonte?: FonteBizu; tamanho?: number; cor?: string }
      const nivel = ed.isActive('heading', { level: 1 }) ? 1 : ed.isActive('heading', { level: 2 }) ? 2 : 0
      return {
        nivel,
        fonte: estilo.fonte ?? 'inter',
        tamanho: estilo.tamanho ?? null,
        cor: estilo.cor ?? null,
        marca: (ed.getAttributes('marca').cor as string | undefined) ?? null,
        alinhar: ((ed.getAttributes('paragraph').alinhar ?? ed.getAttributes('heading').alinhar) as AlinhamentoBizu | undefined) ?? null,
        negrito: ed.isActive('bold'),
        italico: ed.isActive('italic'),
        sublinhado: ed.isActive('underline'),
        marcadores: ed.isActive('bulletList'),
        numeros: ed.isActive('orderedList'),
        desfaz: ed.can().undo(),
        refaz: ed.can().redo()
      }
    }
  })
  const c = () => editor.chain().focus()
  const tipo = TIPOS[e.nivel]!
  const tamanho = e.tamanho ?? tipo.tamanho
  const mudarTamanho = (passo: 1 | -1) => {
    const novo = passo > 0 ? TAMANHOS.find((x) => x > tamanho) : TAMANHOS.findLast((x) => x < tamanho)
    if (novo) c().setMark('estilo', { tamanho: novo === tipo.tamanho ? null : novo }).run()
  }
  const simples = (nome: string, ativo: boolean, fazer: () => void, conteudo: ReactNode, inativo = false) => (
    <button type="button" aria-label={nome} title={nome} aria-pressed={ativo} disabled={inativo} onMouseDown={manterSelecao} onClick={fazer} className={cx(botao, ativo ? ligado : desligado)}>
      {conteudo}
    </button>
  )
  // as amostras de cor são menores que os botões de propósito (prévia b1): fora da conferência de alinhamento
  const amostra = (nome: string, ativo: boolean, cor: string, fazer: () => void, quadrada = false) => (
    <button key={nome} type="button" data-altura-livre aria-label={nome} title={nome} aria-pressed={ativo} onMouseDown={manterSelecao} onClick={fazer} style={{ background: cor }} className={cx('mx-0.5 h-[22px] w-[22px] cursor-pointer border border-bd p-0', quadrada ? 'rounded-md' : 'rounded-full', ativo && 'outline-2 outline-offset-2 outline-gold')} />
  )

  return (
    <div role="toolbar" aria-label="Formatação" className="flex flex-wrap items-center gap-1 border-b border-bd px-3.5 py-2">
      <Lista nome="Tipo de texto" rotulo={tipo.nome} aberto={menu === 'tipo'} aoAbrir={(v) => setMenu(v ? 'tipo' : null)}>
        {TIPOS.map((t) => (
          <Opcao key={t.nivel} marcada={e.nivel === t.nivel} onClick={() => (setMenu(null), void (t.nivel ? c().setHeading({ level: t.nivel }).run() : c().setParagraph().run()))}>
            <span className={t.nivel ? 'font-titulo font-bold' : ''} style={{ fontSize: t.tamanho }}>{t.nome}</span>
          </Opcao>
        ))}
      </Lista>
      <Lista nome="Fonte" rotulo={FONTES.find((f) => f.v === e.fonte)?.nome ?? 'Inter'} aberto={menu === 'fonte'} aoAbrir={(v) => setMenu(v ? 'fonte' : null)}>
        {FONTES.map((f) => (
          <Opcao key={f.v} marcada={e.fonte === f.v} onClick={() => (setMenu(null), void c().setMark('estilo', { fonte: f.v === 'inter' ? null : f.v }).run())}>
            <span className="bizu-doc text-[15px]">
              <span data-fonte={f.v}>{f.nome}</span>
            </span>
            <span className="text-[11.5px] text-mu">{f.uso}</span>
          </Opcao>
        ))}
      </Lista>
      <div role="group" aria-label="Tamanho da fonte" className="flex h-8 items-center rounded-lg border border-bd bg-sf2 toque:h-auto">
        {simples('Diminuir a fonte', false, () => mudarTamanho(-1), '−', tamanho <= TAMANHO_BIZU.min)}
        <span className="num border-x border-bd px-2.5 text-[13px] font-bold" aria-live="polite">{tamanho}</span>
        {simples('Aumentar a fonte', false, () => mudarTamanho(1), '+', tamanho >= TAMANHO_BIZU.max)}
      </div>
      <Separador />
      {simples('Negrito (Ctrl+B)', e.negrito, () => void c().toggleBold().run(), <b>N</b>)}
      {simples('Itálico (Ctrl+I)', e.italico, () => void c().toggleItalic().run(), <i>I</i>)}
      {simples('Sublinhado (Ctrl+U)', e.sublinhado, () => void c().toggleUnderline().run(), <u>S</u>)}
      <Separador />
      <span className={semNomes ? 'sr-only' : 'mr-1 text-[11.5px] text-mu'}>Cor</span>
      {amostra('Cor padrão', !e.cor, 'var(--tx)', () => void c().setMark('estilo', { cor: null }).run())}
      {CORES_BIZU.map((cor) => amostra(`Cor ${cor}`, e.cor === cor, `var(--bizu-${cor})`, () => void c().setMark('estilo', { cor }).run()))}
      <Separador />
      <span className={semNomes ? 'sr-only' : 'mr-1 text-[11.5px] text-mu'}>Marca-texto</span>
      {MARCAS_BIZU.map((cor) =>
        amostra(`Marca-texto ${cor}`, e.marca === cor, `var(--marca-${cor})`, () => void (e.marca === cor ? c().unsetMark('marca').run() : c().setMark('marca', { cor }).run()), true)
      )}
      <Separador />
      {simples('Alinhar à esquerda (Ctrl+Shift+L)', !e.alinhar, () => void alinhar(editor, null), <AlignLeft size={17} aria-hidden />)}
      {simples('Centralizar (Ctrl+Shift+E)', e.alinhar === 'centro', () => void alinhar(editor, 'centro'), <AlignCenter size={17} aria-hidden />)}
      {simples('Justificar (Ctrl+Shift+J)', e.alinhar === 'justificado', () => void alinhar(editor, 'justificado'), <AlignJustify size={17} aria-hidden />)}
      <Separador />
      {simples('Lista com marcadores', e.marcadores, () => void c().toggleBulletList().run(), <List size={17} aria-hidden />)}
      {simples('Lista numerada', e.numeros, () => void c().toggleOrderedList().run(), <ListOrdered size={17} aria-hidden />)}
      <Separador />
      {simples('Limpar formatação', false, () => void c().unsetAllMarks().clearNodes().updateAttributes('paragraph', { alinhar: null }).run(), <RemoveFormatting size={16} aria-hidden />)}
      {simples('Desfazer (Ctrl+Z)', false, () => void c().undo().run(), <Undo2 size={16} aria-hidden />, !e.desfaz)}
      {simples('Refazer (Ctrl+Y)', false, () => void c().redo().run(), <Redo2 size={16} aria-hidden />, !e.refaz)}
    </div>
  )
}
