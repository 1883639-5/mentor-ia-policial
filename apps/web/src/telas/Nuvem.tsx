// SPEC 6.28 — as páginas da nuvem que tomam o lugar do app (prévia nuvem, 2a a 4d).
import type { Vez } from '@pf/core-engine'
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { Logo } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao, cx } from '../../../desktop/src/renderer/src/componentes/ui'
import { depoisDe } from '../../../desktop/src/renderer/src/nuvem-textos'
import type { Lado } from '../nuvem/sincronizador'
import { BarraDeEspera, PaginaDeAviso } from './pagina-de-aviso'
import { choqueDeVaga, linhasDoLado, nomeDoConcurso, quandoFoi } from './textos-da-nuvem'
import { TextosNaoSalvos } from './textos-nao-salvos'

export type TelaDaNuvem =
  | { tela: 'buscando' }
  | { tela: 'sem-registros' }
  | { tela: 'app-antigo' }
  | { tela: 'outro-computador'; nome: string; salvoEm: string | null }
  | { tela: 'passou'; vez: Vez | null; faltaEnviar: boolean; salvoEm: string | null; baralhoPorEnviar?: boolean }
  | { tela: 'escolher'; concurso: string; aqui: Lado; nuvem: Lado }

export type AcoesDaNuvem = {
  /** toma a vez de outro aparelho */
  usarAqui(): Promise<void>
  /** "Conferir de novo" e "Tentar de novo" */
  conferir(): Promise<void>
  /** Rejeita se a nuvem não confirmar; nada muda. */
  escolher(lado: 'aqui' | 'nuvem'): Promise<void>
  sair(): Promise<void>
}

const TITULOS: Record<TelaDaNuvem['tela'], string> = {
  buscando: 'Buscando os seus registros',
  'sem-registros': 'Não consegui buscar os seus registros',
  'app-antigo': 'Há uma versão nova do app',
  'outro-computador': 'O DelogoCon está aberto em outro aparelho',
  passou: 'O DelogoCon passou para outro aparelho',
  escolher: 'Qual dos dois vale?'
}

const texto = (conteudo: ReactNode, menor = false): ReactNode => <p className={cx('m-0 text-pretty text-mu', menor ? 'text-[13px]' : 'text-[15px]')}>{conteudo}</p>
const alerta = (conteudo: ReactNode): ReactNode => (
  <p role="alert" className="m-0 w-full rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
    {conteudo}
  </p>
)

/** O outro aparelho: nome e desde quando. */
function Ficha({ nome, detalhe }: { nome: string; detalhe: string }) {
  return (
    <div className="num flex w-full flex-col gap-0.5 rounded border border-bd bg-sf2 px-3.5 py-3">
      <b className="font-semibold [overflow-wrap:anywhere]">{nome}</b>
      <span className="text-[13px] text-mu">{detalhe}</span>
    </div>
  )
}

const NOME_DO_LADO = { aqui: 'Este aparelho', nuvem: 'Nuvem' } as const

function CartaoDoLado({ id, lado, marcado, aoMarcar, agora }: { id: 'aqui' | 'nuvem'; lado: Lado; marcado: boolean; aoMarcar(): void; agora: string }) {
  return (
    <label
      className={cx(
        'num flex cursor-pointer flex-col gap-1.5 rounded bg-sf2 hover:bg-hv has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-gold-tx',
        marcado ? 'border-2 border-gold-tx px-4 py-3.5' : 'border border-bd2 px-[17px] py-[15px]'
      )}
    >
      <span className="flex items-center gap-2.5 text-base">
        <input type="radio" name="lado" value={id} checked={marcado} onChange={aoMarcar} className="m-0 size-[18px] accent-gold-tx focus-visible:outline-none" />
        <b>{NOME_DO_LADO[id]}</b>
      </span>
      {lado.nome !== undefined && <b className="font-semibold [overflow-wrap:anywhere]">{lado.nome ?? 'Concurso excluído'}</b>}
      {lado.alteradoEm && <span className="text-[13px] text-mu">Última mudança: {quandoFoi(lado.alteradoEm, agora)}</span>}
      <span className="mt-2 border-t border-bd pt-2.5 text-[13px] font-semibold">Só deste lado</span>
      <span role="list" className="flex flex-col gap-[7px] text-sm">
        {linhasDoLado(lado.so, agora).map((l, i) => (
          <span role="listitem" key={i} className="block">
            {l.titulo && <b className="block font-semibold">{l.titulo}</b>}
            <span className="block text-[13px] text-mu">{l.detalhe}</span>
          </span>
        ))}
      </span>
    </label>
  )
}

