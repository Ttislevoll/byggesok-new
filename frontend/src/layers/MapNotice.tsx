import { useContext } from 'react'
import { createPortal } from 'react-dom'
import { MapNoticeContext } from '@/map/mapContent'
import { kartmeldinger, type Kartmeldinger } from './mapErrors'

/** Sier fra øverst i kartet når bakgrunnskartet eller eiendomsgrensene ikke kommer. Planlagene sier fra i sin rad. */
export function MapNotice(props: Kartmeldinger) {
  const plass = useContext(MapNoticeContext)
  const meldinger = Object.values(kartmeldinger(props)).filter((melding) => melding !== null)
  if (!plass || meldinger.length === 0) return null
  return createPortal(
    <div role="alert" className="rounded-md border border-destructive bg-background px-3 py-1.5 text-sm text-destructive shadow">
      {meldinger.map((melding) => (
        <p key={melding}>{melding}</p>
      ))}
    </div>,
    plass,
  )
}
