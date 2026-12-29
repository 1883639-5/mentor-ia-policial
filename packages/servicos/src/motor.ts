// O ciclo da mentoria: prazos de reforço, cronograma e avisos (SPEC 6.7). O que depende do lugar chega pela plataforma.
import { avaliarModoAtraso, baixarEstudosAnteriores, gerarAvaliacaoPendente, gerarMetaSemanal, lerConfig, salvarConfig, verificarPrazos, type Banco } from '@pf/database/web'
import { diaDeEstudo, FUSO } from '@pf/core-engine'

const INTERVALO_MS = 15 * 60_000
const HORA_BRIEFING = 8
const horaSP = (t: string): number => Number(new Intl.DateTimeFormat('en-US', { timeZone: FUSO, hour: 'numeric', hourCycle: 'h23' }).format(new Date(t)))

export type Motor = {
  /** Depois de qualquer mudança relevante: reavalia prazos e avisa a tela. */
  mudou(): Promise<void>
  /** Para o relógio e espera o ciclo em andamento, para o banco poder ser fechado. */
  parar(): Promise<void>
}

export type PlataformaMotor = {
  notificar(titulo: string, corpo: string): void
  emPrimeiroPlano(): boolean
  avisarTela(): void
  registrarErro(texto: string): void
  /** Fila dos ciclos do relógio (na web, a mesma dos canais). `mudou()` não passa por ela: já roda dentro de um canal. */
  emFila?<T>(fn: () => Promise<T>): Promise<T>
  agora?(): string
  /** false: o primeiro ciclo só vem no próximo intervalo */
  cicloInicial?: boolean
}

export function iniciarMotor(b: Banco, p: PlataformaMotor): Motor {
  const agora = (): string => p.agora?.() ?? new Date().toISOString()

  async function ciclo(): Promise<void> {
    const t = agora()
    const cfg = await lerConfig(b)
    if (cfg.onboardingConcluido) {
      // 6.19: a avaliação sai na primeira abertura depois que o período fecha, antes de o próximo cronograma começar.
      if (await gerarAvaliacaoPendente(b, t)) {
        p.notificar('Avaliação do cronograma', 'O Coruja terminou a sua avaliação. Abra o DelogoCon para ler.')
      }
      await gerarMetaSemanal(b, t)
      await baixarEstudosAnteriores(b, t)
      // Disponibilidade, sessões e a hora mudam a capacidade: o Modo Atraso é reavaliado a cada ciclo (6.6).
      await avaliarModoAtraso(b, t)
      for (const a of await verificarPrazos(b, t)) p.notificar(a.tipo === 'infracao' ? 'Infração de reforço' : 'Reforço nas últimas 24 h', a.texto)

      const hoje = diaDeEstudo(t)
      if (horaSP(t) >= HORA_BRIEFING && cfg.ultimaNotificacaoBriefing !== hoje) {
        await salvarConfig(b, { ultimaNotificacaoBriefing: hoje })
        // Com o app em primeiro plano o Briefing já está na tela.
        if (!p.emPrimeiroPlano()) p.notificar('Briefing do dia', 'Seus blocos de hoje estão prontos. Abra o DelogoCon.')
      }
    }
    p.avisarTela()
  }

  const registrarErro = (e: unknown): void => p.registrarErro(`motor: ${(e as Error).message}`)
  const emCurso = new Set<Promise<void>>()
  let parado = false
  const seguro = (): Promise<void> => {
    if (parado) return Promise.resolve()
    const c = ciclo().catch(registrarErro)
    emCurso.add(c)
    void c.finally(() => emCurso.delete(c))
    return c
  }
  // Só entra em `emCurso` ao sair da fila: `parar()` chamado de dentro dela travaria se esperasse quem ainda aguarda a vez.
  const doRelogio = (): void => void (p.emFila ? p.emFila(seguro) : seguro()).catch(registrarErro)
  if (p.cicloInicial !== false) doRelogio()
  const timer = setInterval(doRelogio, INTERVALO_MS)
  return {
    mudou: seguro,
    async parar() {
      parado = true
      clearInterval(timer)
      await Promise.all(emCurso)
    }
  }
}
