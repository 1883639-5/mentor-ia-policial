// SPEC 4.6 / 6.9 / 6.36 — biblioteca de cards, importação dos CSVs e card novo.
import { diaDeEstudo } from '@pf/core-engine'
import { Check, MoreHorizontal } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Card, MotivoSaida, ResultadoImportacao, ResumoArena } from '../../../shared/canais'
import { pf } from '../api'
import { Corrigir } from '../componentes/baralho/corrigir'
import { ListaDeBaralhos } from '../componentes/baralho/lista-de-baralhos'
import { MOTIVOS, TirarDaFila } from '../componentes/baralho/tirar-da-fila'
import { FormCard } from '../componentes/form-card'
import { Modal } from '../componentes/modal'
import { Botao, Cartao, campoCompacto, cx } from '../componentes/ui'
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

/** `tirar` e `corrigir` são do baralho do Anki (6.36): sem eles (Windows), o menu é o de sempre. */
function Menu({ card, mudar, editar, tirar, corrigir }: { card: Card; mudar(): void; editar(): void; tirar?: (() => void) | undefined; corrigir?: (() => void) | undefined }) {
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
        <div role="menu" className="absolute top-9 right-0 z-20 flex w-44 flex-col rounded-lg border border-bd bg-sf p-1.5 shadow-sombra">
          {/* o do baralho não se edita nem se exclui: voltaria como novo, sem a correção */}
          {corrigir && (card.rico || card.saida) ? (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), corrigir())}>
              Corrigir
            </button>
          ) : (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), editar())}>
              Editar
            </button>
          )}
          {card.status === 'rascunho' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), fazer(pf('cardStatus', card.id, 'ativo')))}>
              Validar
            </button>
          )}
          {card.status === 'ativo' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), tirar ? tirar() : fazer(pf('cardStatus', card.id, 'suspenso')))}>
              {tirar ? 'Tirar da fila' : 'Suspender'}
            </button>
          )}
          {card.status === 'suspenso' && (
            <button role="menuitem" type="button" className={item} onClick={() => (setAberto(false), fazer(tirar ? pf('arenaDevolver', card.id) : pf('cardStatus', card.id, 'ativo')))}>
              {tirar ? 'Voltar para a fila' : 'Reativar'}
            </button>
          )}
          {!card.rico && (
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
          )}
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
  // 6.36: o baralho do Anki, só na web
  const comBaralho = !!recursos().baralhoAnki
  const [motivo, setMotivo] = useState<MotivoSaida | ''>('')
  const [tirando, setTirando] = useState<Card | null>(null)
  const [corrigindo, setCorrigindo] = useState<Card | null>(null)
  const foraDaFila = comBaralho && status === 'suspenso'
  const visiveis = foraDaFila && motivo ? (cards?.filter((c) => c.saida?.motivo === motivo) ?? null) : cards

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
                ['suspenso', comBaralho ? 'Fora da fila' : 'Suspensos']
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
          <div className="flex w-full flex-wrap items-center gap-2.5">
            <select aria-label="Disciplina" value={disciplinaId} onChange={(e) => setDisciplinaId(e.target.value)} className={cx(campoCompacto, 'min-w-0 flex-[1_1_160px] celular:w-full celular:flex-none')}>
              <option value="">Todas as disciplinas</option>
              {disciplinas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nome}
                </option>
              ))}
            </select>
            {foraDaFila && (
              <select aria-label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoSaida | '')} className={cx(campoCompacto, 'min-w-0 flex-[1_1_160px] celular:w-full celular:flex-none')}>
                <option value="">Todos os motivos ({cards?.length ?? 0})</option>
                {MOTIVOS.map((m) => (
                  <option key={m.v} value={m.v}>
                    {m.plural} ({cards?.filter((c) => c.saida?.motivo === m.v).length ?? 0})
                  </option>
                ))}
              </select>
            )}
            <input type="search" aria-label="Buscar nos cards" placeholder="Buscar…" value={busca} onChange={(e) => setBusca(e.target.value)} className={cx(campoCompacto, 'min-w-0 flex-[1_1_160px] celular:w-full celular:flex-none')} />
          </div>
        </div>
        {status === 'rascunho' && !!cards?.length && (
          <div className="flex items-center justify-between gap-3 border-b border-bd bg-sf2 px-3.5 py-2.5">
            <span className="text-[13px] text-mu">Confira a fonte e o gabarito de cada card (menu … → Editar) antes de validar.</span>
            <Botao tamanho="sm" onClick={validarTodos}>
              Validar os {cards.length}
            </Botao>
          </div>
        )}
        {foraDaFila && <p className="m-0 border-b border-bd bg-sf2 px-3.5 py-2.5 text-[13px] text-mu">Errado e Desatualizado voltam como card novo depois de corrigidos.</p>}
        {visiveis?.length === 0 && (
          <p className="m-0 px-3.5 py-5 text-sm text-mu">
            {status === 'rascunho' ? 'Nenhum rascunho. Os cards criados pela IA (Fase 5) ficam aqui até você validar.' : 'Nenhum card aqui.'}
          </p>
        )}
        {visiveis?.slice(0, LIMITE).map((c) => (
          <div key={c.id} className="flex items-center gap-3 border-b border-bd px-3.5 py-2.5">
            <span className={cx('num w-[34px] flex-none rounded py-0.5 text-center text-[11px] font-bold', c.tipo === 'cebraspe' ? 'bg-fed-bg text-fed-tx' : 'bg-neutro-bg text-tx')}>
              {c.tipo === 'cebraspe' ? 'C/E' : c.tipo === 'multipla_escolha' ? 'M/E' : 'P/R'}
            </span>
            {c.status === 'rascunho' && c.gabarito && <span className="num w-[18px] flex-none text-center text-xs font-bold text-gold-tx toque:w-auto" title={`Gabarito: ${c.gabarito === 'C' ? 'Certo' : 'Errado'}`}><span className="hidden toque:inline">gab. </span>{c.gabarito}</span>}
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold toque:whitespace-normal" title={c.frente}>
                {c.frente || 'Card só com imagem'}
              </span>
              <span className="truncate text-xs text-mu toque:whitespace-normal">
                {c.disciplina} · {c.assunto ?? (c.origem ? c.origem.split(/[\\/]/).at(-1) : c.criadoPor === 'ia' ? 'criado pela IA' : 'manual')}
              </span>
              {foraDaFila && c.saida && (
                <span className="flex flex-wrap items-baseline gap-1.5 text-xs">
                  <span className="rounded bg-neutro-bg px-1.5 py-0.5 font-semibold">{MOTIVOS.find((m) => m.v === c.saida!.motivo)!.nome}</span>
                  {c.saida.nota && <span className="text-mu [overflow-wrap:anywhere]">Sua anotação: {c.saida.nota}</span>}
                </span>
              )}
            </div>
            <span className="num w-[64px] text-right text-xs text-mu">{vencimento(c)}</span>
            <Menu card={c} mudar={mudou} editar={() => setEditando(c)} tirar={comBaralho ? () => setTirando(c) : undefined} corrigir={comBaralho ? () => setCorrigindo(c) : undefined} />
          </div>
        ))}
        <p className="m-0 px-3.5 py-2.5 text-xs text-mu">
          {visiveis && visiveis.length > LIMITE ? `Mostrando ${LIMITE} de ${visiveis.length}: use a busca ou o filtro. ` : ''}C/E = Certo ou Errado{bancaDoCertoOuErrado(atual) ? ` (${bancaDoCertoOuErrado(atual)})` : ''} · P/R = pergunta e resposta{comBaralho ? ' · M/E = múltipla escolha' : ''}
        </p>
      </Cartao>

      <aside className="flex flex-col gap-3.5">
        {recursos().baralhoAnki && <ListaDeBaralhos aoMudar={mudou} />}
        <Cartao aria-label="Importação" className="flex flex-col gap-2.5 px-[18px] py-4">
          <h2 className="m-0 font-titulo text-[15px] font-bold">{dePastas ? 'Importar CSVs' : 'Importar flashcards'}</h2>
          <Botao variante="primario" disabled={importando} onClick={importar} className="w-full">
            {importando ? 'Importando…' : dePastas ? 'Importar' : 'Escolher arquivos'}
          </Botao>
          {dePastas ? (
            <span className={cx('num text-[11px] break-all text-mu', !pasta && 'font-sans text-[13px]')}>{pasta ?? 'Escolha a pasta de materiais em Configurações.'}</span>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-xs text-mu">
                Matéria dos arquivos CSV
                <select value={materiaDosCsv} onChange={(e) => setMateriaDosCsv(e.target.value)} className={campoCompacto}>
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

      {tirando && (
        <TirarDaFila
          onFechar={() => setTirando(null)}
          onTirar={(s) =>
            pf('arenaTirar', tirando.id, s)
              .then(() => (setTirando(null), mudou()))
              .catch((e: Error) => avisar('erro', e.message))
          }
        />
      )}
      {corrigindo && <Corrigir card={corrigindo} onFechar={() => setCorrigindo(null)} onSalvo={() => (setCorrigindo(null), mudou())} />}

      {editando && (
        <Modal titulo="Editar card" onFechar={() => setEditando(null)}>
          <FormCard card={editando} onSalvo={() => (setEditando(null), mudou())} />
        </Modal>
      )}
    </div>
  )
}
