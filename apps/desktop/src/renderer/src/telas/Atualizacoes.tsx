// Versão instalada, versão baixada e o que mudou em cada uma (prévia p4-atualizacoes).
import { useState } from 'react'
import type { VersaoListada } from '@pf/core-engine'
import { pf } from '../api'
import { recursos } from '../recursos'
import { Botao, cx, Titulo } from '../componentes/ui'
import { useEstado } from '../estado'
import { avisoDeIndependencia, usePerfis } from '../perfil'

const FUSO = 'America/Sao_Paulo'

const TIPOS = {
  novidade: { nome: 'Novidade', cor: 'bg-ok-bg text-ok-tx' },
  melhoria: { nome: 'Melhoria', cor: 'bg-fed-bg text-fed-tx' },
  correcao: { nome: 'Correção', cor: 'bg-neutro-bg text-tx' }
} as const

/** "hoje às 14:32" ou "em 15/12 às 14:32" */
function quandoProcurou(iso: string): string {
  const dia = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: FUSO })
  const hora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: FUSO }).format(new Date(iso))
  const d = dia.format(new Date(iso))
  return d === dia.format(new Date()) ? `hoje às ${hora}` : `em ${d.slice(0, 5)} às ${hora}`
}

/** "8 de janeiro"; com o ano quando não é o ano corrente. */
function dataDaVersao(data: string): string {
  const outroAno = data.slice(0, 4) !== String(new Date().getFullYear())
  return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', year: outroAno ? 'numeric' : undefined, timeZone: 'UTC' }).format(new Date(`${data}T12:00:00Z`))
}

function Versao({ v }: { v: VersaoListada }) {
  return (
    <li className="grid grid-cols-[130px_1fr] gap-[18px] celular:grid-cols-1 celular:gap-2 border-t border-bd py-3.5">
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <h2 className="num m-0 text-[15px] font-bold">{v.versao}</h2>
          {v.nova && <span className="rounded bg-gold-bg px-2 py-0.5 text-[11px] font-semibold text-gold-tx">nova</span>}
        </div>
        {v.data && <span className="text-xs text-mu">{dataDaVersao(v.data)}</span>}
      </div>
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[13.5px]">
        {v.itens.map((i) => (
          <li key={i.texto} className="grid grid-cols-[86px_1fr] items-baseline gap-2">
            <span className={cx('w-fit rounded px-2 py-0.5 text-[11px] font-semibold', TIPOS[i.tipo].cor)}>{TIPOS[i.tipo].nome}</span>
            <span>{i.texto}</span>
          </li>
        ))}
      </ul>
    </li>
  )
}

export function Atualizacoes() {
  const { atualizacao, atualizacaoAdiada, adiarAtualizacao, avisar } = useEstado()
  const { instituicoes } = usePerfis()
  const [instalando, setInstalando] = useState(false)
  if (!atualizacao) return null
  const { estado, versaoAtual, versoes } = atualizacao

  const instalar = (): void => {
    setInstalando(true)
    void pf('atualizacaoInstalar').catch((e) => {
      avisar('erro', (e as Error).message)
      setInstalando(false)
    })
  }
  const botaoInstalar = (
    <Botao variante="primario" disabled={instalando} onClick={instalar}>
      {instalando ? 'Fazendo o backup…' : 'Reiniciar e atualizar'}
    </Botao>
  )

  return (
    <>
      <Titulo>O que há de novo</Titulo>

      {estado.fase === 'pronta' && (
        <section role="status" className="flex flex-wrap items-center gap-[18px] rounded-xl border border-gold bg-gold-bg px-[18px] py-4">
          <div className="flex min-w-[260px] flex-1 flex-col gap-0.5">
            <b className="font-titulo text-base text-gold-tx">Versão {estado.versao} pronta para instalar</b>
            <span className="text-[13px] text-tx">
              {atualizacaoAdiada ? 'Ela será instalada quando você fechar o app.' : 'Baixada em segundo plano. Antes de instalar, o Mentor faz um backup dos seus dados.'}
            </span>
          </div>
          {botaoInstalar}
          {!atualizacaoAdiada && <Botao onClick={adiarAtualizacao}>Depois</Botao>}
        </section>
      )}

      {estado.fase === 'baixando' && (
        <section className="flex flex-col gap-2 rounded-xl border border-bd bg-sf px-[18px] py-4">
          <b className="font-titulo text-base">
            Baixando a versão {estado.versao}… <span className="num">{estado.percentual}%</span>
          </b>
          <progress aria-label={`Download da versão ${estado.versao}`} max={100} value={estado.percentual} className="h-1.5 w-full accent-gold" />
        </section>
      )}

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-mu">
        <span>
          Você usa a <span className="num text-tx">{versaoAtual}</span>
        </span>
        {estado.procuradoEm && <span>· procurou {quandoProcurou(estado.procuradoEm)}</span>}
        <span role="status">{estado.fase === 'em-dia' ? '· é a versão mais recente' : ''}</span>
        {estado.fase === 'indisponivel' ? (
          <span>· a atualização automática funciona só no app instalado</span>
        ) : (
          estado.fase !== 'pronta' &&
          recursos().atualizacao && (
            <Botao tamanho="sm" disabled={estado.fase === 'procurando' || estado.fase === 'baixando'} onClick={() => void pf('atualizacaoProcurar').catch((e) => avisar('erro', (e as Error).message))}>
              {estado.fase === 'procurando' ? 'Procurando…' : 'Procurar agora'}
            </Botao>
          )
        )}
      </div>

      {estado.fase === 'erro' && (
        <p role="alert" className="m-0 rounded-lg bg-al-bg px-3.5 py-2.5 text-[13px] text-al-tx">
          {estado.mensagem}
        </p>
      )}

      {versoes.length ? (
        <ul className="m-0 flex max-w-[900px] list-none flex-col p-0">
          {versoes.map((v) => (
            <Versao key={v.versao} v={v} />
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-mu">As novidades aparecem aqui a partir da primeira versão publicada.</p>
      )}

      <p className="m-0 mt-4 text-[11.5px] leading-[1.45] text-mu">{avisoDeIndependencia(instituicoes)} Código aberto no GitHub.</p>
    </>
  )
}
