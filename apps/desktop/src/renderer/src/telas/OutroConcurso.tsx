// Subir edital: do PDF ao concurso da pessoa (desenho de 2026-12-27, seção 4). Cobre o app inteiro, também antes do primeiro uso.
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { LIMITES_EDITAL, type EditalDaPessoa } from '@pf/core-engine'
import type { FalhaDaLeitura, Rascunho, RespostaDaLeitura } from '../../../shared/canais'
import { Conferir } from '../componentes/edital-da-pessoa/conferir'
import { CartaoDoAviso, Moldura } from '../componentes/edital-da-pessoa/moldura'
import { EscolherCargo } from '../componentes/edital-da-pessoa/passo-cargo'
import { EscolherPdf, Lendo, PdfAberto, type Fase } from '../componentes/edital-da-pessoa/passo-pdf'
import { avisoDaFalha, LIMITE_DE_CONCURSOS, type AcaoDoAviso } from '../componentes/edital-da-pessoa/textos'
import { Modal } from '../componentes/modal'
import { Botao } from '../componentes/ui'
import { useEstado } from '../estado'
import { usePerfis } from '../perfil'
import { chaveLocal } from '../recursos'
import { useVoltar } from '../voltar'

/** `refazer`: repete o passo que falhou. */
type Vista = { v: 'pdf' } | { v: 'cargo' } | { v: 'conferir' } | { v: 'lendo'; fase: Fase } | { v: 'aviso'; falha: FalhaDaLeitura; fase: Fase; refazer(): void }

/** Os 18 anos são confirmados uma vez por aparelho. */
const chaveDaIdade = (): string => chaveLocal('pf.maior-de-18')
const vistaDo = (r: Rascunho | null): Vista => ({ v: r?.edital ? 'conferir' : r?.cargos ? 'cargo' : 'pdf' })

function Tela({ children, aoSoltar }: { children: ReactNode; aoSoltar?(e: DragEvent): void }) {
  return (
    <main
      onDragOver={(e) => e.preventDefault()}
      onDrop={aoSoltar ?? ((e) => e.preventDefault())}
      className="fundo-pontos h-full overflow-y-auto text-tx toque:pt-[env(safe-area-inset-top)] toque:pr-[env(safe-area-inset-right)] toque:pb-[env(safe-area-inset-bottom)] toque:pl-[env(safe-area-inset-left)]"
    >
      <div className="p-8 celular:p-2">{children}</div>
    </main>
  )
}

