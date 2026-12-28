// O que a ficha da pessoa deve ter: os mesmos números que o Perfil mostra (SPEC 6.37).
import { apelidoSugerido, montarNumeros } from '@pf/core-engine'
import type { ConteudoDaFicha } from '@pf/servicos/canais'
import { useEffect, useMemo, useState } from 'react'
import { useColegas } from '../../../../desktop/src/renderer/src/colegas'
import { useDesafios } from '../../../../desktop/src/renderer/src/componentes/desafio'
import { useConquistas } from '../../../../desktop/src/renderer/src/componentes/premio'
import { useEstado } from '../../../../desktop/src/renderer/src/estado'
import { usePerfis } from '../../../../desktop/src/renderer/src/perfil'

const LADO = 128

/** Uma cópia pequena: a foto guardada tem até 200 KB, e a lista traz a de todos os colegas. */
async function reduzir(foto: string): Promise<string> {
  const img = new Image()
  img.src = foto
  await img.decode()
  const tela = document.createElement('canvas')
  tela.width = tela.height = LADO
  tela.getContext('2d')!.drawImage(img, 0, 0, LADO, LADO)
  return tela.toDataURL('image/jpeg', 0.82)
}

/** null enquanto carrega. */
export function useMeuConteudo(): ConteudoDaFicha | null {
  const { config } = useEstado()
  const { ativo, disponiveis } = usePerfis()
  const c = useConquistas()
  const { dados } = useDesafios()
  const original = config?.avatar === 'foto' ? (config.fotoAvatar ?? null) : null
  const [reduzida, setReduzida] = useState<{ de: string; foto: string | null } | null>(null)

  useEffect(() => {
    if (!original) return
    let valendo = true
    reduzir(original).then(
      (foto) => valendo && setReduzida({ de: original, foto }),
      // foto que o navegador não abre: fica o bicho
      () => valendo && setReduzida({ de: original, foto: null })
    )
    return () => void (valendo = false)
  }, [original])

  const foco = disponiveis.find((p) => p.id === ativo)
  const nomeDoFoco = foco ? `${foco.sigla} · ${foco.cargo}`.slice(0, 60) : null
  const bicho = config && config.avatar !== 'foto' ? config.avatar : 'onca'
  const nome = apelidoSugerido(config?.nome ?? '', window.pf.recursos.conta?.nome ?? '')
  return useMemo(() => {
    if (!config || !c || !dados) return null
    if (original && reduzida?.de !== original) return null
    const { minutos, questoes, diasNaSequencia } = c.totais
    return {
      nome,
      bicho,
      foto: original ? reduzida!.foto : null,
      foco: nomeDoFoco,
      numeros: montarNumeros({ divisas: c.divisas, minutos, questoes, sequencia: diasNaSequencia, trilhas: c.trilhas, cumpridos: dados.cumpridos.map((d) => d.desafio) })
    }
  }, [config, c, dados, original, reduzida, nome, bicho, nomeDoFoco])
}

function Oferecer() {
  const conteudo = useMeuConteudo()
  useEffect(() => {
    if (conteudo) window.pf.colegas!.oferecer(conteudo)
  }, [conteudo])
  return null
}

/** Quem saiu não calcula nada; a tela Colegas precisa dos números antes, para o exemplo. No começo do uso, ainda não há o que mostrar. */
export function ManterFicha() {
  const { tela, config } = useEstado()
  const fase = useColegas()?.fase
  return config?.onboardingConcluido && (fase !== 'fora' || tela === 'colegas') ? <Oferecer /> : null
}
