import { useQuery } from '@tanstack/react-query'
import { Fragment, useCallback, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AnalyzeTiltak } from '@/analysis/AnalyzeTiltak'
import { Tiltaksdeler } from '@/drawing/Tiltaksdeler'
import { ProsjektEiendommer } from '@/eiendom/ProsjektEiendommer'
import { LayerSection } from '@/layers/LayerSection'
import { MapNotice } from '@/layers/MapNotice'
import { useLayerVisibility } from '@/layers/useLayerVisibility'
import { PlanProposals } from '@/plans/PlanProposals'
import { hentProsjekter } from './api'
import { ProsjektDetails } from './ProsjektDetails'
import { useStartExtent } from './useStartExtent'

/** Tiltaksdelene og kartlagene deler hva som vises i kartet. */
function DrawingAndLayers({ prosjektId, children }: { prosjektId: string; children: ReactNode }) {
  const { synlige, visLag, feil, kartutsnitt } = useLayerVisibility()
  const visTiltaksdeler = useCallback(() => visLag('tiltaksdeler', true), [visLag])
  const [arbeider, setArbeider] = useState(false)
  return (
    <>
      <Tiltaksdeler prosjektId={prosjektId} onVisLaget={visTiltaksdeler} onArbeid={setArbeider} />
      {/* Mellom tegningen og kartlagene, som står nederst */}
      {children}
      <LayerSection
        synlige={synlige}
        onVis={visLag}
        feil={feil}
        kartutsnitt={kartutsnitt}
        tiltaksdelerLåst={arbeider}
      />
      <MapNotice synlige={synlige} feil={feil} />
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
        <DrawingAndLayers prosjektId={prosjekt.id}>
          <PlanProposals prosjektId={prosjekt.id} harEiendommer={prosjekt.eiendommer.length > 0} />
        </DrawingAndLayers>
        <StartExtent prosjektId={prosjekt.id} />
        <AnalyzeTiltak />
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
