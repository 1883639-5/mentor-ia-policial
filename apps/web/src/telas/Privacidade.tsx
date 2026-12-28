// SPEC 6.29 — o que o app guarda, e apagar os próprios dados (prévia privacidade). As janelas servem dentro do app e antes de entrar.
import { Trash2 } from 'lucide-react'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { ID_DESLIGAR, useAgenda } from '../../../desktop/src/renderer/src/componentes/agenda-google'
import { Modal } from '../../../desktop/src/renderer/src/componentes/modal'
import { Botao, campoBase, cx } from '../../../desktop/src/renderer/src/componentes/ui'
import type { Controle, QuemApaga } from '../acesso/controle'
import { avisoDaAgendaAoApagar, confirma, oQueSome, sobreAAgenda, sobreColegas, sobreOBaralho, sobreOEdital } from './textos-da-privacidade'

/** Um botão com cara de link, para não disputar com os botões da tela. */
export function Liga({ ruim = false, onClick, children }: { ruim?: boolean; onClick(): void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx('cursor-pointer border-0 bg-transparent px-0 py-1 text-sm font-semibold underline underline-offset-[3px] hover:text-tx toque:min-h-11', ruim ? 'text-al-tx' : 'text-gold-tx')}>
      {children}
    </button>
  )
}

