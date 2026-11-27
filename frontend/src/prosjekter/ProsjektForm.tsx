import { useId, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { forklaring } from '@/lib/request'
import type { Prosjekt, ProsjektSkjema } from './api'

type Props = {
  prosjekt?: Prosjekt
  knapp: string
  lagrer: boolean
  feil: Error | null
  children?: ReactNode
  onLagre: (skjema: ProsjektSkjema) => void
  onAvbryt?: () => void
}

export function ProsjektForm({ prosjekt, knapp, lagrer, feil, children, onLagre, onAvbryt }: Props) {
  const id = useId()
  const [navn, setNavn] = useState(prosjekt?.navn ?? '')
  const [beskrivelse, setBeskrivelse] = useState(prosjekt?.beskrivelse ?? '')

  return (
    <form
      className="flex flex-col gap-2 text-sm"
      onSubmit={(hendelse) => {
        hendelse.preventDefault()
        onLagre({ navn, beskrivelse: beskrivelse.trim() || null })
      }}
    >
      <label htmlFor={`${id}navn`}>Navn</label>
      <Input id={`${id}navn`} required pattern=".*\S.*" maxLength={200} value={navn} onChange={(e) => setNavn(e.target.value)} />
      <label htmlFor={`${id}beskrivelse`}>Beskrivelse</label>
      <Textarea id={`${id}beskrivelse`} value={beskrivelse} onChange={(e) => setBeskrivelse(e.target.value)} />
      {children}
      {feil && (
        <p role="alert" className="text-destructive">
          Prosjektet ble ikke lagret{forklaring(feil) && `. ${forklaring(feil)}`}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={lagrer}>
          {knapp}
        </Button>
        {onAvbryt && (
          <Button type="button" variant="outline" onClick={onAvbryt}>
            Avbryt
          </Button>
        )}
      </div>
    </form>
  )
}
