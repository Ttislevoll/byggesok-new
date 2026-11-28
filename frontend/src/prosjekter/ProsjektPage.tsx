import { useQuery } from '@tanstack/react-query'
import { Fragment } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Tiltaksdeler } from '@/drawing/Tiltaksdeler'
import { ProsjektEiendommer } from '@/eiendom/ProsjektEiendommer'
import { PlanProposals } from '@/plans/PlanProposals'
import { hentProsjekter } from './api'
import { ProsjektDetails } from './ProsjektDetails'
import { useStartExtent } from './useStartExtent'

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
        <Tiltaksdeler prosjektId={prosjekt.id} />
        <PlanProposals prosjektId={prosjekt.id} harEiendommer={prosjekt.eiendommer.length > 0} />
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
