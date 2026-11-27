import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Matrikkel } from './api'
import { useKommuner } from './queries'

type Props = {
  kommunenummer: string
  /** Prosjektet har kommune, og den kan ikke endres */
  låst: boolean
  onKommune: (kommunenummer: string) => void
  onSøk: (matrikkel: Matrikkel) => void
}

export function MatrikkelSearch({ kommunenummer, låst, onKommune, onSøk }: Props) {
  const id = useId()
  const kommuner = useKommuner()
  const [gnr, setGnr] = useState('')
  const [bnr, setBnr] = useState('')
  const [festenr, setFestenr] = useState('')

  const tallfelt = (navn: string, verdi: string, sett: (verdi: string) => void, påkrevd = true) => (
    <label className="flex flex-col gap-1">
      {navn}
      <Input type="number" min={1} step={1} required={påkrevd} value={verdi} onChange={(e) => sett(e.target.value)} />
    </label>
  )

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(hendelse) => {
        hendelse.preventDefault()
        onSøk({ kommunenummer, gnr: Number(gnr), bnr: Number(bnr), festenr: Number(festenr) })
      }}
    >
      <label htmlFor={`${id}kommune`}>Kommune</label>
      <select
        id={`${id}kommune`}
        required
        disabled={låst}
        className="h-8 rounded-lg border border-input bg-transparent px-2 disabled:opacity-50"
        value={kommuner.data ? kommunenummer : ''}
        onChange={(e) => onKommune(e.target.value)}
      >
        <option value="">Velg kommune</option>
        {kommuner.data?.map((k) => (
          <option key={k.kommunenummer} value={k.kommunenummer}>
            {k.kommunenavn} ({k.kommunenummer}, {k.fylkesnavn})
          </option>
        ))}
      </select>
      {kommuner.isError && (
        <p role="alert" className="text-destructive">
          Får ikke hentet kommunene
        </p>
      )}
      <div className="grid grid-cols-3 gap-2">
        {tallfelt('Gnr', gnr, setGnr)}
        {tallfelt('Bnr', bnr, setBnr)}
        {tallfelt('Festenr', festenr, setFestenr, false)}
      </div>
      <Button type="submit" variant="outline" className="self-start">
        Søk
      </Button>
    </form>
  )
}
