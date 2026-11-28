import type { QueryClient } from '@tanstack/react-query'
import { tiltaksdelvalg } from '@/drawing/queries'
import { eiendomsvalg, merkTegningenEndret, oppdaterForslag } from '@/eiendom/queries'
import { oppdaterPlanforslag } from '@/plans/queries'

/** Hva som må hentes på nytt etter en endring i et prosjekt. */

const køer = new WeakMap<QueryClient, Map<string, Promise<unknown>>>()

/**
 * Kjører jobbene i et prosjekt én om gangen. Alt som lagrer eller henter tiltaksdelene på nytt går her,
 * så et svar aldri skriver over det en pågående lagring viser.
 */
export function iLagringskø<T>(klient: QueryClient, prosjektId: string, jobb: () => Promise<T>) {
  const prosjekter = køer.get(klient) ?? new Map<string, Promise<unknown>>()
  køer.set(klient, prosjekter)
  const resultat = (prosjekter.get(prosjektId) ?? Promise.resolve()).then(jobb)
  prosjekter.set(
    prosjektId,
    resultat.catch(() => {}),
  )
  return resultat
}

// «Sist endret» og eiendommene på forsiden
const oppdaterProsjekter = (klient: QueryClient) => klient.invalidateQueries({ queryKey: ['prosjekter'] })

/** Etter en endring av tiltaksdelene. Kalles fra lagringskøen. */
export async function oppdaterEtterTegning(klient: QueryClient, prosjektId: string, geometriEndret: boolean) {
  if (geometriEndret) merkTegningenEndret(klient, prosjektId)
  await Promise.all([
    klient.invalidateQueries({ queryKey: tiltaksdelvalg(prosjektId).queryKey }),
    oppdaterProsjekter(klient),
  ])
  oppdaterForslag(klient, prosjektId)
  oppdaterPlanforslag(klient, prosjektId)
}

/** Etter at en eiendom er lagt til eller fjernet. Venter ikke på lagringer som pågår. */
export async function oppdaterEtterEiendom(klient: QueryClient, prosjektId: string) {
  await Promise.all([
    klient.invalidateQueries({ queryKey: eiendomsvalg(prosjektId).queryKey }),
    oppdaterProsjekter(klient),
  ])
  // Hva som ligger utenfor eiendommene
  void iLagringskø(klient, prosjektId, () =>
    klient.invalidateQueries({ queryKey: tiltaksdelvalg(prosjektId).queryKey }),
  )
  oppdaterForslag(klient, prosjektId)
  oppdaterPlanforslag(klient, prosjektId)
}
