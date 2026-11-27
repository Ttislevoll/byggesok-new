import type { Geometri } from './api'
import { harKryssendeKanter } from './geometry'
import { beregnedeMål, formaterAreal, formaterLengde, type Måletype } from './measure'

/** Tallene for en måling. Sidelengdene står på kartet. */
export function MeasureResult({ type, geometri }: { type: Måletype; geometri: Geometri }) {
  // Under tegning er ringen ikke alltid lukket, og hjørnene kan ligge oppå hverandre
  const hjørner = geometri.type === 'flate' ? new Set(geometri.koordinater[0].map((p) => p.join())).size : 0
  if (type === 'areal' && hjørner < 3) return null
  const mål = beregnedeMål(geometri)
  if (!mål) return null
  const krysser = geometri.type === 'flate' && harKryssendeKanter(geometri.koordinater[0])

  return (
    <div role="status" className="rounded-md border bg-background/90 px-2 py-1 text-xs tabular-nums">
      {'lengde' in mål ? (
        <p>Totalt: {formaterLengde(mål.lengde)}</p>
      ) : (
        <>
          <p>{krysser ? 'Kantene krysser hverandre, så arealet vises ikke' : `Areal: ${formaterAreal(mål.grunnflate)}`}</p>
          <p>Omkrets: {formaterLengde(mål.omkrets)}</p>
        </>
      )}
      <p className="text-muted-foreground">ikke oppmålt</p>
    </div>
  )
}
