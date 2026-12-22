// O app da web instalado no aparelho (SPEC 4.17 e 4.18): guarda o convite do navegador e diz a situação. Sem React.
import type { EstadoDaInstalacao } from '@pf/servicos/canais'
import { navegadorDe, plataformaDe } from './nuvem/aparelho'

/** O `beforeinstallprompt`, que o TypeScript não conhece. */
type Convite = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export type Instalacao = {
  ler(): EstadoDaInstalacao
  aoMudar(fn: (e: EstadoDaInstalacao) => void): () => void
  instalar(): Promise<void>
}

/** Crie antes de qualquer espera: o convite pode chegar ainda na tela de entrar. */
export function criarInstalacao(
  janela: Pick<Window, 'addEventListener' | 'matchMedia'> & { navigator: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> }
): Instalacao {
  const propria = janela.matchMedia('(display-mode: standalone)')
  const aba = janela.matchMedia('(display-mode: browser)')
  const nome = navegadorDe(janela.navigator.userAgent)
  const navegador = nome === 'Chrome' || nome === 'Edge' ? nome : 'outro'
  const plataforma = plataformaDe(janela.navigator.userAgent, janela.navigator.maxTouchPoints)
  const ouvintes = new Set<(e: EstadoDaInstalacao) => void>()
  let naJanela = propria.matches
  let convite: Convite | null = null
  let instalada = false
  let andando: Promise<void> | null = null

  const ler = (): EstadoDaInstalacao => {
    if (naJanela) return { fase: 'na-janela', plataforma }
    if (convite) return { fase: 'oferecida', plataforma }
    if (instalada) return { fase: 'instalada', plataforma }
    return { fase: 'sem-oferta', navegador, plataforma }
  }

  let avisada = ler().fase
  const avisar = (): void => {
    const estado = ler()
    if (estado.fase === avisada) return
    avisada = estado.fase
    for (const fn of [...ouvintes]) fn(estado)
  }

  // tela cheia não é nem janela própria nem aba: fica o que estava
  const olharModo = (): void => {
    if (propria.matches) naJanela = true
    else if (aba.matches) naJanela = false
    avisar()
  }
  propria.addEventListener('change', olharModo)
  aba.addEventListener('change', olharModo)

  janela.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // o botão é nosso
    convite = e as Convite
    instalada = false
    avisar()
  })
  janela.addEventListener('appinstalled', () => {
    convite = null
    instalada = true
    avisar()
  })

  /** Cada convite serve uma vez. `prompt()` tem de sair ainda dentro do clique, antes de qualquer espera. */
  async function usar(c: Convite): Promise<void> {
    try {
      await c.prompt()
      if ((await c.userChoice).outcome === 'accepted') instalada = true
    } finally {
      if (convite === c) convite = null
      andando = null
      avisar()
    }
  }

  return {
    ler,
    aoMudar(fn) {
      const ouvinte = (e: EstadoDaInstalacao): void => fn(e)
      ouvintes.add(ouvinte)
      return () => void ouvintes.delete(ouvinte)
    },
    instalar() {
      if (andando) return andando
      if (!convite) return Promise.reject(new Error('O navegador não ofereceu a instalação agora. Tente pelo menu do navegador.'))
      andando = usar(convite)
      return andando
    }
  }
}
