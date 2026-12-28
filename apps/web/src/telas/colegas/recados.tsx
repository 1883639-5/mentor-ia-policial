// A conversa com um colega (SPEC 6.37; prévia perfis-e-recados, 2, 5 e 6).
import { conferirRecado, RECADO_MAX } from '@pf/core-engine'
import type { LinhaDeColega } from '@pf/servicos/canais'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useColegas } from '../../../../desktop/src/renderer/src/colegas'
import { letrasQueFaltam, porDia } from '../../../../desktop/src/renderer/src/colegas-textos'
import { Modal } from '../../../../desktop/src/renderer/src/componentes/modal'
import { Botao, campoBase, Cartao, cx } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import { QUEM_LE } from './cartao'

const doMenu = 'min-h-10 w-full cursor-pointer border-0 bg-transparent px-3 text-left text-sm hover:bg-hv toque:min-h-[46px]'
const colegas = () => window.pf.colegas!

export function Recados({ uid, linha }: { uid: string; linha: LinhaDeColega | undefined }) {
  const { avisar } = useEstado()
  const aberta = useColegas()?.conversa ?? null
  const c = aberta?.outro === uid ? aberta : null
  const nome = linha?.perfil?.apelido ?? 'esta pessoa'
  const [texto, setTexto] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [janela, setJanela] = useState<'apagar' | 'recusar' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const menu = useRef<HTMLDetailsElement>(null)
  const fio = useRef<HTMLDivElement>(null)
  /** a distância do pé antes de os anteriores entrarem no alto: é o que não pode mudar */
  const doPe = useRef<number | null>(null)

  useEffect(() => {
    colegas().abrir(uid)
    return () => colegas().abrir(null)
  }, [uid])

  const primeiro = c?.recados[0]?.n
  const ultimo = c?.recados.at(-1)?.n
  useLayoutEffect(() => {
    if (fio.current) fio.current.scrollTop = fio.current.scrollHeight
  }, [ultimo, c?.fase])
  useLayoutEffect(() => {
    if (fio.current && doPe.current !== null) fio.current.scrollTop = fio.current.scrollHeight - doPe.current
    doPe.current = null
  }, [primeiro])

  const fazer = async (acao: () => Promise<{ ok: true } | { ok: false; erro: string }>, certo?: string): Promise<boolean> => {
    setOcupado(true)
    const r = await acao()
    setOcupado(false)
    if (!r.ok) avisar('erro', r.erro)
    else if (certo) avisar('ok', certo)
    return r.ok
  }
  const enviar = async () => {
    setEnviando(true)
    setErro(null)
    const r = await colegas().enviar(texto)
    setEnviando(false)
    // o que não foi continua no campo
    if (r.ok) setTexto('')
    else setErro(r.erro)
  }
  const doBotao = (o: () => void) => () => {
    if (menu.current) menu.current.open = false
    o()
  }

  const podeEscrever = !!linha?.perfil && !c?.meRecusou
  const invalido = 'erro' in conferirRecado(texto)
  return (
    <Cartao aria-label={`Recados com ${nome}`} className="flex min-w-0 flex-col">
      <div className="flex items-center justify-between gap-2.5 border-b border-bd px-4 py-3.5">
        <h2 className="m-0 min-w-0 font-titulo text-base [overflow-wrap:anywhere]">Recados com {nome}</h2>
        <details
          ref={menu}
          className="relative flex-none"
          onKeyDown={(e) => {
            if (e.key !== 'Escape' || !menu.current?.open) return
            e.stopPropagation()
            menu.current.open = false
            menu.current.querySelector('summary')!.focus()
          }}
          onBlur={(e) => {
            if (menu.current && !menu.current.contains(e.relatedTarget)) menu.current.open = false
          }}
        >
          <summary className="flex min-h-8 cursor-pointer list-none items-center rounded border border-bd2 px-3 text-[13px] font-semibold uppercase hover:bg-hv toque:min-h-11 [&::-webkit-details-marker]:hidden">Opções</summary>
          <div tabIndex={-1} className="absolute top-full right-0 z-10 mt-1 w-[270px] rounded border border-bd2 bg-sf py-1 shadow-sombra">
            {linha?.perfil && (
              <button
                type="button"
                className={cx(doMenu, 'text-tx')}
                onClick={doBotao(() => (linha.recusado ? void fazer(() => colegas().recusar(uid, false), `Você voltou a receber recados de ${nome}.`) : setJanela('recusar')))}
              >
                {linha.recusado ? 'Voltar a receber' : `Não receber de ${nome}`}
              </button>
            )}
            <button type="button" className={cx(doMenu, 'text-al-tx')} onClick={doBotao(() => setJanela('apagar'))}>
              Apagar conversa
            </button>
            <p className="m-0 border-t border-bd px-3 pt-2 pb-1.5 text-xs text-mu">Nenhum outro colega lê esta conversa. {QUEM_LE}</p>
          </div>
        </details>
      </div>

      <div ref={fio} tabIndex={0} role="log" aria-label={`Recados com ${nome}`} className="flex h-[330px] flex-col gap-2.5 overflow-y-auto px-4 py-3.5 celular:h-[46dvh]">
        {!c || c.fase === 'carregando' ? (
          <p className="m-auto text-sm text-mu">Carregando os recados…</p>
        ) : c.fase === 'sem-resposta' ? (
          <p className="m-auto text-center text-sm text-mu">Não consegui carregar os recados. Confira a internet: tento de novo em instantes.</p>
        ) : c.recados.length === 0 ? (
          <p className="m-auto text-center text-sm text-mu">
            Nenhum recado ainda.
            <br />
            Nenhum outro colega lê o que for escrito aqui.
          </p>
        ) : (
          <>
            {c.temAnteriores && (
              <Botao
                tamanho="sm"
                disabled={ocupado}
                className="flex-none self-center toque:h-11"
                onClick={() => {
                  doPe.current = fio.current!.scrollHeight - fio.current!.scrollTop
                  void fazer(() => colegas().anteriores())
                }}
              >
                Ver anteriores
              </Botao>
            )}
            {porDia(c.recados, new Date().toISOString()).map((d) => (
              <div key={d.dia} className="flex flex-col gap-2.5">
                <span className="num self-center text-xs text-mu">{d.dia}</span>
                {d.recados.map((r) => (
                  <div key={r.n} data-recado={r.meu ? 'meu' : 'dele'} className={cx('max-w-[85%] rounded border px-3 py-2 text-[15px] [overflow-wrap:anywhere]', r.meu ? 'self-end border-bd2 bg-hv' : 'self-start border-bd bg-sf2')}>
                    <span className="sr-only">{r.meu ? 'Você: ' : `${nome}: `}</span>
                    <span className="whitespace-pre-wrap">{r.texto}</span>
                    <span className="num mt-0.5 flex items-center gap-2.5 text-xs text-mu">
                      {r.hora}
                      {r.meu && (
                        <button type="button" disabled={ocupado} onClick={() => void fazer(() => colegas().tirar(r.n))} className="cursor-pointer border-0 bg-transparent p-0 text-xs font-medium text-mu underline hover:text-tx toque:min-h-8">
                          Apagar
                        </button>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      <form
        className="flex flex-col gap-2 border-t border-bd px-4 pt-3 pb-3.5"
        onSubmit={(e) => {
          e.preventDefault()
          if (!invalido && !enviando) void enviar()
        }}
      >
        {linha?.perfil ? (
          <textarea
            className={cx(campoBase, 'h-auto min-h-[70px] w-full resize-y py-2 text-[15px] leading-normal disabled:opacity-60')}
            aria-label={`Recado para ${nome}`}
            placeholder={`Deixe um recado para ${nome}`}
            disabled={!podeEscrever}
            readOnly={enviando}
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              setErro(null)
            }}
          />
        ) : (
          <p className="m-0 text-sm text-mu">Esta pessoa não aparece mais em Colegas. Você ainda pode ler e apagar a conversa.</p>
        )}
        {c?.meRecusou && linha?.perfil && <p className="m-0 text-sm text-mu">Esta pessoa não está recebendo os seus recados.</p>}
        {erro && podeEscrever && (
          <p role="alert" className="m-0 text-sm font-semibold text-al-tx">
            {erro} O texto continua aqui.
          </p>
        )}
        {podeEscrever && (
          <div className="flex items-center justify-between gap-2">
            <span className={cx('num text-sm', texto.trim().length > RECADO_MAX ? 'font-semibold text-al-tx' : 'text-mu')}>{letrasQueFaltam(texto.trim().length)}</span>
            <Botao type="submit" variante="primario" disabled={enviando || invalido} className="toque:h-11">
              {enviando ? 'Enviando…' : 'Enviar'}
            </Botao>
          </div>
        )}
      </form>

      {janela === 'apagar' && (
        <Modal titulo="Apagar esta conversa?" onFechar={() => setJanela(null)} largura={440}>
          <div className="flex flex-col gap-3.5">
            <p className="m-0">
              Todos os recados entre você e <strong>{nome}</strong> serão apagados, <strong>para os dois</strong>. Não dá para desfazer.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Botao onClick={() => setJanela(null)} className="toque:h-11">
                Cancelar
              </Botao>
              <Botao variante="perigo" disabled={ocupado} className="toque:h-11" onClick={() => void fazer(() => colegas().apagarConversa(), 'A conversa foi apagada, para os dois.').then((ok) => ok && setJanela(null))}>
                Apagar para os dois
              </Botao>
            </div>
          </div>
        </Modal>
      )}
      {janela === 'recusar' && (
        <Modal titulo={`Não receber recados de ${nome}?`} onFechar={() => setJanela(null)} largura={440}>
          <div className="flex flex-col gap-3.5">
            <p className="m-0">{nome} não vai conseguir escrever para você, e a tela vai dizer isso a quem tentar. O seu perfil continua aparecendo. Dá para voltar atrás aqui mesmo.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <Botao onClick={() => setJanela(null)} className="toque:h-11">
                Cancelar
              </Botao>
              <Botao variante="primario" disabled={ocupado} className="toque:h-11" onClick={() => void fazer(() => colegas().recusar(uid, true)).then((ok) => ok && setJanela(null))}>
                Não receber
              </Botao>
            </div>
          </div>
        </Modal>
      )}
    </Cartao>
  )
}
