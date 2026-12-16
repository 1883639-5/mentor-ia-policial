// Perfil (concurso) ativo e os brasões. docs/plano-perfis.md, Etapa 1.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PerfisVisao, PerfilVisao } from '../../shared/canais'
import { pf } from './api'

const brasoes = import.meta.glob('../../../../../data/perfis/*/brasao.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

export function Brasao({ id, className }: { id: string; className: string }) {
  return <img src={brasoes[`../../../../../data/perfis/${id}/brasao.png`]} alt="" className={`object-contain ${className}`} />
}

type Perfis = PerfisVisao & {
  atual: PerfilVisao
  /** atualiza os dias de estudo de cada perfil */
  recarregarPerfis(): Promise<void>
}

const Ctx = createContext<Perfis | null>(null)

export function ProvedorPerfis({ children }: { children: ReactNode }) {
  const [visao, setVisao] = useState<PerfisVisao | null>(null)
  const [erro, setErro] = useState('')

  const recarregarPerfis = useCallback(async () => {
    setVisao(await pf('perfisLer'))
  }, [])
  useEffect(() => {
    void recarregarPerfis().catch((e) => setErro((e as Error).message))
  }, [recarregarPerfis])

  const valor = useMemo(() => {
    const atual = visao?.disponiveis.find((p) => p.id === visao.ativo)
    return visao && atual ? { ...visao, atual, recarregarPerfis } : null
  }, [visao, recarregarPerfis])

  if (erro) return <p className="m-0 p-8 text-sm text-al-tx">{erro}</p>
  if (!valor) return <div className="h-full bg-bg" aria-busy="true" />
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function usePerfis(): Perfis {
  const v = useContext(Ctx)
  if (!v) throw new Error('usePerfis fora do ProvedorPerfis')
  return v
}

/** Frase obrigatória no primeiro uso e em Atualizações (o app usa brasões oficiais). */
export function avisoDeIndependencia(instituicoes: string[]): string {
  const com = instituicoes.map((n) => `a ${n}`)
  const lista = com.length < 2 ? com.join('') : `${com.slice(0, -1).join(', ')} ou ${com.at(-1)}`
  return `Mentor-IA Policial é um app independente de estudo, sem vínculo com ${lista}.`
}

export const nomeDoFormato = (f: 'ce' | 'me'): string => (f === 'ce' ? 'Certo ou Errado' : 'Múltipla escolha')
