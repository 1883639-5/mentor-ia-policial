// Matérias extras (desenho de 2026-12-26, seções 4 e 5) — a janela Adicionar matérias. Prévia aprovada em
// docs/design/previas/materias-extras.
import { LIMITES_EXTRAS } from '@pf/core-engine'
import { useEffect, useRef, useState } from 'react'
import type { CatalogoVisao } from '../../../../shared/canais'
import { pf } from '../../api'
import { useEstado } from '../../estado'
import { usePerfis } from '../../perfil'
import { SeletorNivel } from '../../telas/Onboarding'
import { Modal } from '../modal'
import { Botao, campoBase, campoCompacto, cx } from '../ui'
import { buscarMaterias, type Fontes, type LinhaDaBusca } from './contas'

/** O que a pessoa marcou; `fonte`: o concurso de onde copiar os assuntos, '' = sem assuntos. */
type Marcada = { nivel: number; fonte: string; fontes: Fontes; digitada: boolean }

const rotulo = 'flex flex-col gap-1 text-xs font-semibold text-mu'

export function AdicionarMaterias({ onFechar, onAdicionadas }: { onFechar(): void; onAdicionadas(ids: string[]): void }) {
  const { disciplinas } = useEstado()
  const { atual } = usePerfis()
  const [catalogo, setCatalogo] = useState<CatalogoVisao | null>(null)
  const [busca, setBusca] = useState('')
  const [marcadas, setMarcadas] = useState<ReadonlyMap<string, Marcada>>(new Map())
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const lista = useRef<HTMLDivElement>(null)

  useEffect(() => {
    void pf('catalogoLer')
      .then(setCatalogo)
      .catch((e: Error) => setErro(e.message))
  }, [])

  const extras = disciplinas.filter((d) => d.extra).map((d) => d.nome)
  const digitadas = [...marcadas].filter(([, m]) => m.digitada).map(([nome]) => nome)
  const edital = disciplinas.filter((d) => !d.extra).map((d) => d.nome)
  const achados = buscarMaterias(catalogo ?? [], busca, extras, digitadas, edital)
  const n = marcadas.size

  const marcar = (nome: string, m: Marcada | null) =>
    setMarcadas((atuais) => {
      const novas = new Map(atuais)
      if (m) novas.set(nome, m)
      else novas.delete(nome)
      return novas
    })
  const acrescentarDigitada = (nome: string) => {
    marcar(nome, { nivel: 1, fonte: '', fontes: [], digitada: true })
    setBusca('')
    lista.current?.scrollTo(0, 0)
    campo.current?.focus()
  }
  const confirmar = () => {
    setEnviando(true)
    setErro(null)
    pf(
      'extrasAcrescentar',
      [...marcadas].map(([nome, m]) => ({ nome, nivel: m.nivel, fonte: m.fonte || null }))
    )
      .then(onAdicionadas)
      .catch((e: Error) => (setErro(e.message), setEnviando(false)))
  }

  const linha = ({ nome, fora, fontes }: LinhaDaBusca) => {
    const m = fora ? undefined : marcadas.get(nome)
    return (
      <div key={nome} className="border-t border-bd">
        <label className={cx('flex items-center gap-3 px-3 py-2', fora ? 'text-mu' : 'cursor-pointer hover:bg-hv', m && 'bg-hv')}>
          <input
            type="checkbox"
            checked={!!m}
            disabled={!!fora}
            onChange={(e) => {
              marcar(nome, e.target.checked ? { nivel: 1, fonte: '', fontes, digitada: false } : null)
              // a digitada sai da lista ao ser desmarcada: o foco não pode ficar no que sumiu
              if (!e.target.checked && m?.digitada) campo.current?.focus()
            }}
            className="h-[17px] w-[17px] flex-none accent-[var(--gold)]"
          />
          <span className="min-w-0 flex-1 text-sm font-medium break-words">{nome}</span>
          {fora ? <span className="text-right text-xs">{fora}</span> : fontes.length > 0 && <span className="text-right text-xs text-mu">com assuntos prontos</span>}
        </label>
        {m && (
          <div className="flex flex-wrap gap-x-6 gap-y-3 bg-hv pt-1 pr-3 pb-3.5 pl-[41px] celular:pl-3">
            <label className={cx(rotulo, 'celular:w-full')}>
              Assuntos
              <select aria-label={`Assuntos de ${nome}`} value={m.fonte} onChange={(e) => marcar(nome, { ...m, fonte: e.target.value })} className={cx(campoCompacto, 'min-w-[200px] font-medium')}>
                <option value="">Sem assuntos</option>
                {m.fontes.map((f) => (
                  <option key={f.perfil} value={f.perfil}>
                    {f.sigla} ({f.assuntos} {f.assuntos === 1 ? 'assunto' : 'assuntos'})
                  </option>
                ))}
              </select>
            </label>
            <div className={rotulo}>
              Seu nível
              <SeletorNivel nome={nome} valor={m.nivel} onChange={(nivel) => marcar(nome, { ...m, nivel })} />
            </div>
          </div>
        )}
      </div>
    )
  }
  const grupo = (nome: string, materias: LinhaDaBusca[]) => (
    <div key={nome} role="group" aria-label={nome} className="border-t border-bd first:border-t-0">
      <div aria-hidden className="sticky top-0 bg-sf2 px-3 py-1.5 text-xs font-bold text-mu">
        {nome}
      </div>
      {materias.map(linha)}
    </div>
  )

  return (
    <Modal titulo="Adicionar matérias" onFechar={() => !enviando && onFechar()} largura={660}>
      <p className="m-0 text-[13px] leading-normal text-mu">Matérias de outro concurso, para estudar junto com a {atual.sigla}. Os assuntos são opcionais, e você pode digitar os seus depois, em Edital.</p>
      <label className={rotulo}>
        Buscar ou digitar o nome
        <input ref={campo} type="text" autoComplete="off" maxLength={LIMITES_EXTRAS.nome} value={busca} onChange={(e) => setBusca(e.target.value)} className={cx(campoBase, 'font-medium')} />
      </label>
      <div ref={lista} className="h-[380px] shrink-0 overflow-y-auto rounded-lg border border-bd">
        {!catalogo && !erro && <p className="m-0 px-3.5 py-4 text-[13px] text-mu">Carregando…</p>}
        {achados.digitadas.length > 0 && grupo('Digitadas por você', achados.digitadas)}
        {achados.areas.map((a) => grupo(a.nome, a.materias))}
        {catalogo && achados.noEdital && <p className="m-0 border-t border-bd px-3.5 py-4 text-[13px] text-mu first:border-t-0">{achados.noEdital} já está no seu edital.</p>}
        {catalogo && achados.oferecer && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-bd px-3.5 py-4 text-[13px] text-mu first:border-t-0">
            {achados.areas.length ? 'Não é nenhuma destas?' : 'Nenhuma matéria do catálogo com esse nome.'}
            <Botao tamanho="sm" onClick={() => acrescentarDigitada(achados.oferecer!)} className="h-auto min-h-8 max-w-full py-1 text-left break-words whitespace-normal normal-case! toque:min-h-11">
              Adicionar “{achados.oferecer}”
            </Botao>
          </div>
        )}
      </div>
      {erro && (
        <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
          {erro}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span role="status" className="num text-[13px] text-mu">
          {n ? `${n} ${n === 1 ? 'matéria escolhida' : 'matérias escolhidas'}` : 'Nenhuma escolhida'}
        </span>
        <div className="ml-auto flex gap-2 celular:w-full celular:*:flex-1">
          <Botao onClick={onFechar} disabled={enviando}>
            Cancelar
          </Botao>
          <Botao variante="primario" onClick={confirmar} disabled={!n || enviando}>
            {enviando ? 'Adicionando…' : 'Adicionar'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
