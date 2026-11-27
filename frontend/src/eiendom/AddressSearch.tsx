import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useState } from 'react'
import { Input } from '@/components/ui/input'
import { forklaring } from '@/lib/request'
import { søkAdresser, type Adressetreff } from './api'
import { useKommuner } from './queries'

const pause = 300
const minsteLengde = 3

type Props = { kommunenummer: string | null; onVelg: (treff: Adressetreff) => void }

export function AddressSearch({ kommunenummer, onVelg }: Props) {
  const id = useId()
  const [tekst, setTekst] = useState('')
  const [søketekst, setSøketekst] = useState('')
  const [åpen, setÅpen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  const kommuner = useKommuner()

  const skrevet = tekst.trim()
  useEffect(() => {
    const venter = setTimeout(() => {
      setSøketekst(skrevet)
      setAktiv(-1)
    }, pause)
    return () => clearTimeout(venter)
  }, [skrevet])

  // Gamle treff vises ikke mens man skriver videre
  const gjeldende = åpen && skrevet.length >= minsteLengde && skrevet === søketekst
  const søk = useQuery({
    queryKey: ['adresser', søketekst, kommunenummer],
    queryFn: () => søkAdresser(søketekst, kommunenummer),
    enabled: gjeldende,
    retry: false,
  })
  const treff = (gjeldende && søk.data?.treff) || []

  function velg(valgt: Adressetreff) {
    setTekst(valgt.adressetekst)
    setÅpen(false)
    onVelg(valgt)
  }

  const kommunenavn = (nummer: string) =>
    kommuner.data?.find((k) => k.kommunenummer === nummer)?.kommunenavn ?? `kommune ${nummer}`

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id}>Adresse</label>
      <Input
        id={id}
        role="combobox"
        autoComplete="off"
        aria-expanded={treff.length > 0}
        aria-controls={`${id}treff`}
        aria-activedescendant={treff[aktiv] ? `${id}${aktiv}` : undefined}
        value={tekst}
        onChange={(e) => {
          setTekst(e.target.value)
          setÅpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setÅpen(false)
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            const neste = e.key === 'ArrowDown' ? Math.min(aktiv + 1, treff.length - 1) : Math.max(aktiv - 1, 0)
            setÅpen(true)
            setAktiv(neste)
            document.getElementById(`${id}${neste}`)?.scrollIntoView?.({ block: 'nearest' })
          } else if (e.key === 'Enter' && treff[aktiv]) {
            e.preventDefault()
            velg(treff[aktiv])
          }
        }}
      />
      <ul id={`${id}treff`} role="listbox" aria-label="Adressetreff" className="max-h-64 overflow-y-auto">
        {treff.map((t, nummer) => (
          <li
            key={nummer}
            id={`${id}${nummer}`}
            role="option"
            aria-selected={nummer === aktiv}
            className="cursor-pointer rounded-md px-2 py-1 hover:bg-muted aria-selected:bg-muted"
            onClick={() => velg(t)}
          >
            {t.adressetekst}
            <span className="block text-xs text-muted-foreground">
              {t.postnummer} {t.poststed}, {kommunenavn(t.kommunenummer)}, {t.gnr}/{t.bnr}
              {t.festenr ? `/${t.festenr}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <p role="status" className="text-xs text-muted-foreground">
        {gjeldende && søk.data && søk.data.antall === 0 && 'Ingen treff'}
        {gjeldende && søk.data && søk.data.antall > treff.length &&
          `Viser ${treff.length} av ${søk.data.antall} treff. Skriv mer for å avgrense.`}
      </p>
      {gjeldende && søk.isError && (
        <p role="alert" className="text-destructive">
          {forklaring(søk.error) ?? 'Adressesøket feilet'}
        </p>
      )}
    </div>
  )
}
