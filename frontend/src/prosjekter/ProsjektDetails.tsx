import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { endreProsjekt, slettProsjekt, type Prosjekt, type ProsjektSkjema } from './api'
import { ProsjektForm } from './ProsjektForm'

export function ProsjektDetails({ prosjekt, onSlettet }: { prosjekt: Prosjekt; onSlettet: () => void }) {
  const klient = useQueryClient()
  const [visning, setVisning] = useState<'les' | 'endre' | 'slett'>('les')
  const oppdaterListen = () => klient.invalidateQueries({ queryKey: ['prosjekter'] })

  const endring = useMutation({
    mutationFn: (skjema: ProsjektSkjema) => endreProsjekt(prosjekt.id, skjema),
    onSuccess: async () => {
      await oppdaterListen()
      setVisning('les')
    },
  })
  const sletting = useMutation({
    mutationFn: () => slettProsjekt(prosjekt.id),
    // Naviger før listen oppdateres, ellers vises «finnes ikke» et øyeblikk
    onSuccess: () => {
      onSlettet()
      return oppdaterListen()
    },
  })

  if (visning === 'endre') {
    return (
      <ProsjektForm
        prosjekt={prosjekt}
        knapp="Lagre"
        lagrer={endring.isPending}
        feil={endring.error}
        onLagre={endring.mutate}
        onAvbryt={() => {
          endring.reset()
          setVisning('les')
        }}
      />
    )
  }

  return (
    <section className="flex flex-col gap-2 text-sm">
      <h2 className="text-base font-semibold break-words">{prosjekt.navn}</h2>
      {prosjekt.kommunenummer && (
        <p className="text-muted-foreground">
          {prosjekt.kommunenavn} kommune ({prosjekt.kommunenummer})
        </p>
      )}
      {prosjekt.beskrivelse && <p className="break-words whitespace-pre-wrap">{prosjekt.beskrivelse}</p>}

      {visning === 'slett' ? (
        <>
          <p>Slette «{prosjekt.navn}»? Dette kan ikke angres.</p>
          {sletting.isError && (
            <p role="alert" className="text-destructive">
              Prosjektet ble ikke slettet
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="destructive" disabled={sletting.isPending} onClick={() => sletting.mutate()}>
              Ja, slett
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                sletting.reset()
                setVisning('les')
              }}
            >
              Avbryt
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setVisning('endre')}>
            Endre
          </Button>
          <Button variant="outline" onClick={() => setVisning('slett')}>
            Slett
          </Button>
        </div>
      )}
    </section>
  )
}
