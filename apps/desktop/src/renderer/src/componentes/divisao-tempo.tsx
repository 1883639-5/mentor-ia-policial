// SPEC 6.16 e 6.17 — quanto cada matéria ocupa no planejamento, editável em %, sessões, horas ou blocos. Prévia aprovada
// em docs/design/previas/porcentagem.
import type { Partes } from '@pf/core-engine'
import { useState } from 'react'
import { andar, mudar, percentuais, pode, sessoesDe, somaNaUnidade, unidadeSalva, unidadesDe, type Conta, type Unidade } from '../divisao-tempo'
import { duracaoCurta, horas } from '../formato'
import { chaveLocal } from '../recursos'
import { Botao, cx } from './ui'

const NOME_DA_UNIDADE: Record<Unidade, string> = { pct: '%', sessoes: 'Sessões', horas: 'Horas', blocos: 'Blocos' }
/** O nome do campo para o leitor de tela, antes de "de <matéria>". */
const ROTULO_DO_CAMPO: Record<Unidade, string> = { pct: 'Porcentagem', sessoes: 'Sessões', horas: 'Tempo', blocos: 'Blocos' }

const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

const chaveUnidade = (modo: Conta['modo']) => chaveLocal(`pf.divisao-unidade.${modo}`)

function lerUnidade(modo: Conta['modo']): Unidade {
  try {
    return unidadeSalva(modo, localStorage.getItem(chaveUnidade(modo)))
  } catch {
    return 'pct' // sem armazenamento: só não lembra
  }
}

