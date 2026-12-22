// SPEC 4.16 — o dossiê publicado de cada concurso: baixar a lista, conferir, publicar e retirar (prévia acesso, Dossiês).
import { Check, Download, Upload } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { abrirDossieGuardado, LIMITE_DOSSIE, listaParaDossie, type Dossie } from '@pf/core-engine'
import { EDITAIS, PERFIS } from '@pf/servicos/perfis'
import { ArquivoDoDossie, ArquivoRecusado, Conferencia } from '../../../../desktop/src/renderer/src/componentes/importar-dossie'
import { Modal } from '../../../../desktop/src/renderer/src/componentes/modal'
import { Botao, Cartao } from '../../../../desktop/src/renderer/src/componentes/ui'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import { Brasao } from '../../../../desktop/src/renderer/src/perfil'
import type { Nuvem, Publicado } from '../../acesso/nuvem'
import { escolherArquivos } from '../../arquivos'
import { prepararPublicacao, type Preparado } from './publicacao'
import { avisoDePublicado, diaComAno, falhaDaNuvem, topicosComIncidencia } from './textos'

const CONCURSOS = PERFIS.filter((p) => EDITAIS[p.id])

type NoAr = { fase: 'lendo' } | { fase: 'falha' } | { fase: 'lido'; publicado: Publicado | null; dossie: Dossie | null }
type Janela = { tipo: 'publicar'; vez: number; nome: string; preparado: Preparado } | { tipo: 'retirar' }

const recusado = (erro: string): Preparado => ({ conferencia: { ok: false, erros: [erro] }, arquivo: null })

function Passo({ numero, titulo, texto, children }: { numero: number; titulo: string; texto: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[28px_minmax(0,1fr)_250px] items-center gap-x-3.5 gap-y-1.5 border-t border-bd py-3 max-[700px]:grid-cols-[28px_minmax(0,1fr)]">
      <span aria-hidden className="num flex size-7 items-center justify-center rounded border border-bd2 text-[13px] font-bold">
        {numero}
      </span>
      <div>
        <h3 className="m-0 text-sm font-bold">{titulo}</h3>
        <p className="m-0 text-[13px] text-mu">{texto}</p>
      </div>
      <span className="justify-self-end max-[700px]:col-start-2 max-[700px]:justify-self-start">{children}</span>
    </li>
  )
}

