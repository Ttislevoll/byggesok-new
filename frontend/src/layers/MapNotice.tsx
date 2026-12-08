import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { MapNoticeContext, type Feillag, type Synlighet } from '@/map/mapContent'

type Props = {
  synlige: Synlighet
  /** Lagene der kartbildet uteble */
  feil: Partial<Record<Feillag, boolean>>
}

/** Sier fra øverst i kartet når bakgrunnskartet eller eiendomsgrensene ikke kommer. Planlagene sier fra i sin rad. */
export function MapNotice({ synlige, feil }: Props) {
  const plass = useContext(MapNoticeContext)
  const meldinger = [
    feil.bakgrunnskart && 'Får ikke hentet bakgrunnskartet',
    synlige.eiendomsgrenser && feil.eiendomsgrenser && 'Får ikke hentet eiendomsgrenser',
  ].filter(Boolean)
  if (!plass || meldinger.length === 0) return null
  return createPortal(
    <div role="alert" className="rounded-md border border-destructive bg-background px-3 py-1.5 text-sm text-destructive shadow">
      {meldinger.map((melding) => (
        <p key={melding as string}>{melding}</p>
      ))}
    </div>,
    plass,
  )
}
