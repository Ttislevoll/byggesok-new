import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { forklaring } from '@/lib/request'
import { endreTiltaksdel, geometrinavn, slettTiltaksdel, tiltakstyper, type Tiltaksdel } from './api'

type Props = {
  prosjektId: string
  tiltaksdel: Tiltaksdel
  onEndret: () => Promise<unknown>
}

/** Innholdet i høyre kolonne for den valgte tiltaksdelen. */
export function SelectedTiltaksdel({ prosjektId, tiltaksdel, onEndret }: Props) {
  const id = useId()
  const [navn, setNavn] = useState(tiltaksdel.navn)
  const [beskrivelse, setBeskrivelse] = useState(tiltaksdel.beskrivelse ?? '')
  const [bekrefter, setBekrefter] = useState(false)

  const endring = useMutation({
    mutationFn: () =>
      endreTiltaksdel(prosjektId, tiltaksdel.id, { navn, beskrivelse: beskrivelse.trim() || null }),
    onSuccess: onEndret,
  })
  const sletting = useMutation({ mutationFn: () => slettTiltaksdel(prosjektId, tiltaksdel.id), onSuccess: onEndret })

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        {tiltakstyper[tiltaksdel.tiltakstype]} · {geometrinavn[tiltaksdel.geometri.type]}
      </p>
      <form
        className="flex flex-col gap-2"
        onSubmit={(hendelse) => {
          hendelse.preventDefault()
          endring.mutate()
        }}
      >
        <label htmlFor={`${id}navn`}>Navn</label>
        <Input id={`${id}navn`} required pattern=".*\S.*" maxLength={200} value={navn} onChange={(e) => setNavn(e.target.value)} />
        <label htmlFor={`${id}beskrivelse`}>Beskrivelse</label>
        <Textarea id={`${id}beskrivelse`} value={beskrivelse} onChange={(e) => setBeskrivelse(e.target.value)} />
        {endring.isError && (
          <p role="alert" className="text-destructive">
            Endringen ble ikke lagret{forklaring(endring.error) && `. ${forklaring(endring.error)}`}
          </p>
        )}
        <Button type="submit" className="self-start" disabled={endring.isPending}>
          Lagre
        </Button>
      </form>
      {bekrefter ? (
        <>
          <p>Slette «{tiltaksdel.navn}»? Dette kan ikke angres.</p>
          {sletting.isError && (
            <p role="alert" className="text-destructive">
              Tiltaksdelen ble ikke slettet
            </p>
          )}
          <div className="flex gap-2">
            <Button variant="destructive" disabled={sletting.isPending} onClick={() => sletting.mutate()}>
              Ja, slett tiltaksdelen
            </Button>
            <Button variant="outline" onClick={() => setBekrefter(false)}>
              Behold
            </Button>
          </div>
        </>
      ) : (
        <Button variant="outline" className="self-start" onClick={() => setBekrefter(true)}>
          Slett tiltaksdelen
        </Button>
      )}
    </div>
  )
}
