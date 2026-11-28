import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { tiltaksdelvalg } from '@/drawing/queries'
import type { Prosjekt } from '@/prosjekter/api'
import { fjernEiendom, leggTilEiendom, matrikkeltekst, type LagretEiendom, type NyEiendom } from './api'
import { EiendomPanel } from './EiendomPanel'
import { eiendomsvalg, oppdaterForslag } from './queries'
import { SuggestionList } from './SuggestionList'

const ingen: never[] = []

/** Eiendommene i et lagret prosjekt. */
export function ProsjektEiendommer({ prosjekt }: { prosjekt: Prosjekt }) {
  const klient = useQueryClient()
  const eiendommer = useQuery(eiendomsvalg(prosjekt.id))

  const oppdater = async () => {
    await Promise.all([
      klient.invalidateQueries({ queryKey: eiendomsvalg(prosjekt.id).queryKey }),
      klient.invalidateQueries({ queryKey: ['prosjekter'] }),
      // Hva som ligger utenfor eiendommene
      klient.invalidateQueries({ queryKey: tiltaksdelvalg(prosjekt.id).queryKey }),
    ])
    oppdaterForslag(klient, prosjekt.id)
  }
  const leggTil = async (ny: NyEiendom) => {
    const lagret = await leggTilEiendom(prosjekt.id, ny)
    await oppdater()
    return lagret
  }

  return (
    <EiendomPanel
      eiendommer={eiendommer.data ?? ingen}
      lastet={eiendommer.data !== undefined}
      listefeil={eiendommer.isError}
      kommunenummer={prosjekt.kommunenummer}
      kommunenavn={prosjekt.kommunenavn}
      leggTil={leggTil}
      infohandling={(eiendom, lukk) => (
        <RemoveEiendom
          key={eiendom.id}
          prosjektId={prosjekt.id}
          eiendom={eiendom as LagretEiendom}
          onFjernet={async () => {
            lukk()
            await oppdater()
          }}
        />
      )}
      forslagsliste={(kart) => (
        <SuggestionList
          prosjektId={prosjekt.id}
          eiendommer={eiendommer.data ?? ingen}
          kommunenummer={prosjekt.kommunenummer}
          leggTil={leggTil}
          kart={kart}
        />
      )}
    />
  )
}

type RemoveProps = { prosjektId: string; eiendom: LagretEiendom; onFjernet: () => Promise<void> }

function RemoveEiendom({ prosjektId, eiendom, onFjernet }: RemoveProps) {
  const [bekrefter, setBekrefter] = useState(false)
  const fjerning = useMutation({ mutationFn: () => fjernEiendom(prosjektId, eiendom.id), onSuccess: onFjernet })

  if (!bekrefter) {
    return (
      <Button variant="outline" onClick={() => setBekrefter(true)}>
        Fjern fra prosjektet
      </Button>
    )
  }
  return (
    <>
      <p>Fjerne {matrikkeltekst(eiendom)}? De lagrede teiggrensene slettes.</p>
      {fjerning.isError && (
        <p role="alert" className="text-destructive">
          Eiendommen ble ikke fjernet
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="destructive" disabled={fjerning.isPending} onClick={() => fjerning.mutate()}>
          Ja, fjern
        </Button>
        <Button variant="outline" onClick={() => setBekrefter(false)}>
          Avbryt
        </Button>
      </div>
    </>
  )
}
