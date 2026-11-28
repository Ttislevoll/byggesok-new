import { useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import type { Planforslag } from './api'
import { planforslagsvalg } from './queries'

const slagtekst: Record<Planforslag['slag'], string> = {
  reguleringsplan: 'Reguleringsplan',
  kommuneplan: 'Kommuneplan',
}

type Props = {
  prosjektId: string
  harEiendommer: boolean
}

/**
 * Planforslag som berører prosjektet. Skjult når ingenting er funnet. Sjekken kan bomme,
 * så det sies aldri at det ikke finnes noen.
 */
export function PlanProposals({ prosjektId, harEiendommer }: Props) {
  const hentet = useQuery(planforslagsvalg(prosjektId))
  const harTiltaksdeler = (useQuery(tiltaksdelvalg(prosjektId)).data?.length ?? 0) > 0

  const rader = hentet.data?.planforslag ?? []
  const ufullstendig = hentet.data?.ufullstendig ?? false
  const henter = hentet.isPending && hentet.isFetching
  // Et tomt prosjekt har ingenting å sjekke
  if (!harEiendommer && !harTiltaksdeler) return null
  if (!hentet.isError && !henter && !ufullstendig && rader.length === 0) return null

  return (
    <section aria-label="Planforslag" className="flex flex-col items-start gap-2 text-sm">
      <h2 className="text-base font-semibold">Planforslag</h2>
      {henter && <p role="status">Sjekker planforslag …</p>}
      {!henter && hentet.isFetching && !hentet.isError && (rader.length > 0 || ufullstendig) && (
        <p role="status">Sjekker planforslag på nytt …</p>
      )}
      {hentet.isError && (
        <p role="alert" className="text-destructive">
          Får ikke sjekket planforslag
        </p>
      )}
      {ufullstendig && (
        <p role="alert" className="text-destructive">
          Svaret er ufullstendig. Det kan være flere planforslag.
        </p>
      )}
      {(hentet.isError || ufullstendig) && (
        <Button variant="outline" size="sm" disabled={hentet.isFetching} onClick={() => void hentet.refetch()}>
          Prøv igjen
        </Button>
      )}
      {rader.length > 0 && (
        <>
          <ul aria-label="Planforslag" className="flex w-full flex-col gap-1">
            {rader.map((p) => (
              <li
                key={`${p.slag} ${p.kommunenummer} ${p.planId ?? p.plannavn} ${p.status}`}
                className="rounded-md border bg-background px-2 py-1 break-words"
              >
                <p>{p.plannavn ?? 'Uten plannavn'}</p>
                <p className="text-xs text-muted-foreground">
                  Plan-ID {p.planId ?? 'ukjent'} · {slagtekst[p.slag]}
                </p>
                <p className="text-xs text-muted-foreground">Planstatus: {p.status}</p>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Sjekken tar prøver i punkter og kan bomme på små planområder.</p>
          <p className="text-xs text-muted-foreground">Kilde: Direktoratet for byggkvalitet og kommunene</p>
        </>
      )}
    </section>
  )
}
