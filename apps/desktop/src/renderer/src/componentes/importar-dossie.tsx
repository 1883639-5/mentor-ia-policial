// SPEC 6.26 — importar e retirar o dossiê do concurso aberto (prévia dossie). Conferir não grava; só "Usar este dossiê" grava.
import { FileText } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ConferenciaDoDossie } from '../../../shared/canais'
import { pf } from '../api'
import { useEstado } from '../estado'
import { resumoDasMudancas } from '../textos'
import { Modal } from './modal'
import { Botao } from './ui'

type Escolhido = { vez: number; nome: string | null; texto: string; conferencia: ConferenciaDoDossie }
type Linha = { id: string; nome: string; detalhe: string }

function Lista({ titulo, linhas, aberta }: { titulo: string; linhas: Linha[]; aberta?: boolean }) {
  if (linhas.length === 0) return null
  return (
    <details open={aberta} className="border-t border-bd text-[13px]">
      <summary className="num cursor-pointer py-2 font-semibold">
        {titulo} ({linhas.length})
      </summary>
      <ul className="m-0 flex max-h-[220px] list-none flex-col gap-2 overflow-y-auto p-0 pb-2.5">
        {linhas.map((l) => (
          <li key={l.id}>
            <span className="[overflow-wrap:anywhere]">{l.nome}</span>
            <small className="num block text-xs text-mu">{l.detalhe}</small>
          </li>
        ))}
      </ul>
    </details>
  )
}

/** O nome do arquivo escolhido e, se ele serve, quantos tópicos traz. */
export function ArquivoDoDossie({ nome, topicos }: { nome: string; topicos?: number }) {
  return (
    <div className="flex items-center gap-2.5 rounded border border-bd bg-sf2 px-3 py-2.5 text-sm font-semibold">
      <FileText size={16} className="flex-none text-mu" aria-hidden />
      <span className="min-w-0 [overflow-wrap:anywhere]">{nome}</span>
      {topicos !== undefined && (
        <small className="num ml-auto flex-none text-xs font-normal text-mu">
          {topicos} {topicos === 1 ? 'tópico' : 'tópicos'} com incidência
        </small>
      )}
    </div>
  )
}

