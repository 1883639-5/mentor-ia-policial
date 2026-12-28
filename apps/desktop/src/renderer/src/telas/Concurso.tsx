// SPEC 6.22 — página Concurso (prévia p3-concurso): a prova, o peso de cada matéria e o que mais cai, com a fonte de cada dado.
// Vem do perfil aberto (perfil.json, edital.json e concurso.json) e do dossiê importado (6.26); sem edital, mostra só o que o perfil tem.
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { ResumoConcurso } from '@pf/core-engine'
import { pf } from '../api'
import { useEditalDaPessoa } from '../componentes/edital-da-pessoa/lido'
import { itensDoBloco, questoesDaMateria } from '../componentes/edital-da-pessoa/textos'
import { ImportarDossie, RetirarDossie } from '../componentes/importar-dossie'
import { Botao, Cartao, Titulo, cx } from '../componentes/ui'
import { useEstado } from '../estado'
import { usePerfis } from '../perfil'
import { recursos } from '../recursos'

/** Quantos temas de cada matéria aparecem em "O que mais cai"; o detalhe completo fica em Edital. */
const TEMAS_VISIVEIS = 3

function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string | null }) {
  return (
    <Cartao className="flex flex-col gap-0.5 px-[15px] py-[13px]">
      <span className="text-xs text-mu">{rotulo}</span>
      <span className="num font-titulo text-xl font-bold">{valor}</span>
      {detalhe && <span className="text-xs text-mu">{detalhe}</span>}
    </Cartao>
  )
}

function Fonte({ children }: { children: ReactNode }) {
  return <small className="block text-[11.5px] text-mu">{children}</small>
}

