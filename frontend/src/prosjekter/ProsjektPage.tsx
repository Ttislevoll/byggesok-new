import { useQuery } from '@tanstack/react-query'
import { Fragment } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ProsjektEiendommer } from '@/eiendom/ProsjektEiendommer'
import { hentProsjekter } from './api'
import { ProsjektDetails } from './ProsjektDetails'

export function ProsjektPage() {
  const { id } = useParams()
  const naviger = useNavigate()
  const prosjekter = useQuery({ queryKey: ['prosjekter'], queryFn: hentProsjekter })
  const prosjekt = prosjekter.data?.find((p) => p.id === id)

  if (prosjekt) {
    // key: ny tilstand for hvert prosjekt
    return (
      <Fragment key={prosjekt.id}>
        <ProsjektDetails prosjekt={prosjekt} onSlettet={() => naviger('/')} />
        <ProsjektEiendommer prosjekt={prosjekt} />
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