/** Campo com − e +. O digitado é um rascunho: vale ao sair ou com Enter; Esc desfaz. */
function CampoPasso({ rotulo, nome, texto, teclado, descer, subir, onValor, onPasso }: {
  rotulo: string
  nome: string
  texto: string
  teclado: 'decimal' | 'numeric' | 'text'
  descer: boolean
  subir: boolean
  onValor(t: string): void
  onPasso(sentido: 1 | -1): void
}) {
  const [rascunho, setRascunho] = useState<string | null>(null)
  const valer = () => {
    if (rascunho === null) return
    setRascunho(null)
    if (rascunho !== texto) onValor(rascunho)
  }
  // aria-disabled, não disabled: o foco fica no botão quando ele chega ao limite, sem escapar da janela
  const botao = (sentido: 1 | -1, ligado: boolean) => (
    <button
      type="button"
      aria-label={`${sentido > 0 ? 'Aumentar' : 'Diminuir'} ${nome}`}
      aria-disabled={!ligado}
      onClick={() => ligado && onPasso(sentido)}
      className="min-h-8 w-8 cursor-pointer border-0 bg-transparent text-[17px] leading-none font-semibold text-tx hover:bg-hv aria-disabled:cursor-not-allowed aria-disabled:text-mu aria-disabled:opacity-55 aria-disabled:hover:bg-transparent celular:w-11"
    >
      {sentido > 0 ? '+' : '−'}
    </button>
  )
  return (
    <span className="inline-flex items-stretch rounded border border-bd2 bg-sf2">
      {botao(-1, descer)}
      <input
        type="text"
        inputMode={teclado}
        aria-label={rotulo}
        value={rascunho ?? texto}
        onChange={(e) => setRascunho(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={valer}
        onKeyDown={(e) => {
          if (e.key === 'Enter') valer() // com Ctrl, o evento segue para a janela, que cria o planejamento
          else if (e.key === 'Escape' && rascunho !== null) (e.stopPropagation(), setRascunho(null))
        }}
        className="num w-[62px] border-0 border-x border-bd2 bg-transparent p-0 text-center text-[13px] font-bold text-tx celular:w-[70px]"
      />
      {botao(1, subir)}
    </span>
  )
}

/** `nota`: uma observação sobre o resultado, logo abaixo da tabela. */
export function DivisaoTempo({ conta, partes, onMudar, onRecalcular, nota }: { conta: Conta; partes: Partes; onMudar(p: Partes): void; onRecalcular(): void; nota?: string | null }) {
  const [unidade, setUnidade] = useState<Unidade>(() => lerUnidade(conta.modo))
  const [aviso, setAviso] = useState<string | null>(null)
  const pcts = percentuais(conta, partes)
  const passos = (id: string) => partes.valores[id] ?? 0

  const escolher = (u: Unidade) => {
    setUnidade(u)
    setAviso(null)
    try {
      localStorage.setItem(chaveUnidade(conta.modo), u)
    } catch {
      /* sem armazenamento: só não lembra */
    }
  }

  const tamanho = duracaoCurta(conta.blocoMin)
  const TITULO: Record<Unidade, string> = { pct: '%', sessoes: `Sessões de até ${tamanho}`, horas: 'Tempo por volta', blocos: `Blocos de ${tamanho}` }
  const celula = (u: Unidade, id: string) =>
    u === 'pct' ? `${pcts[id]}%` : u === 'sessoes' ? contar(sessoesDe(passos(id), conta.blocoMin), 'sessão', 'sessões') : u === 'horas' ? horas(passos(id) * 30) : contar(passos(id), 'bloco', 'blocos')
  // com extra no plano, o rodapé diz quanto ficou para cada grupo
  const grupos = conta.linhas.some((l) => l.extra) ? [{ nome: 'Edital', linhas: conta.linhas.filter((l) => !l.extra) }, { nome: 'Extras', linhas: conta.linhas.filter((l) => l.extra) }] : []
  const noCampo = (id: string) => (unidade === 'pct' ? `${pcts[id]}%` : unidade === 'sessoes' ? String(sessoesDe(passos(id), conta.blocoMin)) : unidade === 'horas' ? horas(passos(id) * 30) : String(passos(id)))

  const colunas = unidadesDe(conta.modo)
  // no celular cada matéria vira uma grade: o nome em cima; o campo e as outras medidas embaixo
  const linha = 'celular:grid celular:grid-cols-[auto_1fr_auto] celular:items-center celular:gap-x-3.5 celular:gap-y-1.5 celular:px-3 celular:py-2.5'
  const medida = 'num border-t border-bd px-3 py-1.5 celular:block celular:border-0 celular:p-0 celular:last:text-right'

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 celular:w-full">
          <span className="text-xs text-mu">Editar em</span>
          <div role="group" aria-label="Editar em" className="flex w-fit overflow-hidden rounded-md border border-bd celular:flex-1">
            {colunas.map((u) => (
              <button
                key={u}
                type="button"
                aria-pressed={u === unidade}
                aria-label={u === 'pct' ? '% porcentagem' : undefined}
                onClick={() => escolher(u)}
                className={cx('h-[34px] cursor-pointer border-0 px-3.5 text-[13px] font-semibold toque:h-11 celular:flex-1', u === unidade ? 'bg-gold text-sobre-gold' : 'bg-transparent text-tx hover:bg-hv')}
              >
                {NOME_DA_UNIDADE[u]}
              </button>
            ))}
          </div>
        </div>
        {partes.ajustadas.length > 0 && (
          <Botao
            tamanho="sm"
            onClick={() => {
              setAviso(null)
              onRecalcular()
            }}
          >
            Recalcular
          </Botao>
        )}
      </div>

      <div className="rounded-lg border border-bd">
        <table role="table" aria-label="Tempo de cada matéria" className="w-full border-collapse text-[13px] celular:block">
          <thead role="rowgroup" className="celular:hidden">
            <tr role="row" className="bg-sf2 text-left text-xs text-mu">
              <th role="columnheader" scope="col" className="px-3 py-2 font-semibold">
                Matéria
              </th>
              {colunas.map((u) => (
                <th role="columnheader" scope="col" key={u} className="w-[150px] px-3 py-2 font-semibold">
                  {TITULO[u]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody role="rowgroup" className="celular:block">
            {conta.linhas.map((l) => {
              const { descer, subir } = pode(conta, partes, l.id, unidade)
              return (
                <tr role="row" key={l.id} className={cx('h-12 celular:h-auto celular:border-t celular:border-bd celular:first:border-t-0', linha)}>
                  <th role="rowheader" scope="row" className="border-t border-bd px-3 py-1.5 text-left font-medium celular:order-first celular:col-span-full celular:border-0 celular:p-0 celular:text-sm celular:font-semibold">
                    {l.nome}
                    {l.extra && <span className="ml-1.5 inline-block rounded-sm border border-bd2 px-[7px] align-[1px] text-[11px] leading-normal font-semibold text-mu">extra</span>}
                    {partes.ajustadas.includes(l.id) && <small className="block text-xs font-normal text-gold-tx celular:ml-2 celular:inline">ajustada por você</small>}
                  </th>
                  {colunas.map((u) => (
                    <td role="cell" key={u} className={cx(medida, u === unidade && 'celular:-order-1')}>
                      {u === unidade ? (
                        <CampoPasso
                          rotulo={`${ROTULO_DO_CAMPO[u]} de ${l.nome}`}
                          nome={l.nome}
                          texto={noCampo(l.id)}
                          teclado={u === 'pct' ? 'decimal' : u === 'horas' ? 'text' : 'numeric'}
                          descer={descer}
                          subir={subir}
                          onValor={(t) => {
                            const r = mudar(conta, partes, l.id, u, t)
                            setAviso(r.aviso)
                            if (r.partes !== partes) onMudar(r.partes)
                          }}
                          onPasso={(sentido) => {
                            setAviso(null)
                            onMudar(andar(conta, partes, l.id, u, sentido))
                          }}
                        />
                      ) : (
                        celula(u, l.id)
                      )}
                    </td>
                  ))}
                </tr>
              )
            })}
          </tbody>
          <tfoot role="rowgroup" className="celular:block">
            <tr role="row" className={cx('h-10 bg-sf2 font-bold celular:h-auto celular:border-t celular:border-bd', linha)}>
              <th role="rowheader" scope="row" className="border-t border-bd px-3 py-2 text-left celular:col-span-full celular:border-0 celular:p-0">
                Total
              </th>
              {colunas.map((u) => (
                <td role="cell" key={u} className={medida}>
                  {somaNaUnidade(conta, partes, u)}
                </td>
              ))}
            </tr>
            {grupos.map((g) => (
              <tr role="row" key={g.nome} className={cx('h-10 bg-sf2 text-mu celular:h-auto celular:border-t celular:border-bd', linha)}>
                <th role="rowheader" scope="row" className="border-t border-bd px-3 py-2 text-left font-medium celular:col-span-full celular:border-0 celular:p-0">
                  {g.nome}
                </th>
                {colunas.map((u) => (
                  <td role="cell" key={u} className={medida}>
                    {somaNaUnidade(conta, partes, u, g.linhas)}
                  </td>
                ))}
              </tr>
            ))}
          </tfoot>
        </table>
      </div>

      {nota && <p className="num m-0 text-[13px] leading-normal text-mu">{nota}</p>}

      {/* sempre presente, para a tela não pular quando o aviso aparece */}
      <p role="status" className="m-0 min-h-5 text-[13px] font-medium text-gold-tx">
        {aviso}
      </p>
    </div>
  )
}