function Subir() {
  const api = window.pf.concursoDaPessoa!
  const { abrirOutroConcurso, criarConcurso, avisar } = useEstado()
  const { disponiveis } = usePerfis()
  const cheio = disponiveis.filter((p) => p.daPessoa).length >= LIMITES_EDITAL.concursos
  /** undefined: ainda lendo o que está guardado */
  const [r, setR] = useState<Rascunho | null | undefined>()
  const [vista, setVista] = useState<Vista>({ v: 'pdf' })
  const [confirmado, setConfirmado] = useState(() => localStorage.getItem(chaveDaIdade()) === '1')
  const [marcado, setMarcado] = useState(confirmado)
  const [descartando, setDescartando] = useState(false)
  /** o PDF saiu da memória (a página foi recarregada): a página que a pessoa queria abrir */
  const [pedindoPdf, setPedindoPdf] = useState<number | null>(null)
  /** Sobe a cada leitura, e quando ela é cancelada: a resposta de uma leitura antiga não muda a tela. */
  const vez = useRef(0)

  const sair = () => abrirOutroConcurso(null)
  useEffect(() => {
    api
      .rascunho()
      .then((g) => (setR(g), setVista(vistaDo(g))))
      .catch((e: Error) => (avisar('erro', e.message), setR(null)))
    return () => {
      vez.current++
      api.cancelar()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function ler(fase: Fase, antes: Vista, fn: () => Promise<RespostaDaLeitura | null>, seguir: (novo: Rascunho) => void, naHora = true): Promise<void> {
    const minha = ++vez.current
    if (naHora) setVista({ v: 'lendo', fase })
    try {
      const x = await fn()
      if (vez.current !== minha) return
      if (!x) return setVista(antes)
      if (!x.ok) return setVista({ v: 'aviso', falha: x.falha, fase, refazer: () => void ler(fase, antes, fn, seguir, naHora) })
      setR(x.valor)
      seguir(x.valor)
    } catch (e) {
      if (vez.current !== minha) return
      avisar('erro', (e as Error).message)
      setVista(antes)
    }
  }
  const lerConteudo = (de: Rascunho, cargo: string) => void ler(2, vistaDo(de), () => api.lerConteudo(de, cargo), () => setVista({ v: 'conferir' }))
  const lerCargos = (de: Rascunho) => void ler(1, { v: 'pdf' }, () => api.lerCargos(de), (novo) => (novo.cargo ? lerConteudo(novo, novo.cargo) : setVista({ v: 'cargo' })))

  /** `continuar`: o PDF do rascunho voltou à memória, e o passo que precisava dele segue. */
  function escolher(o: { solto?: File; de?: Rascunho; continuar?: () => void } = {}): void {
    if (!confirmado) {
      localStorage.setItem(chaveDaIdade(), '1')
      setConfirmado(true)
    }
    const antes: Vista = vista.v === 'aviso' ? vistaDo(r ?? null) : vista
    void ler(
      0,
      antes,
      () => api.escolherPdf({ ...(o.de && { de: o.de }), ...(o.solto && { solto: o.solto }), aoEscolher: () => setVista({ v: 'lendo', fase: 0 }) }),
      (novo) => (o.continuar ? o.continuar() : novo.digitalizado ? setVista({ v: 'pdf' }) : lerCargos(novo)),
      false
    )
  }
  const cancelar = () => {
    vez.current++
    api.cancelar()
    setVista(vistaDo(r ?? null))
  }
  const descartar = () => {
    setDescartando(false)
    api
      .guardarRascunho(null)
      .then(() => (setR(null), setVista({ v: 'pdf' })))
      .catch((e: Error) => avisar('erro', e.message))
  }
  // só o que custou uma leitura pede confirmação
  const pedirDescarte = () => (r?.cargos ? setDescartando(true) : descartar())

  const editar = (edital: EditalDaPessoa) => {
    const novo = { ...r!, edital }
    setR(novo)
    api.guardarRascunho(novo).catch((e: Error) => avisar('erro', e.message))
  }
  const abrirPdf = (pagina: number) => {
    if (!api.abrirPdf(pagina)) setPedindoPdf(pagina)
  }
  const devolverPdf = async () => {
    const x = await api.escolherPdf({ de: r! }).catch((e: Error) => (avisar('erro', e.message), null))
    if (!x) return
    if (!x.ok) return avisar('erro', avisoDaFalha(x.falha).texto)
    setPedindoPdf(null)
    avisar('ok', 'PDF aberto de novo. Toque no botão da página outra vez.')
  }

  const fechar = () => (vista.v === 'lendo' ? cancelar() : undefined, sair())
  const voltar = () => {
    if (vista.v === 'lendo') cancelar()
    else if (vista.v === 'aviso') setVista(vistaDo(r ?? null))
    else if (vista.v === 'cargo') setVista({ v: 'pdf' })
    else sair()
  }
  useVoltar(true, voltar)

  const soltar = (e: DragEvent) => {
    // em qualquer lugar da tela: fora da caixa, o navegador abriria o arquivo no lugar do app
    e.preventDefault()
    const solto = e.dataTransfer.files[0]
    if (!solto || cheio || vista.v !== 'pdf') return
    if (!marcado) return avisar('erro', 'Marque que você tem 18 anos ou mais antes de escolher o PDF.')
    escolher({ solto })
  }
  const noAviso = (a: AcaoDoAviso) => {
    if (vista.v !== 'aviso') return
    if (a === 'entendi') setVista(vistaDo(r ?? null))
    else if (a === 'de-novo') vista.refazer()
    else if (a === 'o-mesmo' && r) escolher({ de: r, continuar: vista.fase === 0 ? () => setVista(vistaDo(r)) : vista.refazer })
    else escolher()
  }

  const conteudo = () => {
    if (r === undefined) return <div aria-busy="true" />
    if (cheio)
      return (
        <Moldura titulo="Subir edital" passo={0} onFechar={sair}>
          <CartaoDoAviso aviso={LIMITE_DE_CONCURSOS} onAcao={sair} />
        </Moldura>
      )
    if (vista.v === 'lendo')
      return (
        <Moldura key="lendo" titulo="Lendo o edital" passo={vista.fase === 2 ? 1 : 0} onFechar={fechar}>
          <Lendo r={r} fase={vista.fase} onCancelar={cancelar} />
        </Moldura>
      )
    if (vista.v === 'aviso')
      return (
        <Moldura key="aviso" titulo="Subir edital" passo={vista.fase === 2 ? 1 : 0} onFechar={fechar}>
          <CartaoDoAviso aviso={avisoDaFalha(vista.falha)} onAcao={noAviso} />
        </Moldura>
      )
    if (vista.v === 'cargo' && r)
      return (
        <Moldura key="cargo" titulo="Qual é o seu cargo?" passo={1} onFechar={fechar}>
          <EscolherCargo r={r} onVoltar={voltar} onDescartar={pedirDescarte} onContinuar={(cargo) => lerConteudo(r, cargo)} />
        </Moldura>
      )
    if (vista.v === 'conferir' && r)
      return (
        <Conferir
          e={r.edital!}
          onMudar={editar}
          digitalizado={r.digitalizado}
          paginas={r.paginas}
          onAbrirPdf={abrirPdf}
          onFechar={sair}
          onDesistir={pedirDescarte}
          onPronto={async () => {
            const erro = await criarConcurso(r.edital!)
            if (erro) avisar('erro', erro)
          }}
        />
      )
    return (
      <Moldura key="pdf" titulo="Subir edital" passo={0} onFechar={fechar}>
        {r ? (
          <PdfAberto r={r} onTrocar={() => escolher()} onDescartar={pedirDescarte} onLer={() => (r.cargos ? setVista({ v: 'cargo' }) : lerCargos(r))} />
        ) : (
          <EscolherPdf adulto={{ confirmado, marcado }} onAdulto={setMarcado} onEscolher={() => escolher()} />
        )}
      </Moldura>
    )
  }

  return (
    <Tela aoSoltar={soltar}>
      {conteudo()}
      {descartando && (
        <Modal titulo="Descartar este edital?" onFechar={() => setDescartando(false)} largura={440}>
          <p className="m-0 text-sm">O que já foi lido e corrigido sai deste aparelho. Para usar este edital, será preciso ler o PDF de novo.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setDescartando(false)}>Cancelar</Botao>
            <Botao variante="perigo" onClick={descartar}>
              Descartar
            </Botao>
          </div>
        </Modal>
      )}
      {pedindoPdf !== null && (
        <Modal titulo="Preciso do PDF de novo" onFechar={() => setPedindoPdf(null)} largura={440}>
          <p className="m-0 text-sm">A página foi recarregada, e o arquivo não fica guardado. Escolha o mesmo PDF para abrir a página {pedindoPdf}.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setPedindoPdf(null)}>Cancelar</Botao>
            <Botao variante="primario" onClick={() => void devolverPdf()}>
              Escolher o PDF
            </Botao>
          </div>
        </Modal>
      )}
    </Tela>
  )
}

/** A mesma tela de conferir, sobre o edital do concurso aberto. Nada muda até "Salvar edital". */
function Corrigir() {
  const api = window.pf.concursoDaPessoa!
  const { abrirOutroConcurso, recarregar, avisar } = useEstado()
  const { recarregarPerfis } = usePerfis()
  const [lido, setLido] = useState<{ edital: EditalDaPessoa; presos: Record<string, string> } | null>(null)
  const [novo, setNovo] = useState<EditalDaPessoa | null>(null)
  const [saindo, setSaindo] = useState(false)

  const sair = () => abrirOutroConcurso(null)
  useEffect(() => {
    void api.ler().then((x) => (x.ok ? setLido(x.valor) : (avisar('erro', x.erro), sair())))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const pedirSaida = () => (novo ? setSaindo(true) : sair())
  useVoltar(true, pedirSaida)

  if (!lido) return <Tela>{null}</Tela>
  const salvar = async () => {
    const x = await api.corrigir(novo ?? lido.edital)
    if (!x.ok) return avisar('erro', x.erro)
    await Promise.all([recarregar(), recarregarPerfis()]).catch(() => undefined)
    avisar('ok', 'Edital corrigido.')
    sair()
  }
  return (
    <Tela>
      <Conferir corrigindo e={novo ?? lido.edital} presos={lido.presos} onMudar={setNovo} onFechar={pedirSaida} onDesistir={pedirSaida} onPronto={salvar} />
      {saindo && (
        <Modal titulo="Sair sem salvar?" onFechar={() => setSaindo(false)} largura={440}>
          <p className="m-0 text-sm">As correções que você fez agora se perdem. O edital continua como estava.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Botao onClick={() => setSaindo(false)}>Continuar corrigindo</Botao>
            <Botao variante="perigo" onClick={sair}>
              Sair sem salvar
            </Botao>
          </div>
        </Modal>
      )}
    </Tela>
  )
}

export function OutroConcurso() {
  return useEstado().outroConcurso === 'corrigir' ? <Corrigir /> : <Subir />
}
