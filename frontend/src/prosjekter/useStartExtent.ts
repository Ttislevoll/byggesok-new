import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { punkterI } from '@/drawing/geometry'
import { tiltaksdelvalg } from '@/drawing/queries'
import { eiendomsvalg } from '@/eiendom/queries'
import { useMapContent } from '@/map/mapContent'

/** Et åpnet prosjekt zoomer til eiendommene og tiltaksdelene sine, én gang. */
export function useStartExtent(prosjektId: string) {
  const eiendommer = useQuery(eiendomsvalg(prosjektId))
  const tiltaksdeler = useQuery(tiltaksdelvalg(prosjektId))
  const [punkter, setPunkter] = useState<number[][] | null>(null)

  if (!punkter && !eiendommer.isPending && !tiltaksdeler.isPending) {
    setPunkter([
      ...(eiendommer.data ?? []).flatMap((e) => e.teiger.flatMap((t) => t.koordinater[0])),
      ...(tiltaksdeler.data ?? []).flatMap((d) => punkterI(d.geometri)),
    ])
  }

  useMapContent(useMemo(() => ({ startutsnitt: punkter }), [punkter]))
}
