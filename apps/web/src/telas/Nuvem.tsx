// SPEC 6.28 — as páginas da nuvem que tomam o lugar do app (prévia nuvem, 2a a 4d). Por enquanto só título e botões.
import type { Vez } from '@pf/core-engine'
import { useState, type ReactNode } from 'react'
import { Logo } from '../../../desktop/src/renderer/src/componentes/logo'
import { Botao } from '../../../desktop/src/renderer/src/componentes/ui'
import type { Lado } from '../nuvem/sincronizador'
import { PaginaDeAviso } from './pagina-de-aviso'
import { TextosNaoSalvos } from './textos-nao-salvos'

export type TelaDaNuvem =
  | { tela: 'buscando' }
  | { tela: 'sem-registros' }
  | { tela: 'app-antigo' }
  | { tela: 'outro-computador'; nome: string; salvoEm: string | null }
  | { tela: 'passou'; vez: Vez | null; faltaEnviar: boolean; salvoEm: string | null }
  | { tela: 'escolher'; concurso: string; aqui: Lado; nuvem: Lado }

export type AcoesDaNuvem = {
  /** toma a vez de outro computador */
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
  'outro-computador': 'O DelogoCon está aberto em outro computador',
  passou: 'O DelogoCon passou para outro computador',
  escolher: 'Qual dos dois vale?'
}

/** Monte com uma `key` por tela: o foco vai para o título novo. */
export function Nuvem({ t, naoSalvos, acoes }: { t: TelaDaNuvem; naoSalvos: string[]; acoes: AcoesDaNuvem }): ReactNode {
  const [ocupado, setOcupado] = useState(false)
  const [falhou, setFalhou] = useState(false)
  const botao = (nome: string, fazer: () => Promise<void>, variante: 'primario' | 'fantasma' = 'fantasma') => (
    <Botao
      variante={variante}
      tamanho="lg"
      disabled={ocupado}
      onClick={() => {
        setOcupado(true)
        setFalhou(false)
        fazer()
          .catch((e: unknown) => {
            console.error(e)
            setFalhou(true)
          })
          .finally(() => setOcupado(false))
      }}
    >
      {nome}
    </Botao>
  )
  const sair = botao('Sair', acoes.sair)

  return (
    <PaginaDeAviso figura={<Logo tamanho={56} />} titulo={TITULOS[t.tela]} focar>
      <TextosNaoSalvos textos={naoSalvos} linhas={6} />
      {falhou && (
        <p role="alert" className="m-0 text-sm text-al-tx">
          Não deu certo. Nada foi mudado. Confira a internet e tente de novo.
        </p>
      )}
      <div className="flex w-[300px] max-w-full flex-col gap-2">
        {t.tela === 'sem-registros' && botao('Tentar de novo', acoes.conferir, 'primario')}
        {t.tela === 'app-antigo' && botao('Recarregar', async () => location.reload(), 'primario')}
        {(t.tela === 'outro-computador' || t.tela === 'passou') && botao('Usar aqui', acoes.usarAqui, 'primario')}
        {t.tela === 'outro-computador' && botao('Conferir de novo', acoes.conferir)}
        {t.tela === 'escolher' && botao('Este computador', () => acoes.escolher('aqui'))}
        {t.tela === 'escolher' && botao('A nuvem', () => acoes.escolher('nuvem'))}
        {t.tela !== 'buscando' && t.tela !== 'app-antigo' && sair}
      </div>
    </PaginaDeAviso>
  )
}
