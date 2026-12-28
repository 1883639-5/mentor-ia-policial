import { MotionConfig } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Avisos } from './componentes/avisos'
import { JanelaBizu } from './componentes/bizu/janela'
import { BarraTopo } from './componentes/barra-topo'
import { EstudoManual } from './componentes/estudo-manual'
import { BarraLateral } from './componentes/navegacao'
import { BarraInferior, FolhaRegistrar, Trilho } from './componentes/navegacao-toque'
import { Paleta } from './componentes/paleta'
import { Premios } from './componentes/premio'
import { cx } from './componentes/ui'
import { ProvedorEstado, useEstado } from './estado'
import { useFormato } from './formato-tela'
import { useVoltar } from './voltar'
import { ProvedorPerfis, usePerfis } from './perfil'
import { Arena } from './telas/Arena'
import { Atualizacoes } from './telas/Atualizacoes'
import { TelaAvaliacao } from './telas/Avaliacao'
import { TelaAjuda } from './telas/Ajuda'
import { Bateria } from './telas/Bateria'
import { TelaBizus } from './telas/Bizus'
import { Briefing } from './telas/Briefing'
import { CadernoErros } from './telas/CadernoErros'
import { Concurso } from './telas/Concurso'
import { Conquistas } from './telas/Conquistas'
import { Configuracoes } from './telas/Configuracoes'
import { Edital } from './telas/Edital'
import { Foco } from './telas/Foco'
import { Historico } from './telas/Historico'
import { Mais } from './telas/Mais'
import { Materiais } from './telas/Materiais'
import { Onboarding } from './telas/Onboarding'
import { OutroConcurso } from './telas/OutroConcurso'
import { Paineis } from './telas/Paineis'
import { Perfil } from './telas/Perfil'
import { recursos } from './recursos'
import { Semana } from './telas/Semana'
import { Simulados } from './telas/Simulados'

function Atalhos() {
  const { navegar, alternarTema, setPaletaAberta, paletaAberta, abrirAjuda } = useEstado()
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      // com o Bizu aberto, Ctrl+B é negrito e nenhum atalho troca de tela por trás dele
      if (document.querySelector('[data-bizu-aberto]')) return
      if (e.key === 'F1' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
        e.preventDefault()
        setPaletaAberta(false)
        abrirAjuda()
        return
      }
      if (!e.ctrlKey || e.altKey) return
      const k = e.key.toLowerCase()
      let feito = true
      if (k === 'k' && !e.shiftKey) setPaletaAberta(!paletaAberta)
      else if (k === 'l' && e.shiftKey) alternarTema()
      else if (e.shiftKey) feito = false
      else if (k === '1') navegar('briefing')
      else if (k === '2') navegar('foco')
      else if (k === '3') navegar('semana')
      else if (k === '4') navegar('arena')
      else if (k === '5') navegar('paineis')
      else if (k === '6') navegar('materiais')
      else if (k === '7') navegar('historico')
      else if (k === 'b') navegar('bateria')
      else if (k === 'e') navegar('caderno')
      else if (k === 's') navegar('simulados')
      else feito = false
      if (feito) {
        e.preventDefault()
        if (k !== 'k') setPaletaAberta(false)
      }
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [navegar, alternarTema, setPaletaAberta, paletaAberta, abrirAjuda])
  return null
}

/** No celular e no tablet, voltar numa tela leva ao Hoje. Vem antes de tudo na árvore, para a entrada dela ficar embaixo das janelas. */
function VoltarParaHoje() {
  const { tela, navegar } = useEstado()
  useVoltar(tela !== 'briefing', () => navegar('briefing'))
  return null
}

/**
 * O que só a web tem, já pronto: o Windows não leva o código.
 * `administracao`: a tela de quem administra. `privacidade`: o fim do cartão Conta, em Configurações (SPEC 6.29).
 * `colegas`: a tela Colegas. `recado`: o aviso de recado novo, em qualquer tela (SPEC 6.37).
 */
type Props = { administracao?: ReactNode; privacidade?: ReactNode; colegas?: ReactNode; recado?: ReactNode }

/** Um aviso que vem de antes de o app montar (a cópia da nuvem que foi trocada). */
function AvisoAoAbrir({ texto }: { texto: string }) {
  const { avisar } = useEstado()
  const dado = useRef(false)
  useEffect(() => {
    if (dado.current) return
    dado.current = true
    avisar('ok', texto)
  }, [avisar, texto])
  return null
}

