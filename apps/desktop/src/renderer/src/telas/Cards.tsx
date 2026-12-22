// SPEC 4.6 / 6.9 — biblioteca de cards, importação dos CSVs e card novo.
import { diaDeEstudo } from '@pf/core-engine'
import { Check, MoreHorizontal } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Card, ResultadoImportacao, ResumoArena } from '../../../shared/canais'
import { pf } from '../api'
import { FormCard } from '../componentes/form-card'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, campoBase, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'
import { bancaDoCertoOuErrado } from '../textos'

const LIMITE = 100

function vencimento(c: Card): string {
  if (c.status !== 'ativo') return ''
  if (c.novo) return 'novo'
  const hoje = diaDeEstudo(new Date().toISOString())
  const due = diaDeEstudo(c.dueAt)
  if (due <= hoje) return 'hoje'
  const dias = Math.round((Date.parse(due) - Date.parse(hoje)) / 86_400_000)
  return `em ${dias} d`
}

function Menu({ card, mudar, editar }: { card: Card; mudar(): void; editar(): void }) {
  const { avisar } = useEstado()
  const [aberto, setAberto] = useState(false)
  useEffect(() => {
    if (!aberto) return
    const f = (e: KeyboardEvent) => e.key === 'Escape' && setAberto(false)
    const fora = () => setAberto(false)
    window.addEventListener('keydown', f)
    window.addEventListener('click', fora)
    return () => (window.removeEventListener('keydown', f), window.removeEventListener('click', fora))
  }, [aberto])
  const fazer = (p: Promise<unknown>) => void p.then(mudar).catch((e: Error) => avisar('erro', e.message))
  const item = 'flex h-8 cursor-pointer items-center rounded border-0 bg-transparent px-2.5 text-left text-[13px] text-tx hover:bg-hv'
  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Ações do card: ${card.frente.slice(0, 60)}`}
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-bd bg-transparent text-mu hover:bg-hv hover:text-tx"
      >
        <MoreHorizontal size={15} aria-hidden />
      </button>
      {aberto && (
        <div role="menu" className="absolute top-9 right-0 z-20 flex w-40 flex-col rounded-lg border border-bd bg-sf p-1.5 shadow-sombra">
          <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), editar())}>
            Editar
          </button>
          {card.status === 'rascunho' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), fazer(pf('cardStatus', card.id, 'ativo')))}>
              Validar
            </button>
          )}
          {card.status === 'ativo' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), fazer(pf('cardStatus', card.id, 'suspenso')))}>
              Suspender
            </button>
          )}
          {card.status === 'suspenso' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), fazer(pf('cardStatus', card.id, 'ativo')))}>
              Reativar
            </button>
          )}
          <button
            role="menuitem"
            type="button"
            className={cx(item, 'text-al-tx')}
            onClick={() => {
              setAberto(false)
              if (window.confirm('Excluir este card e o histórico de revisões dele?')) fazer(pf('cardExcluir', card.id))
            }}
          >
            Excluir
          </button>
        </div>
      )}
    </div>
  )
}

export function BibliotecaCards({ resumo, aoMudar }: { resumo: ResumoArena | null; aoMudar(): Promise<unknown> }) {
  const { disciplinas, avisar } = useEstado()
  const { atual } = usePerfis()
  const [status, setStatus] = useState<'ativo' | 'rascunho' | 'suspenso'>('ativo')
  const [disciplinaId, setDisciplinaId] = useState('')
  const [busca, setBusca] = useState('')
  const [cards, setCards] = useState<Card[] | null>(null)
  const [pasta, setPasta] = useState<string | null>(null)
  const [importacao, setImportacao] = useState<ResultadoImportacao[] | null>(null)
  const [importando, setImportando] = useState(false)
  // sem pastas (web), a pessoa escolhe os arquivos e a matéria dos CSVs
  const dePastas = recursos().pastas
  const [materiaDosCsv, setMateriaDosCsv] = useState('')
  const [editando, setEditando] = useState<Card | null>(null)

  const ler = useCallback(
    () =>
      pf('cardsListar', { status, ...(disciplinaId ? { disciplinaId } : {}), ...(busca.trim() ? { busca } : {}) })
        .then(setCards)
        .catch((e: Error) => avisar('erro', e.message)),
    [status, disciplinaId, busca, avisar]
  )
  useEffect(() => void ler(), [ler])
  useEffect(() => {
    if (dePastas) void pf('flashcardsPasta').then(setPasta).catch(() => undefined)
  }, [dePastas])

  const mudou = () => void Promise.all([ler(), aoMudar()])

  const validarTodos = () => {
    if (!cards?.length || !window.confirm(`Validar ${cards.length} cards? Eles entram na fila de revisão da Arena.`)) return
    void Promise.all(cards.map((c) => pf('cardStatus', c.id, 'ativo')))
      .then(() => (avisar('ok', `${cards.length} cards validados.`), mudou()))
      .catch((e: Error) => avisar('erro', e.message))
  }

  const importar = () => {
    setImportando(true)
    void pf('flashcardsImportar', materiaDosCsv || null)
      .then((r) => {
        // a pessoa fechou o seletor sem escolher nada
        if (!dePastas && !r.resultados.length) return
        setImportacao(r.resultados)
        setPasta(r.pasta)
        const novos = r.resultados.reduce((a, x) => a + x.novos, 0)
        avisar('ok', novos ? `${novos} ${novos === 1 ? 'card importado' : 'cards importados'}.` : 'Nenhum card novo nos CSVs.')
        mudou()
      })
      .catch((e: Error) => avisar('erro', e.message))
      .finally(() => setImportando(false))
  }

  const contagem = { ativo: resumo?.ativos ?? 0, rascunho: resumo?.rascunhos ?? 0, suspenso: resumo?.suspensos ?? 0 }
  const nomeDisc = (id: string | null) => disciplinas.find((d) => d.id === id)?.nome ?? ''

  return (
    <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(300px,1fr)] items-start gap-4 toque:max-[999px]:grid-cols-1">
      <Cartao className="flex flex-col overflow-hidden">
        <div className="flex flex-wrap items-center gap-2.5 border-b border-bd px-3.5 py-3">
          <div role="tablist" aria-label="Status" className="flex gap-1">
            {(
              [
                ['ativo', 'Ativos'],
                ['rascunho', 'Rascunhos'],
                ['suspenso', 'Suspensos']
              ] as const
            ).map(([v, r]) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={status === v}
                onClick={() => setStatus(v)}
                className={cx('h-8 cursor-pointer rounded-md border-0 px-3 text-[13px] font-semibold', status === v ? 'bg-gold text-sobre-gold' : 'bg-transparent text-mu hover:text-tx')}
              >
                {r} <span className="num">{contagem[v]}</span>
              </button>
            ))}
          </div>
          <select aria-label="Disciplina" value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className={cx(campoBase, 'ml-auto h-8 text-[13px] celular:ml-0 celular:w-full')}>
            <option value="">Todas as disciplinas</option>
            {disciplinas.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nome}
              </option>
            ))}
          </select>
          <input type="search" aria-label="Buscar nos cards" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} className={cx(campoBase, 'h-8 w-[150px] text-[13px] celular:w-full')} />
        </div>
        {status === 'rascunho' && !!cards?.length && (
          <div className="flex items-center justify-between gap-3 border-b border-bd bg-sf2 px-3.5 py-2.5">
            <span className="text-[13px] text-mu">Confira a fonte e o gabarito de cada card (menu … → Editar) antes de validar.</span>
            <Botao tamanho="sm" onClick={validarTodos}>
              Validar os {cards.length}
            </Botao>
          </div>
        )}
        {cards?.length === 0 && (
          <p className="m-0 px-3.5 py-5 text-sm text-mu">
            {status === 'rascunho' ? 'Nenhum rascunho. Os cards criados pela IA (Fase 5) ficam aqui até você validar.' : 'Nenhum card aqui.'}
          </p>
        )}
        {cards?.slice(0, LIMITE).map((c) => (
          <div key={c.id} className="flex items-center gap-3 border-b border-bd px-3.5 py-2.5">
            <span className={cx('num w-[34px] flex-none rounded py-0.5 text-center text-[11px] font-bold', c.tipo === 'cebraspe' ? 'bg-fed-bg text-fed-tx' : 'bg-neutro-bg text-tx')}>
              {c.tipo === 'cebraspe' ? 'C/E' : 'P/R'}
            </span>
            {c.status === 'rascunho' && c.gabarito && <span className="num w-[18px] flex-none text-center text-xs font-bold text-gold-tx toque:w-auto" title={`Gabarito: ${c.gabarito === 'C' ? 'Certo' : 'Errado'}`}><span className="hidden toque:inline">gab. </span>{c.gabarito}</span>}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold toque:whitespace-normal" title={c.frente}>
                {c.frente}
              </span>
              <span className="truncate text-xs text-mu toque:whitespace-normal">
                {c.disciplina} · {c.origem ? c.origem.split(/[\\/]/).at(-1) : c.criadoPor === 'ia' ? 'criado pela IA' : 'manual'}
              </span>
            </div>
            <span className="num w-[64px] text-right text-xs text-mu">{vencimento(c)}</span>
            <Menu card={c} mudar={mudou} editar={() => setEditando(c)} />
          </div>
        ))}
        <p className="m-0 px-3.5 py-2.5 text-xs text-mu">
          {cards && cards.length > LIMITE ? `Mostrando ${LIMITE} de ${cards.length}: use a busca ou o filtro. ` : ''}C/E = Certo ou Errado{bancaDoCertoOuErrado(atual) ? ` (${bancaDoCertoOuErrado(atual)})` : ''} · P/R = pergunta e resposta
        </p>
      </Cartao>

      <aside className="flex flex-col gap-3.5">
        <Cartao aria-label="Importação" className="flex flex-col gap-2.5 px-[18px] py-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 font-titulo text-[15px] font-bold">{dePastas ? 'Importar CSVs' : 'Importar flashcards'}</h2>
            <Botao variante="primario" tamanho="sm" disabled={importando} onClick={importar}>
              {importando ? 'Importando…' : dePastas ? 'Importar' : 'Escolher arquivos'}
            </Botao>
          </div>
          {dePastas ? (
            <span className={cx('num text-[11px] break-all text-mu', !pasta && 'font-sans text-[13px]')}>{pasta ?? 'Escolha a pasta de materiais em Configurações.'}</span>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-xs text-mu">
                Matéria dos arquivos CSV
                <select value={materiaDosCsv} onChange={(e) => setMateriaDosCsv(e.target.value)} className={cx(campoBase, 'h-8 text-[13px]')}>
                  <option value="">Escolha</option>
                  {disciplinas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </select>
              </label>
              <p className="m-0 text-xs leading-normal text-mu">Aceita .csv e .json. O .json já traz a matéria dentro dele.</p>
            </>
          )}
          {importacao && (
            <div role="status" aria-label="Resultado da importação" className="flex flex-col gap-2">
              {importacao.length === 0 && <span className="border-t border-bd pt-2 text-[13px] text-mu">Nenhum arquivo .csv ou .json na pasta.</span>}
              {importacao.map((r) => (
                <div key={r.arquivo} className="flex flex-col gap-0.5 border-t border-bd pt-2">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                    {r.disciplinaId && !r.erros?.length && <Check size={13} strokeWidth={2.4} className="flex-none text-ok-tx" aria-hidden />}
                    {r.arquivo}
                  </span>
                  <span className="text-xs text-mu">
                    {r.disciplinaId
                      ? [`${r.novos} novos${r.arquivo.toLowerCase().endsWith('.json') ? ' (rascunhos)' : ''}`, r.repetidos ? `${r.repetidos} repetidos pulados` : '', r.ignoradas.length ? `linhas ignoradas: ${r.ignoradas.join(', ')}` : '', nomeDisc(r.disciplinaId)].filter(Boolean).join(' · ')
                      : r.erros?.length
                        ? ''
                        : 'sem disciplina: coloque o arquivo numa pasta com o nome da disciplina'}
                  </span>
                  {[...(r.erros ?? []), ...(r.avisos ?? [])].map((m) => (
                    <span key={m} className="text-xs leading-snug text-al-tx">
                      {m}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}
          <p className="m-0 text-xs leading-normal text-mu">Importar de novo só traz o que é novo.</p>
        </Cartao>

        <Cartao aria-label="Novo card" className="flex flex-col gap-2.5 px-[18px] py-4">
          <h2 className="m-0 font-titulo text-[15px] font-bold">Novo card</h2>
          <FormCard onSalvo={mudou} />
        </Cartao>
      </aside>

      {editando && (
        <Modal titulo="Editar card" onFechar={() => setEditando(null)}>
          <FormCard card={editando} onSalvo={() => (setEditando(null), mudou())} />
        </Modal>
      )}
    </div>
  )
}
