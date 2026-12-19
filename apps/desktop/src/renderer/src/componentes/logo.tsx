/** Marca do DelogoCon: um D com visto. Na interface segue o texto e a cor do tema; o ícone do Windows tem a sua própria arte. */
export function Logo({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="116 84 312 344" fill="none" strokeWidth="36" aria-hidden className="shrink-0">
      <path d="M160 128 H256 A128 128 0 0 1 256 384 H160 Z" className="stroke-tx" />
      <path d="M206 262 L246 300 L318 214" className="stroke-gold-tx" />
    </svg>
  )
}

/** Nome em duas cores: "Delogo" no texto do tema e "Con" em dourado. */
export function NomeDoApp({ className = '' }: { className?: string }) {
  return (
    <span className={`font-titulo font-extrabold tracking-[-0.2px] ${className}`}>
      Delogo<span className="text-gold-tx">Con</span>
    </span>
  )
}