/** Monte com uma `key` por tela: o foco vai para o título novo. */
export function Nuvem({ t, naoSalvos, acoes }: { t: TelaDaNuvem; naoSalvos: string[]; acoes: AcoesDaNuvem }): ReactNode {
  const [ocupado, setOcupado] = useState(false)
  const [falhou, setFalhou] = useState(false)
  const [lado, setLado] = useState<'aqui' | 'nuvem' | null>(null)
  const agora = new Date().toISOString()

  // um botão desativado perde o foco do teclado: ele volta para o mesmo botão quando o pedido termina
  const apertado = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    if (!ocupado && document.activeElement === document.body) apertado.current?.focus()
  }, [ocupado])

  const pedir = (fazer: () => Promise<unknown>) => (e: MouseEvent<HTMLButtonElement>) => {
    apertado.current = e.currentTarget
    setOcupado(true)
    setFalhou(false)
    void fazer()
      .catch((erro: unknown) => {
        console.error(erro)
        setFalhou(true)
      })
      .finally(() => setOcupado(false))
  }
  const botao = (nome: string, fazer: () => Promise<unknown>, variante: 'primario' | 'secundario' | 'fantasma' = 'secundario', desativado = false) => (
    <Botao variante={variante} tamanho="lg" disabled={ocupado || desativado} onClick={pedir(fazer)}>
      {nome}
    </Botao>
  )
  const sair = botao('Sair', acoes.sair, 'fantasma')
  const usarAqui = botao('Usar aqui', acoes.usarAqui, 'primario')

  const miolo = (): ReactNode => {
    switch (t.tela) {
      case 'buscando':
        return (
          <>
            <BarraDeEspera nome="Buscando" />
            {texto('É a primeira vez neste aparelho. Leva alguns segundos.')}
          </>
        )
      case 'sem-registros':
        return texto('Eles continuam guardados na sua conta. Para não começar um registro vazio por engano, o app só abre neste aparelho depois de buscá-los.')
      case 'app-antigo':
        return texto('Os seus registros foram salvos por uma versão mais nova que a desta aba. Recarregue para continuar.')
      case 'outro-computador':
        return (
          <>
            {texto('Só um aparelho grava por vez, para nada se perder.')}
            <Ficha nome={t.nome} detalhe={t.salvoEm ? `Última vez que salvou na nuvem: ${quandoFoi(t.salvoEm, agora)}` : 'Ainda não salvou nada na nuvem'} />
            {texto('Fez algo lá depois disso? Antes de continuar, espere aparecer “Salvo” naquele aparelho.')}
          </>
        )
      case 'passou':
        return (
          <>
            {!t.faltaEnviar && texto(t.baralhoPorEnviar ? 'Os seus registros já estão na nuvem. Um baralho ainda não subiu inteiro e está guardado neste aparelho.' : 'Tudo o que você fez aqui já está na nuvem.')}
            {t.vez && <Ficha nome={t.vez.nome} detalhe={`Em uso desde ${quandoFoi(t.vez.desde, agora)}`} />}
            {t.faltaEnviar && alerta(`O que você fez aqui${depoisDe(t.salvoEm, agora)} não chegou à nuvem. Está guardado neste aparelho.`)}
            {t.faltaEnviar && texto('Quando você voltar a usar o app aqui, se os dois lados tiverem mudado, você escolhe qual vale.')}
          </>
        )
      case 'escolher':
        return (
          <>
            {texto(
              choqueDeVaga(t.aqui.nome, t.nuvem.nome) ?? <>
                Você usou dois aparelhos sem internet entre um e outro, e cada um ficou com uma parte dos registros de <b className="font-semibold text-tx">{t.aqui.nome ?? nomeDoConcurso(t.concurso)}</b>. Eles não são somados.
              </>
            )}
            <fieldset className="m-0 grid w-full min-w-0 grid-cols-2 gap-3 border-0 p-0 text-left max-[700px]:grid-cols-1">
              <legend className="sr-only">Qual dos dois vale?</legend>
              <CartaoDoLado id="aqui" lado={t.aqui} marcado={lado === 'aqui'} aoMarcar={() => setLado('aqui')} agora={agora} />
              <CartaoDoLado id="nuvem" lado={t.nuvem} marcado={lado === 'nuvem'} aoMarcar={() => setLado('nuvem')} agora={agora} />
            </fieldset>
            {texto(
              t.aqui.nome === null || t.nuvem.nome === null
                ? 'Se valer o excluído, o concurso some dos dois aparelhos.'
                : 'O lado que você não escolher fica guardado em Configurações, e dá para voltar a ele.',
              true
            )}
          </>
        )
    }
  }

  const botoes = (): ReactNode => {
    switch (t.tela) {
      case 'buscando':
        return null
      case 'sem-registros':
        return (
          <>
            {botao('Tentar de novo', acoes.conferir, 'primario')}
            {sair}
          </>
        )
      case 'app-antigo':
        return botao('Recarregar', async () => location.reload(), 'primario')
      case 'outro-computador':
        return (
          <>
            {usarAqui}
            {botao('Conferir de novo', acoes.conferir)}
            {sair}
          </>
        )
      case 'passou':
        return (
          <>
            {usarAqui}
            {sair}
          </>
        )
      case 'escolher':
        return (
          <>
            {botao(lado ? `Continuar com ${lado === 'aqui' ? 'este aparelho' : 'a nuvem'}` : 'Escolha um lado', () => acoes.escolher(lado!), 'primario', !lado)}
            {sair}
          </>
        )
    }
  }

  return (
    <PaginaDeAviso figura={<Logo tamanho={56} />} titulo={TITULOS[t.tela]} focar largo={t.tela === 'escolher'}>
      {miolo()}
      <TextosNaoSalvos textos={naoSalvos} linhas={6} />
      {falhou && alerta(t.tela === 'escolher' ? 'Não consegui salvar a sua escolha. Nada foi mudado. Confira a internet e tente de novo.' : 'Não deu certo. Nada foi mudado. Confira a internet e tente de novo.')}
      {t.tela !== 'buscando' && <div className="flex w-[300px] max-w-full flex-col gap-2">{botoes()}</div>}
    </PaginaDeAviso>
  )
}
