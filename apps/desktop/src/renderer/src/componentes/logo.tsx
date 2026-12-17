/** Marca do DelogoCon: um D com visto dourado sobre fundo escuro. Os traços são da marca, não do tema. */
export function Logo({ tamanho = 22 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 512 512" aria-hidden className="shrink-0">
      <rect width="512" height="512" rx="112" fill="#0b0e14" />
      <path d="M160 128 H256 A128 128 0 0 1 256 384 H160 Z" fill="none" stroke="#e6e8ec" strokeWidth="28" strokeLinejoin="round" />
      <path d="M206 262 L246 300 L318 214" fill="none" stroke="#d4af37" strokeWidth="30" strokeLinecap="round" strokeLinejoin="round" />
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
