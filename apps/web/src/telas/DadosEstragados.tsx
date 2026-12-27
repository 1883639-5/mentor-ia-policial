// O banco do concurso não abriu (prévia web, 7). Nada é apagado sem a confirmação.
// Nomes e brasões vêm dos arquivos embutidos, porque não há banco para perguntar.
import { useState } from 'react'
import { EDITAIS, PERFIS } from '@pf/servicos/perfis'
import { Modal } from '../../../desktop/src/renderer/src/componentes/modal'
import { Botao } from '../../../desktop/src/renderer/src/componentes/ui'
import { Brasao, nomeDoFormato } from '../../../desktop/src/renderer/src/perfil'
import { PaginaDeAviso } from './pagina-de-aviso'
import { ehVaga } from '../worker/vagas'
import { nomeDoConcurso, quandoFoi } from './textos-da-nuvem'

type Props = {
  perfil: string
  /** do concurso da pessoa, guardado fora do banco */
  nome?: string
  /** quando a nuvem recebeu a cópia deste concurso; null se ela não tem, ou não deu para perguntar */
  salvoEm: string | null
  /** há mudança daqui que não chegou à nuvem */
  faltaEnviar: boolean
  aoTentar(): void
  /** Apaga o daqui e recarrega, para a cópia da nuvem descer. */
  aoTrazer(): Promise<void>
  /** As duas rejeitam se não der para gravar a escolha; dando certo, a página recarrega. */
  aoAbrirOutro(perfil: string): Promise<void>
  aoRecomecar(): Promise<void>
}

export default function DadosEstragados({ perfil, nome: guardado, salvoEm, faltaEnviar, aoTentar, aoTrazer, aoAbrirOutro, aoRecomecar }: Props) {
  const [janela, setJanela] = useState<'outro' | 'recomecar' | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const nome = nomeDoConcurso(perfil, guardado === undefined ? {} : { [perfil]: guardado })
  // sem o banco, o edital dela também não abre: não há concurso vazio para onde voltar
  const daPessoa = ehVaga(perfil)
  const recomecar = daPessoa ? 'Excluir este concurso' : 'Começar de novo'

  const abrir = (qual: typeof janela) => () => {
    setErro('')
    setJanela(qual)
  }
  const fazer = (fn: () => Promise<void>) => () => {
    setErro('')
    setOcupado(true)
    void fn().catch((e: Error) => {
      setErro(e.message)
      setOcupado(false)
    })
  }
  const aviso = erro && (
    <p role="alert" className="m-0 text-sm text-al-tx">
      {erro}
    </p>
  )

  return (
    <PaginaDeAviso figura={<Brasao id={perfil} className="h-[88px] w-[76px]" />} titulo="Não consegui abrir os dados deste concurso">
      <b>{nome}</b>
      {salvoEm && <p className="m-0 text-[15px] text-pretty text-mu">Há uma cópia na nuvem de {quandoFoi(salvoEm, new Date().toISOString())}.</p>}
      {salvoEm && faltaEnviar && (
        <p className="m-0 w-full rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">O que você fez neste aparelho e ainda não tinha chegado à nuvem se perde ao trazer a cópia.</p>
      )}
      {janela === null && aviso}
      <div className="flex w-[280px] max-w-full flex-col gap-2">
        {salvoEm && (
          <Botao variante="primario" tamanho="lg" disabled={ocupado} onClick={fazer(aoTrazer)}>
            Trazer da nuvem
          </Botao>
        )}
        <Botao variante={salvoEm ? 'secundario' : 'primario'} tamanho="lg" onClick={aoTentar}>
          Tentar de novo
        </Botao>
        <Botao tamanho="lg" onClick={abrir('outro')}>
          Abrir outro concurso
        </Botao>
        <Botao tamanho="lg" onClick={abrir('recomecar')}>
          {recomecar}
        </Botao>
      </div>

      {janela === 'outro' && (
        <Modal titulo="Abrir outro concurso" largura={560} onFechar={abrir(null)}>
          <div className="flex flex-col gap-1">
            {PERFIS.filter((o) => o.id !== perfil && EDITAIS[o.id]).map((o) => (
              <button
                key={o.id}
                type="button"
                disabled={ocupado}
                onClick={fazer(() => aoAbrirOutro(o.id))}
                className="grid cursor-pointer grid-cols-[36px_1fr] items-center gap-3 rounded border-0 bg-transparent p-2 text-left text-tx hover:bg-hv disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Brasao id={o.id} className="h-11 w-9" />
                <span>
                  <span className="block font-bold">
                    {o.instituicao} · {o.cargo}
                  </span>
                  <span className="block text-xs text-mu">{[o.banca, nomeDoFormato(o.formato)].filter(Boolean).join(' · ')}</span>
                </span>
              </button>
            ))}
          </div>
          {aviso}
          <p className="m-0 border-t border-bd pt-3 text-xs text-mu">Os dados de {nome} ficam como estão.</p>
          <div className="flex justify-end">
            <Botao onClick={abrir(null)}>Cancelar</Botao>
          </div>
        </Modal>
      )}

      {janela === 'recomecar' && (
        <Modal titulo={`${recomecar}?`} largura={560} onFechar={abrir(null)}>
          <p className="m-0">
            {daPessoa
              ? `O edital e o que foi registrado em ${nome} são apagados neste aparelho e, em seguida, na nuvem.`
              : `Isso apaga o que foi registrado em ${nome} neste navegador.${salvoEm ? ' O que está na nuvem vira a cópia guardada.' : ''}`}{' '}
            Os outros concursos não mudam.
          </p>
          {aviso}
          <div className="flex justify-end gap-2">
            <Botao onClick={abrir(null)}>Cancelar</Botao>
            <Botao variante="perigo" disabled={ocupado} onClick={fazer(aoRecomecar)}>
              {recomecar}
            </Botao>
          </div>
        </Modal>
      )}
    </PaginaDeAviso>
  )
}
