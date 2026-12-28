import { Avatar } from '../../../../desktop/src/renderer/src/componentes/mentor'

/** O bicho, ou a foto de quem escolheu mostrá-la. */
export function Retrato({ bicho, foto, tamanho }: { bicho: string; foto: string | null; tamanho: number }) {
  if (foto) return <img src={foto} width={tamanho} height={tamanho} alt="" className="block flex-none object-cover" />
  return (
    <span aria-hidden className="block flex-none">
      <Avatar escolha={bicho} tamanho={tamanho} />
    </span>
  )
}