function Conteudo({ administracao, privacidade, colegas }: Props) {
  const { config, tela, navegar, bizu, fecharBizu, outroConcurso } = useEstado()
  const formato = useFormato()
  // o que o botão Registrar abriu mora aqui, e não na barra: girar o aparelho troca a barra pelo trilho
  const [registro, setRegistro] = useState<'folha' | 'tempo' | null>(null)
  const abrirRegistro = () => setRegistro('folha')
  // o Mais só existe no celular e no tablet
  useEffect(() => {
    if (formato === 'computador' && tela === 'mais') navegar('briefing')
  }, [formato, tela, navegar])
  if (!config) return <div className="h-full bg-bg" aria-busy="true" />
  if (outroConcurso) return <OutroConcurso />
  if (!config.onboardingConcluido) return <Onboarding />
  return (
    <div className="fundo-pontos flex h-full text-tx toque:pr-[env(safe-area-inset-right)] toque:pl-[env(safe-area-inset-left)]">
      <VoltarParaHoje />
      <Atalhos />
      {formato === 'computador' && <BarraLateral />}
      <div className="flex min-w-0 flex-1 flex-col">
        <BarraTopo />
        {/* o <main> fica no mesmo lugar da árvore nos três formatos: é o que segura o formulário ao girar.
            No computador a linha em volta não desenha nada (contents). */}
        <div className={formato === 'computador' ? 'contents' : cx('flex min-h-0 flex-1', formato === 'tablet' && 'pb-[var(--pe)]')}>
        {formato === 'tablet' && <Trilho onRegistrar={abrirRegistro} />}
        <main className="min-h-0 flex-1 overflow-y-auto toque:min-w-0">
          <div key={tela} className={cx('an-tela mx-auto flex flex-col gap-4 py-7 celular:px-3.5 celular:py-4', tela === 'semana' ? 'max-w-[1280px] px-7' : 'max-w-[1100px] px-9')}>
            {tela === 'briefing' && <Briefing />}
            {tela === 'semana' && <Semana />}
            {tela === 'foco' && <Foco />}
            {tela === 'arena' && <Arena />}
            {tela === 'paineis' && <Paineis />}
            {tela === 'avaliacao' && <TelaAvaliacao />}
            {tela === 'materiais' && (recursos().materiais ? <Materiais /> : <TelaBizus />)}
            {tela === 'historico' && <Historico />}
            {tela === 'bateria' && <Bateria />}
            {tela === 'caderno' && <CadernoErros />}
            {tela === 'simulados' && <Simulados />}
            {tela === 'concurso' && <Concurso />}
            {tela === 'edital' && <Edital />}
            {tela === 'config' && <Configuracoes privacidade={privacidade} />}
            {tela === 'ajuda' && <TelaAjuda />}
            {tela === 'atualizacoes' && <Atualizacoes />}
            {tela === 'conquistas' && <Conquistas />}
            {tela === 'colegas' && colegas}
            {tela === 'perfil' && <Perfil />}
            {tela === 'administracao' && administracao}
            {tela === 'mais' && <Mais />}
          </div>
        </main>
        </div>
        {formato === 'celular' && <BarraInferior onRegistrar={abrirRegistro} />}
      </div>
      {registro === 'folha' && <FolhaRegistrar onFechar={() => setRegistro((r) => (r === 'folha' ? null : r))} onTempo={() => setRegistro('tempo')} />}
      {registro === 'tempo' && <EstudoManual onFechar={() => setRegistro(null)} onSalvo={() => setRegistro(null)} />}
      <Paleta />
      <Premios />
      {bizu && <JanelaBizu alvo={bizu} onFechar={fecharBizu} />}
    </div>
  )
}

function DoPerfil({ administracao, privacidade, colegas, recado, aviso }: Props & { aviso?: string }) {
  const { ativo } = usePerfis()
  return (
    <ProvedorEstado perfilId={ativo}>
      <Conteudo administracao={administracao} privacidade={privacidade} colegas={colegas} />
      <Avisos recado={recado} />
      {aviso && <AvisoAoAbrir texto={aviso} />}
    </ProvedorEstado>
  )
}

/** `aviso`: aparece uma vez, quando o app abre. */
export function App({ administracao, privacidade, aviso }: Props & { aviso?: string }) {
  return (
    <MotionConfig reducedMotion="user">
      <ProvedorPerfis>
        <DoPerfil administracao={administracao} privacidade={privacidade} aviso={aviso} />
      </ProvedorPerfis>
    </MotionConfig>
  )
}
