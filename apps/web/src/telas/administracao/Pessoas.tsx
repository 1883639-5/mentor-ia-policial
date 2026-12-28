// SPEC 4.16 — quem aguarda, quem está liberado e quem está bloqueado (prévia acesso, Pessoas).
import { CircleAlert, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Modal } from '../../../../desktop/src/renderer/src/componentes/modal'
import { Botao, Cartao } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import type { Cadastro, Nuvem } from '../../acesso/nuvem'
import { confirmacao, dia, falhaDaNuvem, resumoDeLiberadas, separarPessoas, type Acao } from './textos'

type Leitura = { fase: 'lendo' } | { fase: 'falha' } | { fase: 'lida'; lista: Cadastro[] }
type BotaoDaPessoa = { rotulo: string; variante?: 'primario' | 'perigo'; aoClicar(p: Cadastro): void }

function Grupo({ titulo, pessoas, vazio, quando, botoes, ocupado }: { titulo: string; pessoas: Cadastro[]; vazio: string; quando(p: Cadastro): string; botoes: BotaoDaPessoa[]; ocupado: boolean }) {
  return (
    <Cartao aria-label={titulo} className="flex flex-col gap-2 p-5">
      <h2 className="num m-0 font-titulo text-base font-bold">
        {titulo} ({pessoas.length})
      </h2>
      {pessoas.length === 0 ? (
        <p className="m-0 border-t border-bd pt-3 text-[13.5px] text-mu">{vazio}</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {pessoas.map((p) => (
            <li key={p.uid} className="grid grid-cols-[minmax(0,1fr)_140px_230px] items-center gap-x-4 gap-y-2 border-t border-bd py-2.5 max-[980px]:grid-cols-[minmax(0,1fr)_auto]">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <b className="block font-semibold">{p.nome}</b>
                <small className="block text-[13px] text-mu">{p.email}</small>
                {p.apelido && <small className="block text-[13px] text-mu">Em Colegas: {p.apelido}</small>}
              </span>
              <span className="num text-[13px] text-mu">{quando(p)}</span>
              <span className="flex flex-wrap justify-end gap-2 max-[980px]:col-span-full max-[980px]:justify-start">
                {botoes.map((b) => (
                  <Botao key={b.rotulo} tamanho="sm" variante={b.variante} disabled={ocupado} aria-label={`${b.rotulo} ${p.nome}`} onClick={() => b.aoClicar(p)}>
                    {b.rotulo}
                  </Botao>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Cartao>
  )
}

export function Pessoas({ nuvem, eu }: { nuvem: Nuvem; eu: string }) {
  const { avisar } = useEstado()
  const [leitura, setLeitura] = useState<Leitura>({ fase: 'lendo' })
  const [ocupado, setOcupado] = useState(false)
  const [pedido, setPedido] = useState<{ acao: Acao; pessoa: Cadastro } | null>(null)

  /** só a leitura mais nova vale */
  const vez = useRef(0)
  const ler = useCallback(async () => {
    const minha = ++vez.current
    setOcupado(true)
    let nova: Leitura
    try {
      nova = { fase: 'lida', lista: await nuvem.listarPessoas() }
    } catch (e) {
      console.error(e)
      nova = { fase: 'falha' }
    }
    if (minha !== vez.current) return
    setLeitura(nova)
    setOcupado(false)
  }, [nuvem])

  useEffect(() => {
    void ler()
  }, [ler])

  const gravar = async (acao: () => Promise<void>) => {
    // sem rede antes de enviar, dá para garantir que nada mudou
    const semRede = !navigator.onLine
    setOcupado(true)
    try {
      await acao()
    } catch (e) {
      const { tipo, texto } = falhaDaNuvem(e, semRede)
      avisar(tipo, texto)
      // com "nada foi mudado", a janela fica para tentar de novo
      if (tipo === 'sem-resposta') setPedido(null)
      setOcupado(false)
      return
    }
    setPedido(null)
    await ler()
  }

  if (leitura.fase !== 'lida')
    return (
      <Cartao className="flex flex-col items-start gap-3.5 p-5">
        {leitura.fase === 'lendo' ? (
          <p role="status" className="m-0 text-mu">
            Lendo a lista de pessoas…
          </p>
        ) : (
          <>
            <p role="alert" className="m-0 self-stretch rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
              Não consegui ler a lista de pessoas. Confira a internet e atualize.
            </p>
            <Botao
              tamanho="sm"
              disabled={ocupado}
              onClick={() => {
                setLeitura({ fase: 'lendo' })
                void ler()
              }}
            >
              <RefreshCw size={14} aria-hidden /> Atualizar
            </Botao>
          </>
        )}
      </Cartao>
    )

  const { aguardando, liberadas, bloqueadas } = separarPessoas(leitura.lista, eu)
  const resumo = resumoDeLiberadas(liberadas.length)
  const liberar = (p: Cadastro) => void gravar(() => nuvem.decidir(p.uid, 'liberada'))
  const bloquear: BotaoDaPessoa = { rotulo: 'Bloquear', aoClicar: (pessoa) => setPedido({ acao: 'bloquear', pessoa }) }
  const remover: BotaoDaPessoa = { rotulo: 'Remover', variante: 'perigo', aoClicar: (pessoa) => setPedido({ acao: 'remover', pessoa }) }
  const desde = (p: Cadastro) => `desde ${dia(p.decididoEm ?? p.pedidoEm)}`
  const janela = pedido && confirmacao(pedido.acao, pedido.pessoa)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="num m-0 flex items-baseline gap-2 bg-bg px-2.5 py-1 text-sm">
          <b className="text-[22px]">{liberadas.length}</b> {resumo.texto.slice(resumo.texto.indexOf(' ') + 1)}
        </p>
        <Botao tamanho="sm" className="bg-sf" disabled={ocupado} onClick={() => void ler()}>
          <RefreshCw size={14} aria-hidden /> Atualizar
        </Botao>
      </div>
      {resumo.aviso && (
        <p role="status" className="m-0 flex items-start gap-2.5 rounded border border-bd2 bg-sf2 px-3.5 py-3 font-semibold">
          <CircleAlert size={16} className="mt-0.5 flex-none text-gold-tx" aria-hidden />
          {resumo.aviso}
        </p>
      )}
      <Grupo
        titulo="Aguardando"
        pessoas={aguardando}
        vazio="Ninguém aguardando. Quem entrar com Google aparece aqui."
        quando={(p) => `pediu em ${dia(p.pedidoEm)}`}
        botoes={[{ rotulo: 'Liberar', variante: 'primario', aoClicar: liberar }, bloquear]}
        ocupado={ocupado}
      />
      <Grupo titulo="Liberadas" pessoas={liberadas} vazio="Ninguém liberado ainda." quando={desde} botoes={[bloquear, remover]} ocupado={ocupado} />
      <Grupo titulo="Bloqueadas" pessoas={bloqueadas} vazio="Ninguém bloqueado." quando={desde} botoes={[{ rotulo: 'Liberar', aoClicar: liberar }, remover]} ocupado={ocupado} />

      {pedido && janela && (
        <Modal titulo={janela.titulo} largura={560} onFechar={() => !ocupado && setPedido(null)}>
          <p className="m-0 text-sm [overflow-wrap:anywhere]">{janela.texto}</p>
          <div className="flex justify-end gap-2">
            <Botao disabled={ocupado} onClick={() => setPedido(null)}>
              Cancelar
            </Botao>
            <Botao
              variante="perigo"
              disabled={ocupado}
              onClick={() => void gravar(() => (pedido.acao === 'bloquear' ? nuvem.decidir(pedido.pessoa.uid, 'bloqueada') : nuvem.remover(pedido.pessoa.uid)))}
            >
              {janela.botao}
            </Botao>
          </div>
        </Modal>
      )}
    </>
  )
}
