import { useQuery } from '@tanstack/react-query'
import { Fragment, useCallback } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Tiltaksdeler } from '@/drawing/Tiltaksdeler'
import { ProsjektEiendommer } from '@/eiendom/ProsjektEiendommer'
import { LayerSection } from '@/layers/LayerSection'
import { useLayerVisibility } from '@/layers/useLayerVisibility'
import { hentProsjekter } from './api'
import { ProsjektDetails } from './ProsjektDetails'
import { useStartExtent } from './useStartExtent'

/** Tiltaksdelene og kartlagene deler hva som vises i kartet. */
function DrawingAndLayers({ prosjektId }: { prosjektId: string }) {
  const { synlige, visLag, feil } = useLayerVisibility()
  const visTiltaksdeler = useCallback(() => visLag('tiltaksdeler', true), [visLag])
  return (
    <>
      <Tiltaksdeler prosjektId={prosjektId} onVisLaget={visTiltaksdeler} />
      <LayerSection synlige={synlige} onVis={visLag} feil={feil} />
    </>
  )
}

function StartExtent({ prosjektId }: { prosjektId: string }) {
  useStartExtent(prosjektId)
  return null
}

export function ProsjektPage() {
  const { id } = useParams()
  const naviger = useNavigate()
  const prosjekter = useQuery({ queryKey: ['prosjekter'], queryFn: hentProsjekter })
  const prosjekt = prosjekter.data?.find((p) => p.id === id)

  if (prosjekt) {
    // key: ny tilstand for hvert prosjekt
    return (
      <Fragment key={prosjekt.id}>
        <ProsjektDetails prosjekt={prosjekt} onSlettet={() => naviger('/', { state: { slettet: true } })} />
        <ProsjektEiendommer prosjekt={prosjekt} />
        <DrawingAndLayers prosjektId={prosjekt.id} />
        <StartExtent prosjektId={prosjekt.id} />
      </Fragment>
    )
  }
  if (prosjekter.isPending) return <p className="text-sm">Henter prosjektet …</p>
  return (
    <p role="alert" className="text-sm">
      {prosjekter.isError ? 'Får ikke hentet prosjektet' : 'Prosjektet finnes ikke'}
    </p>
  )
}
