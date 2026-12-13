import { useQuery } from '@tanstack/react-query'
import { useCallback, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AnalyzeTiltak } from '@/analysis/AnalyzeTiltak'
import { Tiltaksdeler, type Valgforespørsel } from '@/drawing/Tiltaksdeler'
import { ProsjektEiendommer } from '@/eiendom/ProsjektEiendommer'
import { LayerSection } from '@/layers/LayerSection'
import { MapNotice } from '@/layers/MapNotice'
import { useLayerVisibility } from '@/layers/useLayerVisibility'
import { PlanProposals } from '@/plans/PlanProposals'
import { hentProsjekter, type Prosjekt } from './api'
import { ProsjektDetails } from './ProsjektDetails'
import { useStartExtent } from './useStartExtent'

/** Tiltaksdelene og kartlagene deler hva som vises i kartet. */
function DrawingAndLayers({
  prosjektId,
  valgforespørsel,
  children,
}: {
  prosjektId: string
  valgforespørsel: Valgforespørsel | null
  children: ReactNode
}) {
  const { synlige, visLag, feil, kartutsnitt } = useLayerVisibility()
  const visTiltaksdeler = useCallback(() => visLag('tiltaksdeler', true), [visLag])
  const [arbeider, setArbeider] = useState(false)
  return (
    <>
      <Tiltaksdeler
        prosjektId={prosjektId}
        onVisLaget={visTiltaksdeler}
        onArbeid={setArbeider}
        valgforespørsel={valgforespørsel}
      />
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

/** Prosjektet som er åpent. Tilstanden hører til prosjektet, ikke til siden. */
function OpenProsjekt({ prosjekt }: { prosjekt: Prosjekt }) {
  const naviger = useNavigate()
  const [valgforespørsel, setValgforespørsel] = useState<Valgforespørsel | null>(null)
  return (
    <>
      <ProsjektDetails prosjekt={prosjekt} onSlettet={() => naviger('/', { state: { slettet: true } })} />
      <ProsjektEiendommer prosjekt={prosjekt} />
      <DrawingAndLayers prosjektId={prosjekt.id} valgforespørsel={valgforespørsel}>
        <PlanProposals prosjektId={prosjekt.id} harEiendommer={prosjekt.eiendommer.length > 0} />
      </DrawingAndLayers>
      <StartExtent prosjektId={prosjekt.id} />
      <AnalyzeTiltak
        prosjektId={prosjekt.id}
        onVelg={(id) => setValgforespørsel((forrige) => ({ id, nr: (forrige?.nr ?? 0) + 1 }))}
      />
    </>
  )
}

function StartExtent({ prosjektId }: { prosjektId: string }) {
  useStartExtent(prosjektId)
  return null
}

export function ProsjektPage() {
  const { id } = useParams()
  const prosjekter = useQuery({ queryKey: ['prosjekter'], queryFn: hentProsjekter })
  const prosjekt = prosjekter.data?.find((p) => p.id === id)

  if (prosjekt) {
    // key: ny tilstand for hvert prosjekt
    return <OpenProsjekt key={prosjekt.id} prosjekt={prosjekt} />
  }
  if (prosjekter.isPending) return <p className="text-sm">Henter prosjektet …</p>
  return (
    <p role="alert" className="text-sm">
      {prosjekter.isError ? 'Får ikke hentet prosjektet' : 'Prosjektet finnes ikke'}
    </p>
  )
}
