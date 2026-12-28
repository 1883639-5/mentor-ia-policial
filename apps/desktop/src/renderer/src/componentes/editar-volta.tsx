// SPEC 6.17 — "Editar volta": a pessoa põe as sessões que faltam na ordem dela. Nada vale antes de Salvar.
import { ChevronDown, ChevronUp, GripVertical, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { CicloVisao } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { useFormato } from '../formato-tela'
import { horas } from '../formato'
import { edicaoDaVolta, mudarDeLugar, pendentesDaVolta } from '../volta-edicao'
import { Modal } from './modal'
import { Botao, campoBase, cx, lerInteiro } from './ui'

type Linha = { chave: string; ids: string[]; disciplinaId: string; minutos: number; feitoMin: number; topico: string | null }
const linhasDe = (c: CicloVisao): Linha[] => pendentesDaVolta(c).map((s) => ({ chave: s.ids[0]!, ids: s.ids, disciplinaId: s.disciplinaId, minutos: s.minutos, feitoMin: s.feitoMin, topico: s.topico }))

export function EditarVolta({ c: inicial, onFechar, onSalvo }: { c: CicloVisao; onFechar(): void; onSalvo(): void }) {
  const { disciplinas, avisar, recarregar } = useEstado()
  const computador = useFormato() === 'computador'
  const [c, setC] = useState(inicial)
  const [linhas, setLinhas] = useState(() => linhasDe(inicial))
  const [repetir, setRepetir] = useState(inicial.ordemGuardada !== 'desligada')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [arrastada, setArrastada] = useState<string | null>(null)
  const [sobre, setSobre] = useState<string | null>(null)
  const novas = useRef(0)

  const feitas = c.sessoes.filter((s) => s.feita)
  const nomeDe = (id: string) => disciplinas.find((d) => d.id === id)?.nome ?? c.sessoes.find((s) => s.disciplinaId === id)?.disciplina ?? ''
  const total = [...feitas, ...linhas].reduce((a, s) => a + s.minutos, 0)
  const invalida = linhas.some((l) => l.minutos < 5 || l.minutos > 1440 || l.minutos < l.feitoMin)
  const mudar = (chave: string, m: Partial<Linha>) => setLinhas((ls) => ls.map((l) => (l.chave === chave ? { ...l, ...m } : l)))

  const adicionar = () => {
    const disciplinaId = linhas.at(-1)?.disciplinaId ?? c.resumo[0]?.disciplinaId ?? disciplinas[0]!.id
    setLinhas((ls) => [...ls, { chave: `nova-${++novas.current}`, ids: [], disciplinaId, minutos: c.blocoMin, feitoMin: 0, topico: null }])
  }

  const salvar = () => {
    if (salvando || invalida) return
    setSalvando(true)
    setErro(null)
    void pf('voltaSalvar', edicaoDaVolta(c, linhas, repetir))
      .then(async (r) => {
        if (r.ok) {
          avisar('ok', r.voltaFechada ? 'Volta encerrada. A próxima já começou.' : 'Volta salva.')
          void recarregar()
          return onSalvo()
        }
        // a volta mudou com a janela aberta: mostra como ela está agora
        const nova = (await pf('semanaLer')).ciclo
        if (!nova) return onSalvo()
        setC(nova)
        setLinhas(linhasDe(nova))
        setErro(`${r.mensagem.split('.')[0]}. Esta é a volta como está agora.`)
        setSalvando(false)
      })
      .catch((e: Error) => (setErro(e.message), setSalvando(false)))
  }

  return (
    <Modal titulo={`Editar volta ${c.volta}`} onFechar={onFechar} largura={640} focoNaCaixa>
      <div className="flex flex-col gap-3.5">
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0" aria-label="Sessões da volta">
          {feitas.map((s, i) => (
            <li key={s.ids[0]} className="flex items-center gap-2 rounded border border-bd px-2 py-2 text-sm text-mu">
              <span className="num w-6 flex-none text-right font-bold">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{s.disciplina}</span>
              <span className="num whitespace-nowrap text-ok-tx">✓ {horas(s.feitoMin || s.minutos)}</span>
            </li>
          ))}
          {linhas.map((l, i) => {
            const nome = nomeDe(l.disciplinaId)
            const numero = feitas.length + i + 1
            const comEstudo = l.feitoMin > 0
            const fora = l.minutos < 5 || l.minutos > 1440 || l.minutos < l.feitoMin
            return (
              <li
                key={l.chave}
                draggable={computador && arrastada === l.chave}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', l.chave)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => (setArrastada(null), setSobre(null))}
                onDragOver={(e) => {
                  if (!arrastada) return
                  e.preventDefault()
                  if (sobre !== l.chave) setSobre(l.chave)
                }}
                onDrop={(e) => {
                  e.preventDefault()
                  setLinhas((ls) => mudarDeLugar(ls, ls.findIndex((x) => x.chave === arrastada), i))
                  setArrastada(null)
                  setSobre(null)
                }}
                className={cx('flex flex-wrap items-center gap-2 rounded border bg-sf2 px-2 py-[7px]', sobre === l.chave ? 'border-gold ring-1 ring-gold' : i === 0 ? 'border-gold' : 'border-bd', arrastada === l.chave && 'opacity-60')}
              >
                {computador && (
                  // só a alça arrasta: nos campos, arrastar seleciona o texto
                  <span onMouseDown={() => setArrastada(l.chave)} onMouseUp={() => setArrastada(null)} className="flex flex-none cursor-grab text-mu" aria-hidden>
                    <GripVertical size={18} />
                  </span>
                )}
                <span className="num w-6 flex-none text-right text-sm font-bold text-mu">{numero}</span>
                <select
                  aria-label={`Matéria da sessão ${numero}`}
                  value={l.disciplinaId}
                  disabled={comEstudo}
                  title={comEstudo ? 'Já tem estudo registrado: desfaça o registro para trocar a matéria.' : undefined}
                  onChange={(e) => mudar(l.chave, { disciplinaId: e.target.value, topico: null })}
                  className={cx(campoBase, 'min-w-0 flex-[1_1_150px] disabled:opacity-70')}
                >
                  {!disciplinas.some((d) => d.id === l.disciplinaId) && <option value={l.disciplinaId}>{nome}</option>}
                  {disciplinas.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nome}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={Math.max(5, l.feitoMin)}
                  max={1440}
                  step={5}
                  aria-label={`Minutos da sessão ${numero}`}
                  aria-invalid={fora}
                  value={l.minutos || ''}
                  onChange={(e) => mudar(l.chave, { minutos: lerInteiro(e.target.value) })}
                  className={cx(campoBase, 'num w-[76px]', fora && 'border-al')}
                />
                <span className="flex gap-1 celular:w-full celular:justify-end">
                  <Botao className="w-[38px] px-0! toque:w-11" aria-label={`Subir ${nome}, sessão ${numero}`} disabled={i === 0} onClick={() => setLinhas((ls) => mudarDeLugar(ls, i, i - 1))}>
                    <ChevronUp size={15} aria-hidden />
                  </Botao>
                  <Botao className="w-[38px] px-0! toque:w-11" aria-label={`Descer ${nome}, sessão ${numero}`} disabled={i === linhas.length - 1} onClick={() => setLinhas((ls) => mudarDeLugar(ls, i, i + 1))}>
                    <ChevronDown size={15} aria-hidden />
                  </Botao>
                  <Botao
                    variante="perigo"
                    className="w-[38px] px-0! toque:w-11"
                    aria-label={`Excluir ${nome}, sessão ${numero}`}
                    disabled={comEstudo}
                    title={comEstudo ? 'Já tem estudo registrado: desfaça o registro para excluir.' : undefined}
                    onClick={() => setLinhas((ls) => ls.filter((x) => x.chave !== l.chave))}
                  >
                    <Trash2 size={15} aria-hidden />
                  </Botao>
                </span>
                {(l.topico || comEstudo) && (
                  <small className="w-full truncate pl-8 text-xs text-mu">{[l.topico, comEstudo ? `${l.feitoMin} de ${l.minutos} min feitos` : null].filter(Boolean).join(' · ')}</small>
                )}
              </li>
            )
          })}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <Botao onClick={adicionar} className="celular:w-full">
            <Plus size={15} aria-hidden /> Adicionar estudo
          </Botao>
          <span className="num text-[13px] text-mu" aria-live="polite">
            {feitas.length + linhas.length} {feitas.length + linhas.length === 1 ? 'sessão' : 'sessões'} · {horas(total)}
          </span>
        </div>
        {linhas.length === 0 ? (
          <p className="m-0 text-[13px] leading-snug text-mu">Sem nenhuma sessão por fazer, esta volta termina e a próxima começa.</p>
        ) : (
          <label className="flex cursor-pointer items-start gap-2.5 text-sm">
            <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} className="mt-0.5 h-4 w-4 flex-none accent-[var(--gold)]" />
            <span className="flex flex-col gap-0.5">
              Usar esta ordem nas próximas voltas
              <small className="text-xs text-mu">Desmarcado, a próxima volta sai na ordem do Mentor.</small>
            </span>
          </label>
        )}
        {invalida && <p className="m-0 text-[13px] text-al-tx">Cada sessão vai de 5 min a 24h, e não menos que o já estudado nela.</p>}
        {erro && (
          <p role="alert" className="m-0 rounded-md border border-al bg-al-bg px-3 py-2 text-[13px] text-al-tx">
            {erro}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2 celular:[&>button]:flex-1">
          <Botao onClick={onFechar}>Cancelar</Botao>
          <Botao variante="primario" onClick={salvar} disabled={salvando || invalida}>
            {linhas.length === 0 ? 'Salvar e começar a próxima volta' : 'Salvar'}
          </Botao>
        </div>
      </div>
    </Modal>
  )
}
