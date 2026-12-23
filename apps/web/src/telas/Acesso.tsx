// SPEC 6.27 — Entrar, Aguardando liberação, Acesso bloqueado e Precisa de internet (prévia acesso).
// SPEC 6.29 — o que o app guarda, e as páginas de quem apaga os próprios dados (prévia privacidade).
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Logo, NomeDoApp } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao } from '../../../desktop/src/renderer/src/componentes/ui'
import type { Controle, TelaDeAcesso } from '../acesso/controle'
import { PESSOAS_DE_TESTE } from '../acesso/pessoas-de-teste'
import { BarraDeEspera, PaginaDeAviso } from './pagina-de-aviso'
import { JanelaDeApagar, JanelaDoTexto, Liga } from './Privacidade'
import { TextosNaoSalvos } from './textos-nao-salvos'
import { diaDe } from './textos-da-privacidade'

type Props = { t: TelaDeAcesso; controle: Pick<Controle, 'entrar' | 'conferirDeNovo' | 'sair' | 'quemSou' | 'apagar' | 'terminarDeApagar' | 'irParaEntrada'> }

/** Monte com `key={t.tela}`: ao trocar de tela, o foco vai para o título e os avisos da anterior somem. */
export function Acesso({ t, controle }: Props) {
  const [ocupado, setOcupado] = useState(false)
  const [copia, setCopia] = useState('')
  const [janela, setJanela] = useState<'texto' | 'apagar' | null>(null)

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
      {janela === 'texto' && <JanelaDoTexto aoFechar={() => setJanela(null)} />}
      {janela === 'apagar' && <JanelaDeApagar quem={controle.quemSou()} apagar={controle.apagar} aoFechar={() => setJanela(null)} />}
    </PaginaDeAviso>
  )
  const lerMais = <Liga onClick={() => setJanela('texto')}>O que o app guarda</Liga>
  const rodape = (comApagar: boolean) => (
    <div className="flex w-full flex-wrap justify-center gap-x-6 gap-y-1 border-t border-bd pt-4">
      {lerMais}
      {comApagar && (
        <Liga ruim onClick={() => setJanela('apagar')}>
          Apagar meus dados
        </Liga>
      )}
    </div>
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
        <div className="w-full border-t border-bd pt-4 text-[13px] text-pretty text-mu">
          <p className="m-0 mb-1.5">
            <b className="font-semibold text-tx">Antes de entrar:</b> o app guarda na nuvem do Google o seu nome, o seu e-mail e tudo o que você registrar, com anotações e foto. Quem administra o app consegue ver. Você pode apagar os seus registros quando
            quiser.
          </p>
          {lerMais}
        </div>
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

  const negrito = (conteudo: string) => <b className="font-semibold [overflow-wrap:anywhere] text-tx">{conteudo}</b>
  const escolhas = (botoes: ReactNode) => <div className="flex w-[300px] max-w-full flex-col gap-2">{botoes}</div>
  const miudo = (conteudo: string) => <p className="m-0 text-[13px] text-pretty text-mu">{conteudo}</p>

  if (t.tela === 'apagando')
    return pagina(
      'Apagando os seus dados',
      <>
        <BarraDeEspera nome="Apagando" />
        {texto('Leva alguns segundos. Não feche esta aba.')}
      </>
    )
  if (t.tela === 'apagado')
    return pagina(
      'Seus dados foram apagados',
      <>
        {t.outro ? (
          texto(
            t.email ? (
              <>
                Você apagou os dados de {negrito(t.email)} em {diaDe(t.em)}, em outro aparelho. A cópia que estava aqui também foi apagada.
              </>
            ) : (
              `Os dados de uma conta usada aqui foram apagados em ${diaDe(t.em)}, em outro aparelho. A cópia que estava aqui também foi apagada.`
            )
          )
        ) : (
          <>
            {texto('Os registros, o cadastro e o login foram apagados do app e deste aparelho.')}
            {miudo('Nos outros aparelhos em que você usou o app, a cópia é apagada quando ele for aberto com internet.')}
          </>
        )}
        {escolhas(
          <Botao tamanho="lg" onClick={controle.irParaEntrada}>
            Ir para a entrada
          </Botao>
        )}
      </>
    )
  if (t.tela === 'falta-terminar')
    return pagina(
      'Falta terminar de apagar',
      <>
        {texto('Os seus registros já não podem ser abertos nem voltar por outro aparelho, mas a limpeza parou no meio.')}
        <p role="alert" className="m-0 w-full rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
          {t.erro}
        </p>
        {escolhas(
          <Botao variante="primario" tamanho="lg" disabled={ocupado} onClick={pedir(controle.terminarDeApagar)}>
            Terminar de apagar
          </Botao>
        )}
        {miudo('O Google pode pedir a sua conta outra vez. Se você fechar agora, esta tela volta na próxima vez que abrir o app aqui.')}
      </>
    )
  if (t.tela === 'nao-sei')
    return pagina(
      'Não sei se foi apagado',
      <>
        {texto('O pedido saiu daqui, mas o servidor não respondeu. Confira a internet para saber como ficou.')}
        <TextosNaoSalvos textos={t.naoSalvos} linhas={6} />
        {escolhas(
          <Botao variante="primario" tamanho="lg" disabled={ocupado} onClick={pedir(() => controle.conferirDeNovo())}>
            Conferir de novo
          </Botao>
        )}
      </>
    )

  const email = negrito(t.pessoa.email)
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
        {rodape(true)}
      </>
    )
  }

  const barrado = (titulo: string, explicacao: ReactNode, fim?: ReactNode) =>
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
        {fim}
      </>
    )

  if (t.tela === 'bloqueado')
    return barrado(
      'Acesso bloqueado',
      <>
        O acesso de {email} foi bloqueado pelo administrador. {t.apagadoEm ? `Você apagou os seus registros em ${diaDe(t.apagadoEm)}.` : 'Os seus registros continuam guardados.'}
      </>,
      rodape(!t.apagadoEm)
    )
  return barrado(
    'Precisa de internet',
    t.jaConferido
      ? 'Não consegui conferir o seu acesso, e a última conferência tem mais de 7 dias. Conecte-se e confira de novo. Os seus registros continuam aqui.'
      : 'Não consegui conferir o seu acesso. Conecte-se à internet e confira de novo.'
  )
}
