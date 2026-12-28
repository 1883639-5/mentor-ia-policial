// Perfil (concurso) ativo e os brasões. docs/plano-perfis.md, Etapa 1.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PerfisVisao, PerfilVisao } from '../../shared/canais'
import { pf } from './api'

const brasoes = import.meta.glob('../../../../../data/perfis/*/brasao.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>

/** O concurso que a pessoa criou não tem brasão: usa o emblema neutro do app. */
export function Emblema({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 48 58" aria-hidden className={className}>
      <path d="M24 2 45 9v21c0 13-9 21-21 26C12 51 3 43 3 30V9z" className="fill-fed-bg stroke-gold" strokeWidth="2.5" />
      <path d="m13 27 11-8 11 8M13 37l11-8 11 8" fill="none" className="stroke-gold" strokeWidth="4" />
    </svg>
  )
}

export function Brasao({ id, className }: { id: string; className: string }) {
  const imagem = brasoes[`../../../../../data/perfis/${id}/brasao.png`]
  if (!imagem) return <Emblema className={className} />
  return <img src={imagem} alt="" className={`object-contain ${className}`} />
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
  return `DelogoCon é um app independente de estudo, sem vínculo com ${lista}.`
}

export const nomeDoFormato = (f: 'ce' | 'me'): string => (f === 'ce' ? 'Certo ou Errado' : 'Múltipla escolha')
