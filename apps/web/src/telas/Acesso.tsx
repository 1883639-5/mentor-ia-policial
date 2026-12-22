// SPEC 6.27 — Entrar, Aguardando liberação, Acesso bloqueado e Precisa de internet (prévia acesso).
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Logo, NomeDoApp } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao } from '../../../desktop/src/renderer/src/componentes/ui'
import type { Controle, TelaDeAcesso } from '../acesso/controle'
import { PESSOAS_DE_TESTE } from '../acesso/pessoas-de-teste'
import { PaginaDeAviso } from './pagina-de-aviso'
import { TextosNaoSalvos } from './textos-nao-salvos'

type Props = { t: TelaDeAcesso; controle: Pick<Controle, 'entrar' | 'conferirDeNovo' | 'sair'> }

/** Monte com `key={t.tela}`: ao trocar de tela, o foco vai para o título e os avisos da anterior somem. */
export function Acesso({ t, controle }: Props) {
  const [ocupado, setOcupado] = useState(false)
  const [copia, setCopia] = useState('')

  // um botão desativado perde o foco do teclado: ele volta para o mesmo botão quando o pedido termina
  const apertado = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (!ocupado && document.activeElement === document.body) apertado.current?.focus()
  }, [ocupado])

  /** `fazer` roda dentro do clique: só assim o navegador deixa abrir a janela do Google. */
  const pedir = (fazer: () => Promise<unknown>) => (e: MouseEvent<HTMLButtonElement>) => {
    apertado.current = e.currentTarget
    setOcupado(true)
    void fazer()
      .catch((erro: unknown) => console.error(erro))
      .finally(() => setOcupado(false))
  }

  const pagina = (titulo: ReactNode, miolo: ReactNode, marca = false) => (
    <PaginaDeAviso figura={<Logo tamanho={56} />} titulo={titulo} marca={marca} focar>
      {miolo}
    </PaginaDeAviso>
  )
  const texto = (conteudo: ReactNode) => <p className="m-0 text-[15px] text-pretty text-mu">{conteudo}</p>

  if (t.tela === 'entrar')
    return pagina(
      <NomeDoApp />,
      <>
        {texto('Entre com a sua conta Google. O administrador libera quem pode usar.')}
        {t.erro && (
          <p role="alert" className="m-0 w-full rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
            {t.erro}
          </p>
        )}
        <TextosNaoSalvos textos={t.naoSalvos} linhas={6} />
        <Botao variante="primario" tamanho="lg" disabled={ocupado} onClick={pedir(() => controle.entrar())}>
          Entrar com Google
        </Botao>
        {import.meta.env.MODE === 'emulador' && (
          <div role="group" aria-label="Pessoas de teste" className="flex flex-wrap justify-center gap-2 border-t border-bd pt-3">
            {PESSOAS_DE_TESTE.map((p) => (
              <Botao key={p.sub} variante="fantasma" tamanho="sm" disabled={ocupado} onClick={pedir(() => controle.entrar(p))}>
                Entrar como {p.nome}
              </Botao>
            ))}
          </div>
        )}
      </>,
      true
    )

  const email = <b className="font-semibold [overflow-wrap:anywhere] text-tx">{t.pessoa.email}</b>
  const conferir = (
    <Botao variante="primario" tamanho="lg" disabled={ocupado} onClick={pedir(() => controle.conferirDeNovo())}>
      Conferir de novo
    </Botao>
  )
  const sair = (
    <Botao variante="fantasma" tamanho="lg" disabled={ocupado} onClick={pedir(() => controle.sair())}>
      Sair
    </Botao>
  )
  const escolhas = (botoes: ReactNode) => <div className="flex w-[300px] max-w-full flex-col gap-2">{botoes}</div>

  if (t.tela === 'aguardando') {
    const { uid } = t.pessoa
    const copiar = (): void =>
      void navigator.clipboard.writeText(uid).then(
        () => setCopia('Identificador copiado.'),
        () => setCopia(`Não consegui copiar. O seu identificador é ${uid}`)
      )
    return pagina(
      'Aguardando liberação',
      <>
        {texto(<>Você entrou como {email}. O administrador precisa liberar o seu acesso.</>)}
        <TextosNaoSalvos textos={t.naoSalvos} linhas={6} />
        {escolhas(
          <>
            {conferir}
            <Botao tamanho="lg" onClick={copiar}>
              Copiar meu identificador
            </Botao>
            {sair}
          </>
        )}
        <p role="status" className="m-0 min-h-[21px] text-[13px] [overflow-wrap:anywhere] text-mu">
          {copia}
        </p>
      </>
    )
  }

  const barrado = (titulo: string, explicacao: ReactNode) =>
    pagina(
      titulo,
      <>
        {texto(explicacao)}
        <TextosNaoSalvos textos={t.naoSalvos} linhas={6} />
        {escolhas(
          <>
            {conferir}
            {sair}
          </>
        )}
      </>
    )

  if (t.tela !== 'precisa-de-internet') return barrado('Acesso bloqueado', <>O acesso de {email} foi bloqueado pelo administrador. Os seus registros continuam neste navegador.</>)
  return barrado(
    'Precisa de internet',
    t.jaConferido
      ? 'Não consegui conferir o seu acesso, e a última conferência tem mais de 7 dias. Conecte-se e confira de novo. Os seus registros continuam aqui.'
      : 'Não consegui conferir o seu acesso. Conecte-se à internet e confira de novo.'
  )
}