const Secao = ({ titulo, children }: { titulo: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2 text-sm [&_b]:font-semibold [&_p]:m-0 [&_ul]:m-0 [&_ul]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-[18px]">
    <h3 className="m-0 mt-1 text-[15px] font-bold">{titulo}</h3>
    {children}
  </section>
)

export function JanelaDoTexto({ aoFechar }: { aoFechar(): void }) {
  return (
    <Modal titulo="O que o app guarda" onFechar={aoFechar}>
      <Secao titulo="O que é guardado">
        <ul>
          <li>
            <b>Da sua conta Google:</b> nome e e-mail. O login do Google guarda também o endereço da sua foto de perfil, que o app não usa.
          </li>
          <li>
            <b>Os seus registros:</b> tudo o que você anota no app. Baterias, tempo de estudo, erros, flashcards, simulados, Bizus, cronograma, configurações e a foto do Perfil, se você puser uma.
          </li>
          <li>
            <b>Google Agenda, se você ligar:</b> {sobreAAgenda}
          </li>
          <li>
            <b>Outro concurso, se você subir um edital:</b> {sobreOEdital}
          </li>
          <li>
            <b>Colegas:</b> {sobreColegas}
          </li>
          <li>
            <b>Baralho do Anki, se você importar:</b> {sobreOBaralho}
          </li>
          <li>
            <b>Do aparelho:</b> o navegador e o sistema (“Chrome no Windows”, por exemplo) e a hora em que ele salvou.
          </li>
          <li>
            <b>Do acesso:</b> quando você pediu e se foi liberado ou bloqueado.
          </li>
        </ul>
      </Secao>
      <Secao titulo="Onde fica">
        <p>Na nuvem do Google (Firebase). Os registros ficam em São Paulo, e o login é processado nos Estados Unidos. Cada aparelho em que você usa o app também tem uma cópia, até você sair da conta nele.</p>
      </Secao>
      <Secao titulo="Quem consegue ver">
        <ul>
          <li>
            <b>Você.</b>
          </li>
          <li>
            <b>Quem administra o app</b> vê o seu nome e o seu e-mail e tem como abrir os seus registros, os seus recados e os seus baralhos no painel do Firebase.
          </li>
          <li>
            <b>Outras pessoas que usam o app</b> veem o seu cartão em Colegas, a não ser que você saia. Os seus registros, não. Cada recado só é lido por quem escreveu e por quem recebeu.
          </li>
        </ul>
        <p>O app não tem anúncios nem rastreamento, e não passa os seus registros a mais ninguém. O Google, que hospeda o app, registra o endereço de internet (IP) dos acessos por algumas semanas ou meses, por segurança.</p>
      </Secao>
      <Secao titulo="Por quanto tempo">
        <p>Até você apagar. Se o seu acesso for bloqueado ou removido, os registros continuam guardados, e você ainda pode apagá-los.</p>
      </Secao>
      <Secao titulo="Como apagar">
        <p>
          Em Configurações, no cartão Conta, use <b>Apagar meus dados</b>. O botão também aparece nas telas de espera e de acesso bloqueado.
        </p>
        <ul>
          <li>Fica só uma marca com a data, sem nome nem registros. Ela faz os seus outros aparelhos apagarem a cópia deles quando abrirem o app com internet.</li>
          <li>O Google pode levar até 180 dias para tirar o login das cópias de segurança dele.</li>
          <li>Com o acesso bloqueado, o nome, o e-mail e o bloqueio ficam. Só os registros são apagados.</li>
        </ul>
      </Secao>
      <Secao titulo="Dúvidas">
        <p>Fale com quem administra o app.</p>
      </Secao>
      <div className="flex justify-end">
        <Botao variante="primario" onClick={aoFechar}>
          Fechar
        </Botao>
      </div>
    </Modal>
  )
}

/** `aviso`: o que apagar não alcança, dentro do app. */
export function JanelaDeApagar({ quem, apagar, aoFechar, aviso }: { quem: QuemApaga; apagar: Controle['apagar']; aoFechar(): void; aviso?: ReactNode }) {
  const [digitado, setDigitado] = useState('')
  const [esperando, setEsperando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const botao = useRef<HTMLButtonElement | null>(null)
  const { some, fica, nota } = oQueSome[quem]

  // o botão desativado perdeu o foco do teclado: volta para ele quando nada foi apagado
  useEffect(() => {
    if (erro && !esperando) botao.current?.focus()
  }, [erro, esperando])

  // sem nada antes de `apagar`: o navegador só abre a janela do Google dentro do próprio clique
  const confirmar = (e: MouseEvent<HTMLButtonElement>): void => {
    const pedido = apagar()
    botao.current = e.currentTarget
    setEsperando(true)
    setErro(null)
    // dando certo, quem segue é a página de "Apagando os seus dados", e esta janela some
    void pedido
      .catch((e: unknown) => {
        console.error(e)
        return { erro: 'Algo deu errado ao apagar. Recarregue a página para ver como ficou.' }
      })
      .then((r) => {
        setErro(r.erro)
        setEsperando(false)
      })
  }

  return (
    <Modal titulo="Apagar meus dados?" largura={560} onFechar={() => !esperando && aoFechar()}>
      <div>
        <p className="m-0 font-semibold">O que some, sem como recuperar:</p>
        <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
          {some.map((s) => (
            <li key={s} className="flex items-start gap-2.5">
              <Trash2 size={16} strokeWidth={1.8} className="mt-[3px] shrink-0 text-al-tx" aria-hidden />
              <span>{s}</span>
            </li>
          ))}
        </ul>
      </div>
      {fica && (
        <p className="m-0">
          <b className="font-semibold">O que fica:</b> {fica}
        </p>
      )}
      <p className="m-0 text-[13px] text-mu">
        Os seus outros aparelhos apagam a cópia deles quando abrirem o app com internet.{nota && ` ${nota}`}
      </p>
      {aviso}
      {erro && (
        <p role="alert" className="m-0 rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
          {erro}
        </p>
      )}
      <label className="flex flex-col gap-1.5">
        <span>
          Digite <b className="font-semibold">APAGAR</b> para confirmar
        </span>
        {/* 16 px: abaixo disso o iPhone amplia a página ao focar */}
        <input value={digitado} onChange={(e) => setDigitado(e.target.value)} disabled={esperando} autoComplete="off" autoCapitalize="characters" spellCheck={false} className={cx(campoBase, 'h-11! text-base!')} />
      </label>
      <p role="status" className="m-0 text-[13px] text-mu">
        {esperando ? 'Confirme a sua conta na janela do Google que se abriu.' : 'Em seguida, o Google pede para você confirmar a conta.'}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Botao disabled={esperando} onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao variante="perigo" disabled={esperando || !confirma(digitado)} onClick={confirmar}>
          {esperando ? 'Esperando o Google…' : 'Apagar meus dados'}
        </Botao>
      </div>
    </Modal>
  )
}

/** Só dentro do app: antes de entrar não há banco aberto para dizer se a agenda está ligada. */
function AvisoDaAgenda({ aoIr }: { aoIr(): void }) {
  const aviso = avisoDaAgendaAoApagar(useAgenda()?.situacao ?? null)
  return (
    aviso && (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-gold bg-gold-bg px-4 py-3 text-sm">
        <p className="m-0 min-w-0 flex-[1_1_260px]">
          <b className="block font-semibold">{aviso.titulo}</b>
          <span className="text-mu">{aviso.texto}</span>
        </p>
        <Botao onClick={aoIr} className="celular:w-full">
          Ir para Desligar
        </Botao>
      </div>
    )
  )
}

/** No fim do cartão Conta, em Configurações. */
export function PrivacidadeDaConta({ quem, apagar }: { quem: QuemApaga; apagar: Controle['apagar'] }) {
  const [janela, setJanela] = useState<'texto' | 'apagar' | null>(null)
  const fechar = (): void => setJanela(null)
  // depois de a janela sair: ao fechar, ela devolve o foco para o botão que a abriu
  const irParaDesligar = (): void => {
    fechar()
    setTimeout(() => document.getElementById(ID_DESLIGAR)?.focus())
  }
  return (
    <div className="flex flex-col gap-1.5 border-t border-bd pt-3.5">
      <h3 className="m-0 text-sm font-bold">Privacidade</h3>
      <p className="m-0 text-[13px] text-mu">Veja o que o app guarda e quem consegue ver, ou apague tudo de vez.</p>
      <div className="mt-1 flex flex-wrap gap-2">
        <Botao tamanho="sm" onClick={() => setJanela('texto')}>
          O que o app guarda
        </Botao>
        <Botao tamanho="sm" variante="perigo" onClick={() => setJanela('apagar')}>
          Apagar meus dados
        </Botao>
      </div>
      {janela === 'texto' && <JanelaDoTexto aoFechar={fechar} />}
      {janela === 'apagar' && <JanelaDeApagar quem={quem} apagar={apagar} aoFechar={fechar} aviso={<AvisoDaAgenda aoIr={irParaDesligar} />} />}
    </div>
  )
}