function PesoNaProva({ r }: { r: ResumoConcurso }) {
  const { daPessoa } = usePerfis().atual
  const lido = useEditalDaPessoa()
  // no edital da pessoa, só o que ele informa aparece como número dele; o calculado diz que é do plano
  const doBloco = (b: { id: string; itens: number }) => (daPessoa ? lido && itensDoBloco(lido, b.id) : b.itens)
  const daMateria = (m: { id: string; itens: number }) => {
    if (!daPessoa) return m.itens
    const q = lido && questoesDaMateria(lido, m.id)
    return q && (q.valor ?? <span className="text-xs font-normal text-mu">{r.prova ? q.nota : 'não informado'}</span>)
  }
  return (
    <Cartao className="flex min-w-0 flex-col gap-2.5 px-[17px] py-[15px]">
      <h2 className="m-0 font-titulo text-base font-bold">Peso na prova</h2>
      {r.blocos.map((b) => (
        <div key={b.id} className="flex flex-col gap-2">
          <h3 className="num m-0 mt-1 text-[10.5px] font-medium uppercase text-mu">
            Bloco {b.id}
            {doBloco(b) !== null && ` · ${doBloco(b)} ${r.prova?.rotulo ?? 'itens'}`}
          </h3>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {b.materias.map((m) => (
              <li key={m.id} className={cx('grid items-center gap-2.5 text-[13px]', daPessoa ? 'grid-cols-[minmax(90px,1.3fr)_minmax(40px,1fr)_104px]' : 'grid-cols-[minmax(110px,190px)_1fr_34px]')}>
                <span>{m.nome}</span>
                <div aria-hidden="true" className="h-2 overflow-hidden rounded bg-neutro-bg">
                  <i className="block h-full rounded bg-fed" style={{ width: `${Math.round(m.largura * 100)}%` }} />
                </div>
                <span className="num text-right font-semibold">{daMateria(m)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {r.notaDoPeso && <p className="m-0 text-[11.5px] text-mu">{r.notaDoPeso}</p>}
    </Cartao>
  )
}

function OQueMaisCai({ r, aoMudar }: { r: ResumoConcurso; aoMudar(): void }) {
  const { navegar } = useEstado()
  const [janela, setJanela] = useState<'importar' | 'retirar' | null>(null)
  const fechar = () => setJanela(null)
  const terminar = () => (fechar(), aoMudar())
  return (
    <Cartao className="flex min-w-0 flex-col gap-2.5 px-[17px] py-[15px]">
      <h2 className="m-0 font-titulo text-base font-bold">O que mais cai</h2>
      {r.incidencias.length > 0 && <p className="m-0 -mt-1 text-[12.5px] text-mu">Temas com mais tópicos de incidência alta no dossiê importado. O detalhe e o ajuste ficam em Edital.</p>}
      {r.incidencias.length === 0 && r.dossie && <p className="m-0 text-[13px] text-mu">Nenhum tópico tem incidência alta no dossiê importado. O detalhe e o ajuste ficam em Edital.</p>}
      {r.incidencias.length === 0 && !r.dossie && (
        <>
          <p className="m-0 text-sm">Nenhum dossiê neste concurso.</p>
          <p className="m-0 text-[13px] text-mu">Sem ele, todos os tópicos contam como incidência média, a não ser os que você ajustar em Edital.</p>
        </>
      )}
      {r.incidencias.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0">
          {r.incidencias.map((i) => {
            const vistos = i.temas.slice(0, TEMAS_VISIVEIS)
            const fontes = [...new Set(vistos.map((t) => t.fonte).filter((f): f is string => f !== null))]
            const resto = i.temas.length - vistos.length
            return (
              <li key={i.id} className="grid grid-cols-[minmax(96px,130px)_1fr] gap-2.5 border-t border-bd py-1.5 text-[13px]">
                <b>{i.nome}</b>
                <span>
                  {vistos.map((t) => t.tema).join(' · ')}
                  {resto > 0 && <span className="text-mu"> · +{resto} {resto === 1 ? 'tema' : 'temas'}</span>}
                  {fontes.length > 0 && <Fonte>{fontes.join(' · ')}</Fonte>}
                </span>
              </li>
            )
          })}
        </ul>
      )}
      {r.incidencias.length > 0 && r.semIncidencia.length > 0 && <p className="m-0 border-t border-bd pt-2 text-[12.5px] text-mu">Sem incidência alta no dossiê: {r.semIncidencia.join(', ')}.</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {recursos().importarDossie && !r.dossie && (
          <Botao tamanho="sm" variante="primario" onClick={() => setJanela('importar')}>
            Importar dossiê
          </Botao>
        )}
        <Botao tamanho="sm" onClick={() => navegar('edital')}>
          Abrir o Edital
        </Botao>
        {recursos().importarDossie && r.dossie && (
          <>
            <Botao tamanho="sm" onClick={() => setJanela('importar')}>
              Trocar dossiê
            </Botao>
            <Botao tamanho="sm" variante="perigo" onClick={() => setJanela('retirar')}>
              Retirar dossiê
            </Botao>
          </>
        )}
      </div>
      {janela === 'importar' && <ImportarDossie aoTerminar={terminar} aoFechar={fechar} />}
      {janela === 'retirar' && <RetirarDossie aoTerminar={terminar} aoFechar={fechar} />}
    </Cartao>
  )
}

function DoEdital({ r }: { r: ResumoConcurso }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(320px,1fr))] gap-3.5">
      {r.etapas.length > 0 && (
        <Cartao className="flex flex-col gap-2 px-[17px] py-[15px]">
          <h2 className="m-0 font-titulo text-base font-bold">Etapas</h2>
          <ol className="m-0 flex list-none flex-col p-0">
            {r.etapas.map((e) => (
              <li key={e.nome} className="flex flex-col border-t border-bd py-1.5 text-[13px] first:border-t-0">
                <b>{e.nome}</b>
                {e.descricao && <span>{e.descricao}</span>}
                <Fonte>{e.fonte}</Fonte>
              </li>
            ))}
          </ol>
        </Cartao>
      )}
      {r.datas.length > 0 && (
        <Cartao className="flex flex-col gap-2 px-[17px] py-[15px]">
          <h2 className="m-0 font-titulo text-base font-bold">Datas</h2>
          <dl className="m-0 flex flex-col">
            {r.datas.map((d) => (
              <div key={`${d.data}-${d.rotulo}`} className="grid grid-cols-[1fr_auto] gap-x-3 border-t border-bd py-1.5 text-[13px] first:border-t-0">
                <dt className="font-semibold">{d.rotulo}</dt>
                <dd className="num m-0 text-right">{d.texto}</dd>
                <Fonte>{d.fonte}</Fonte>
              </div>
            ))}
          </dl>
        </Cartao>
      )}
      {r.observacoes.length > 0 && (
        <Cartao className="flex flex-col gap-2 px-[17px] py-[15px]">
          <h2 className="m-0 font-titulo text-base font-bold">Observações do edital</h2>
          <ul className="m-0 flex list-none flex-col p-0">
            {r.observacoes.map((o) => (
              <li key={o.texto} className="flex flex-col border-t border-bd py-1.5 text-[13px] first:border-t-0">
                <span>{o.texto}</span>
                <Fonte>{o.fonte}</Fonte>
              </li>
            ))}
          </ul>
        </Cartao>
      )}
    </div>
  )
}

export function Concurso() {
  const { recarregar, versaoMotor } = useEstado()
  const [r, setR] = useState<ResumoConcurso | null>(null)
  const [erro, setErro] = useState('')
  const ler = useCallback(
    () =>
      void pf('concursoLer')
        .then(setR)
        .catch((e) => setErro((e as Error).message)),
    []
  )
  // na web, o dossiê publicado pode chegar com a página aberta
  useEffect(ler, [ler, versaoMotor])

  if (erro) return <p role="alert" className="m-0 rounded-lg bg-al-bg px-3.5 py-2.5 text-[13px] text-al-tx">{erro}</p>
  if (!r) return <div aria-busy="true" />

  const doEdital = r.etapas.length > 0 || r.datas.length > 0 || r.observacoes.length > 0
  return (
    <>
      <Titulo sub={r.instituicao}>{r.titulo}</Titulo>

      {(r.banca || r.prova || r.duracao || r.conteudo) && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
          {r.banca && <Indicador rotulo="Banca" valor={r.banca.nome} detalhe={r.banca.correcao} />}
          {r.prova && <Indicador rotulo="Prova objetiva" valor={`${r.prova.itens} ${r.prova.rotulo}`} detalhe={r.prova.itensPorBloco} />}
          {r.duracao && <Indicador rotulo="Duração" valor={r.duracao.texto} detalhe={r.duracao.porItem} />}
          {r.conteudo && <Indicador rotulo="Conteúdo" valor={`${r.conteudo.materias} matérias`} detalhe={`${r.conteudo.topicos} tópicos no edital`} />}
        </div>
      )}

      {r.temEdital ? (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(380px,1fr))] gap-3.5 celular:grid-cols-1">
          <PesoNaProva r={r} />
          {/* o dossiê também muda os itens das matérias, que outras telas leem do estado */}
          <OQueMaisCai r={r} aoMudar={() => (ler(), void recarregar())} />
        </div>
      ) : (
        <Cartao className="px-[17px] py-[15px]">
          <p className="m-0 text-[13.5px]">O edital deste concurso ainda não entrou no app. As matérias e o peso de cada uma vão aparecer aqui quando ele entrar, sempre a partir do edital oficial.</p>
        </Cartao>
      )}

      {doEdital && <DoEdital r={r} />}
    </>
  )
}
