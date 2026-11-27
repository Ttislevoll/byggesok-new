import { useMutation } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { forklaring } from '@/lib/request'
import { geometrinavn, tiltakstyper, type Redigering, type Tiltaksdel, type TiltaksdelSkjema } from './api'

type Props = {
  tiltaksdel: Tiltaksdel
  redigering: Redigering | null
  /** Mens man tegner noe nytt, kan geometrien ikke endres */
  låst: boolean
  onRediger: (redigering: Redigering | null) => void
  onLagre: (skjema: TiltaksdelSkjema) => Promise<unknown>
  onSlett: () => Promise<unknown>
}

const redigeringsvalg: Record<Redigering, { navn: string; hjelp: string }> = {
  punkter: {
    navn: 'Endre punkter',
    hjelp: 'Dra et punkt for å flytte det, eller dra på en kant for å sette inn et nytt. Klikk på et punkt og trykk Delete for å fjerne det. En linje må ha minst to punkter, en flate tre.',
  },
  flytt: { navn: 'Flytt', hjelp: 'Dra i tiltaksdelen for å flytte den.' },
}

/** Innholdet i høyre kolonne for den valgte tiltaksdelen. */
export function SelectedTiltaksdel({ tiltaksdel, redigering, låst, onRediger, onLagre, onSlett }: Props) {
  const id = useId()
  const [navn, setNavn] = useState(tiltaksdel.navn)
  const [beskrivelse, setBeskrivelse] = useState(tiltaksdel.beskrivelse ?? '')

  const endring = useMutation({
    mutationFn: () => onLagre({ navn: navn.trim(), beskrivelse: beskrivelse.trim() || null }),
  })
  const sletting = useMutation({ mutationFn: onSlett })
  // Et punkt har ingen punkter å sette inn eller fjerne
  const valg: Redigering[] = tiltaksdel.geometri.type === 'punkt' ? ['flytt'] : ['punkter', 'flytt']

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted-foreground">
        {tiltakstyper[tiltaksdel.tiltakstype]} · {geometrinavn[tiltaksdel.geometri.type]}
      </p>
      <div className="flex flex-wrap gap-2">
        {valg.map((v) => (
          <Button
            key={v}
            variant={redigering === v ? 'default' : 'outline'}
            aria-pressed={redigering === v}
            disabled={låst}
            onClick={() => onRediger(v)}
          >
            {redigeringsvalg[v].navn}
          </Button>
        ))}
        {redigering && (
          <Button variant="outline" onClick={() => onRediger(null)}>
            Ferdig
          </Button>
        )}
      </div>
      {redigering && <p className="text-xs">{redigeringsvalg[redigering].hjelp} Esc avslutter.</p>}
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
      {sletting.isError && (
        <p role="alert" className="text-destructive">
          Tiltaksdelen ble ikke slettet
        </p>
      )}
      <Button variant="outline" className="self-start" disabled={sletting.isPending} onClick={() => sletting.mutate()}>
        Slett tiltaksdelen
      </Button>
    </div>
  )
}