export function Dossies({ nuvem, sincronizar }: { nuvem: Nuvem; sincronizar(): Promise<void> }) {
  const { avisar } = useEstado()
  const [id, setId] = useState(CONCURSOS[0]!.id)
  const [noAr, setNoAr] = useState<NoAr>({ fase: 'lendo' })
  const [janela, setJanela] = useState<Janela | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const edital = EDITAIS[id]!

  /** só a leitura mais nova vale: a pessoa pode trocar de concurso antes de a anterior voltar */
  const vez = useRef(0)
  const ler = useCallback(async () => {
    const minha = ++vez.current
    setNoAr({ fase: 'lendo' })
    let novo: NoAr
    try {
      const publicado = await nuvem.dossie(id)
      novo = { fase: 'lido', publicado, dossie: publicado && abrirDossieGuardado(publicado.arquivo) }
    } catch (e) {
      console.error(e)
      novo = { fase: 'falha' }
    }
    if (minha === vez.current) setNoAr(novo)
  }, [nuvem, id])

  useEffect(() => {
    void ler()
  }, [ler])

  const baixar = () => {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(listaParaDossie(id, edital), null, 2)], { type: 'application/json' }))
    a.download = `${id}.topicos.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const vezDoArquivo = useRef(0)
  /** Chame direto do clique: o navegador só abre o seletor assim. */
  const escolher = async () => {
    if (noAr.fase !== 'lido') return
    const [arquivo] = await escolherArquivos({ aceitar: '.json', varios: false })
    if (!arquivo) return
    let preparado: Preparado
    try {
      // antes de ler: um arquivo errado pode ter gigabytes
      preparado = arquivo.size > LIMITE_DOSSIE ? recusado('O arquivo passa de 900 KB.') : prepararPublicacao(await arquivo.text(), { id, edital }, noAr.dossie)
    } catch (e) {
      console.error(e)
      preparado = recusado('Não consegui ler o arquivo.')
    }
    setJanela({ tipo: 'publicar', vez: ++vezDoArquivo.current, nome: arquivo.name, preparado })
  }

  const gravar = async (acao: () => Promise<void>, feito: string) => {
    // sem rede antes de enviar, dá para garantir que nada mudou
    const semRede = !navigator.onLine
    setOcupado(true)
    try {
      await acao()
      avisar('ok', feito)
    } catch (e) {
      const { tipo, texto } = falhaDaNuvem(e, semRede)
      avisar(tipo, texto)
      // com "nada foi mudado", a janela fica para tentar de novo
      if (tipo === 'erro') return setOcupado(false)
    }
    setJanela(null)
    setOcupado(false)
    void sincronizar()
    await ler()
  }

  const temDossie = noAr.fase === 'lido' && noAr.publicado !== null
  const fechar = () => !ocupado && setJanela(null)

  return (
    <>
      <fieldset className="m-0 border-0 p-0">
        <legend className="sr-only">Concurso</legend>
        <div className="grid grid-cols-4 gap-3 max-[980px]:grid-cols-2">
          {CONCURSOS.map((p) => (
            <label
              key={p.id}
              className="relative flex min-h-14 cursor-pointer items-center gap-2.5 rounded border border-bd bg-sf px-3 py-2 font-semibold hover:bg-hv has-checked:border-2 has-checked:border-gold has-checked:px-[11px] has-checked:py-[7px] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gold-tx"
            >
              <input type="radio" name="concurso" value={p.id} checked={p.id === id} onChange={() => setId(p.id)} className="absolute size-px opacity-0" />
              <Brasao id={p.id} className="h-9 w-[30px]" />
              <span>
                {p.sigla} · {p.cargo}
              </span>
              {p.id === id && <Check size={16} className="ml-auto flex-none text-gold-tx" aria-hidden />}
            </label>
          ))}
        </div>
      </fieldset>

      <Cartao aria-label="Dossiê publicado" className="flex flex-col gap-3.5 p-5">
        <h2 className="m-0 font-titulo text-base font-bold">Dossiê publicado</h2>
        {noAr.fase === 'lendo' ? (
          <p role="status" className="m-0 text-mu">
            Lendo o dossiê publicado…
          </p>
        ) : noAr.fase === 'falha' ? (
          <>
            <p role="alert" className="m-0 rounded bg-al-bg px-3 py-2.5 text-[13px] text-al-tx">
              Não consegui ler o dossiê publicado. Sem ele não dá para comparar, e por isso não dá para publicar. Confira a internet e tente de novo.
            </p>
            <Botao tamanho="sm" className="self-start" onClick={() => void ler()}>
              Tentar de novo
            </Botao>
          </>
        ) : noAr.publicado ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="num m-0">
              <b className="block text-xl leading-snug">{topicosComIncidencia(noAr.dossie?.topicos.length ?? 0)}</b>
              <span className="text-[13px] text-mu">Publicado em {diaComAno(noAr.publicado.publicadoEm)}</span>
            </p>
            <Botao variante="perigo" onClick={() => setJanela({ tipo: 'retirar' })}>
              Retirar do ar
            </Botao>
          </div>
        ) : (
          <div>
            <p className="m-0 font-semibold">Nenhum dossiê publicado para este concurso.</p>
            <p className="m-0 text-[13px] text-mu">Sem dossiê, os tópicos contam como incidência média para quem não ajustou em Edital.</p>
          </div>
        )}
      </Cartao>

      <Cartao aria-label="Publicar" className="flex flex-col gap-2 p-5">
        <h2 className="m-0 font-titulo text-base font-bold">{temDossie ? 'Trocar o dossiê' : 'Publicar um dossiê'}</h2>
        <ol className="m-0 list-none p-0">
          <Passo numero={1} titulo="Baixe a lista de tópicos" texto="Traz os tópicos do edital, os campos a preencher e a instrução para colar no Gemini.">
            <Botao onClick={baixar}>
              <Download size={16} aria-hidden /> Baixar lista de tópicos
            </Botao>
          </Passo>
          <Passo numero={2} titulo="Escolha o arquivo preenchido" texto="Você confere as mudanças antes. Nada é publicado sem a sua confirmação.">
            <Botao variante={noAr.fase === 'lido' && !noAr.publicado ? 'primario' : 'secundario'} disabled={noAr.fase !== 'lido'} onClick={() => void escolher()}>
              <Upload size={16} aria-hidden /> Escolher arquivo
            </Botao>
          </Passo>
        </ol>
      </Cartao>

      {janela?.tipo === 'publicar' && (
        // cada arquivo abre uma janela nova: o foco do teclado volta para dentro dela
        <Modal key={janela.vez} titulo="Publicar dossiê" onFechar={fechar}>
          <PublicarDossie nome={janela.nome} preparado={janela.preparado} ocupado={ocupado} aoFechar={fechar} aoEscolher={() => void escolher()} aoPublicar={(arquivo, topicos) => void gravar(() => nuvem.publicarDossie(id, arquivo), avisoDePublicado(topicos))} />
        </Modal>
      )}
      {janela?.tipo === 'retirar' && (
        <Modal titulo="Retirar do ar?" largura={560} onFechar={fechar}>
          <p className="m-0 text-sm">O concurso volta a funcionar sem dossiê para todas as pessoas. O arquivo não fica guardado aqui.</p>
          <div className="flex justify-end gap-2">
            <Botao disabled={ocupado} onClick={fechar}>
              Cancelar
            </Botao>
            <Botao variante="perigo" disabled={ocupado} onClick={() => void gravar(() => nuvem.retirarDossie(id), 'Dossiê retirado.')}>
              Retirar do ar
            </Botao>
          </div>
        </Modal>
      )}
    </>
  )
}

type PublicarProps = { nome: string; preparado: Preparado; ocupado: boolean; aoFechar(): void; aoEscolher(): void; aoPublicar(arquivo: string, topicos: number): void }

function PublicarDossie({ nome, preparado: { conferencia: c, arquivo }, ocupado, aoFechar, aoEscolher, aoPublicar }: PublicarProps) {
  return (
    <>
      <ArquivoDoDossie nome={nome} {...(c.ok ? { topicos: c.topicos } : {})} />
      {c.ok ? <Conferencia c={c} rodape="Os ajustes que cada pessoa fez em Edital continuam valendo mais que o dossiê." /> : <ArquivoRecusado erros={c.erros} />}
      <div className="flex justify-end gap-2">
        <Botao disabled={ocupado} onClick={aoFechar}>
          {c.ok ? 'Cancelar' : 'Fechar'}
        </Botao>
        {c.ok && arquivo ? (
          <Botao variante="primario" disabled={ocupado} onClick={() => aoPublicar(arquivo, c.topicos)}>
            Publicar
          </Botao>
        ) : (
          <Botao variante="primario" disabled={ocupado} onClick={aoEscolher}>
            Escolher outro arquivo
          </Botao>
        )}
      </div>
    </>
  )
}