export function ArquivoRecusado({ erros }: { erros: string[] }) {
  return (
    <div role="alert" className="rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
      <b>Este arquivo não pode ser usado. Nada foi mudado.</b>
      <ul className="m-0 mt-1 max-h-[320px] list-disc overflow-y-auto p-0 py-0.5 pl-[18px]">
        {erros.map((e) => (
          <li key={e} className="[overflow-wrap:anywhere]">
            {e}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** O que muda ao trocar o dossiê em uso pelo do arquivo. `rodape` diz de quem são os ajustes que continuam valendo. */
export function Conferencia({ c, rodape = 'Os ajustes que você fez em Edital continuam valendo mais que o dossiê.' }: { c: Extract<ConferenciaDoDossie, { ok: true }>; rodape?: string }) {
  const { novos, alterados, retirados, itens } = c.mudancas
  const partes = resumoDasMudancas(c.mudancas)
  const listas: { titulo: string; linhas: Linha[] }[] = [
    { titulo: 'Novos', linhas: novos.map((t) => ({ id: t.id, nome: t.titulo, detalhe: t.depois })) },
    { titulo: 'Alterados', linhas: alterados.map((t) => ({ id: t.id, nome: t.titulo, detalhe: `Era: ${t.antes} → Fica: ${t.depois}` })) },
    { titulo: 'Retirados', linhas: retirados.map((t) => ({ id: t.id, nome: t.titulo, detalhe: `Era: ${t.antes}` })) },
    { titulo: 'Itens por matéria', linhas: itens.map((i) => ({ id: i.id, nome: i.nome, detalhe: `${i.antes} → ${i.depois}` })) },
    { titulo: 'Fora deste edital', linhas: c.semCorrespondencia.map((id) => ({ id, nome: id, detalhe: 'Será ignorado' })) }
  ].filter((l) => l.linhas.length > 0)
  return (
    <>
      {partes.length === 0 ? (
        <p className="m-0 text-[13.5px]">Nada muda nos tópicos.</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0">
          {partes.map((p) => (
            <li key={p.rotulo} className="flex flex-col rounded border border-bd px-3 py-2.5">
              <b className="num text-[22px] leading-tight">{p.n}</b>
              <span className="text-xs text-mu">{p.rotulo}</span>
            </li>
          ))}
        </ul>
      )}
      {c.editalDiferente && <p className="m-0 rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">Este dossiê foi feito para outra versão do edital. Confira as mudanças antes de usar.</p>}
      <div>
        {listas.map((l, i) => (
          <Lista key={l.titulo} {...l} aberta={i === 0} />
        ))}
      </div>
      <p className="m-0 text-[12.5px] text-mu">{rodape}</p>
    </>
  )
}

/** Abre a escolha do arquivo ao montar; a janela só aparece depois dela. */
export function ImportarDossie({ aoTerminar, aoFechar }: { aoTerminar(): void; aoFechar(): void }) {
  const { avisar } = useEstado()
  const [escolhido, setEscolhido] = useState<Escolhido | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const vez = useRef(0)
  const fechar = useRef(aoFechar)
  fechar.current = aoFechar

  const escolher = useCallback(async () => {
    setOcupado(true)
    let nome: string | null = null
    try {
      const arquivo = await pf('dossieEscolher')
      if (!arquivo) return fechar.current()
      nome = arquivo.nome
      setEscolhido({ vez: ++vez.current, ...arquivo, conferencia: await pf('dossieConferir', arquivo.texto) })
    } catch (e) {
      setEscolhido({ vez: ++vez.current, nome, texto: '', conferencia: { ok: false, erros: [(e as Error).message] } })
    } finally {
      setOcupado(false)
    }
  }, [])

  // o StrictMode monta duas vezes no desenvolvimento: sem a trava, abririam duas janelas do Windows
  const abriu = useRef(false)
  useEffect(() => {
    if (abriu.current) return
    abriu.current = true
    void escolher()
  }, [escolher])

  if (!escolhido) return null
  const { nome, texto, conferencia: c } = escolhido

  const usar = async (topicos: number) => {
    setOcupado(true)
    try {
      await pf('dossieGuardar', texto)
      avisar('ok', `Dossiê importado: ${topicos} ${topicos === 1 ? 'tópico' : 'tópicos'} com incidência.`)
      aoTerminar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setOcupado(false)
    }
  }

  return (
    // cada arquivo abre uma janela nova: o foco do teclado volta para dentro dela
    <Modal key={escolhido.vez} titulo="Importar dossiê" onFechar={() => !ocupado && aoFechar()}>
      {nome && <ArquivoDoDossie nome={nome} {...(c.ok ? { topicos: c.topicos } : {})} />}
      {c.ok ? <Conferencia c={c} /> : <ArquivoRecusado erros={c.erros} />}
      <div className="flex justify-end gap-2">
        <Botao disabled={ocupado} onClick={aoFechar}>
          {c.ok ? 'Cancelar' : 'Fechar'}
        </Botao>
        {c.ok ? (
          <Botao variante="primario" disabled={ocupado} onClick={() => void usar(c.topicos)}>
            Usar este dossiê
          </Botao>
        ) : (
          <Botao variante="primario" disabled={ocupado} onClick={() => void escolher()}>
            Escolher outro arquivo
          </Botao>
        )}
      </div>
    </Modal>
  )
}

export function RetirarDossie({ aoTerminar, aoFechar }: { aoTerminar(): void; aoFechar(): void }) {
  const { avisar } = useEstado()
  const [ocupado, setOcupado] = useState(false)
  const retirar = async () => {
    setOcupado(true)
    try {
      await pf('dossieRetirar')
      avisar('ok', 'Dossiê retirado.')
      aoTerminar()
    } catch (e) {
      avisar('erro', (e as Error).message)
      setOcupado(false)
    }
  }
  return (
    <Modal titulo="Retirar dossiê?" largura={560} onFechar={() => !ocupado && aoFechar()}>
      <p className="m-0 text-sm">Os tópicos voltam a contar como incidência média. Os seus ajustes em Edital continuam.</p>
      <div className="flex justify-end gap-2">
        <Botao disabled={ocupado} onClick={aoFechar}>
          Cancelar
        </Botao>
        <Botao variante="perigo" disabled={ocupado} onClick={() => void retirar()}>
          Retirar dossiê
        </Botao>
      </div>
    </Modal>
  )
}
