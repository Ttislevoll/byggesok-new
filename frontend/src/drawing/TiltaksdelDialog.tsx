import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/modal'
import { Textarea } from '@/components/ui/textarea'
import { forklaring } from '@/lib/request'
import { tiltakstyper, type NyTiltaksdel, type Tiltakstype } from './api'

type Props = {
  foreslått: string
  lagrer: boolean
  feil: Error | null
  onLagre: (skjema: Omit<NyTiltaksdel, 'geometri'>) => void
  onForkast: () => void
}

/** Vises rett etter at noe er tegnet. */
export function TiltaksdelDialog({ foreslått, lagrer, feil, onLagre, onForkast }: Props) {
  const id = useId()
  const [navn, setNavn] = useState(foreslått)
  const [tiltakstype, setTiltakstype] = useState<Tiltakstype>('mur')
  const [beskrivelse, setBeskrivelse] = useState('')

  return (
    <Modal tittel="Ny tiltaksdel">
      <form
        className="flex flex-col gap-2"
        onSubmit={(hendelse) => {
          hendelse.preventDefault()
          onLagre({ navn, tiltakstype, beskrivelse: beskrivelse.trim() || null })
        }}
      >
        <label htmlFor={`${id}navn`}>Navn</label>
        <Input id={`${id}navn`} required pattern=".*\S.*" maxLength={200} value={navn} onChange={(e) => setNavn(e.target.value)} />
        <label htmlFor={`${id}type`}>Tiltakstype</label>
        <select
          id={`${id}type`}
          className="h-8 rounded-lg border border-input bg-background px-2"
          value={tiltakstype}
          onChange={(e) => setTiltakstype(e.target.value as Tiltakstype)}
        >
          {Object.entries(tiltakstyper).map(([verdi, tekst]) => (
            <option key={verdi} value={verdi}>
              {tekst}
            </option>
          ))}
        </select>
        <label htmlFor={`${id}beskrivelse`}>Beskrivelse</label>
        <Textarea id={`${id}beskrivelse`} value={beskrivelse} onChange={(e) => setBeskrivelse(e.target.value)} />
        {feil && (
          <p role="alert" className="text-destructive">
            Tiltaksdelen ble ikke lagret{forklaring(feil) && `. ${forklaring(feil)}`}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" disabled={lagrer}>
            Lagre
          </Button>
          <Button type="button" variant="outline" disabled={lagrer} onClick={onForkast}>
            Forkast
          </Button>
        </div>
      </form>
    </Modal>
  )
}
