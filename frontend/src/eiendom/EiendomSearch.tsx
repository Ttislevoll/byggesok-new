import { useQuery } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { forklaring } from '@/lib/request'
import { matrikkeltekst, søkAdresser, type Adressetreff, type Matrikkel } from './api'
import { useKommuner } from './queries'

const pause = 300
const minsteLengde = 3

type Props = {
  /** Prosjektets kommune. Begrenser søket når den er satt. */
  kommunenummer: string | null
  /** Eiendommen ligger allerede i prosjektet */
  finnes: (matrikkel: Matrikkel) => boolean
  /** Et tillegg pågår */
  opptatt: boolean
  onVelg: (matrikkel: Matrikkel) => void
  onLeggTil: (matrikkel: Matrikkel) => void
}

const matrikkel = ({ kommunenummer, gnr, bnr, festenr }: Adressetreff) => ({ kommunenummer, gnr, bnr, festenr })

export function EiendomSearch({ kommunenummer, finnes, opptatt, onVelg, onLeggTil }: Props) {
  const id = useId()
  const [tekst, setTekst] = useState('')
  const [søketekst, setSøketekst] = useState('')
  const [åpen, setÅpen] = useState(false)
  const [aktiv, setAktiv] = useState(-1)
  const kommuner = useKommuner()
  const element = useRef<HTMLElement>(null)

  // Trefflisten ligger over kartet. Fokus kan ikke brukes: kartet stopper det ved klikk.
  useEffect(() => {
    const utenfor = (e: PointerEvent) => {
      if (!element.current?.contains(e.target as Node)) setÅpen(false)
    }
    document.addEventListener('pointerdown', utenfor, true)
    return () => document.removeEventListener('pointerdown', utenfor, true)
  }, [])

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
  const svar = gjeldende ? søk.data : undefined
  const treff = svar?.treff ?? []

  function velg(valgt: Adressetreff) {
    setTekst(valgt.adressetekst ?? matrikkeltekst(valgt))
    setÅpen(false)
    onVelg(matrikkel(valgt))
  }

  const kommunenavn = (nummer: string) =>
    kommuner.data?.find((k) => k.kommunenummer === nummer)?.kommunenavn ?? `kommune ${nummer}`

  return (
    <section ref={element} aria-label="Eiendomssøk" className="flex flex-col text-sm">
      <Input
        role="combobox"
        aria-label="Adresse eller gnr/bnr"
        placeholder="Søk etter eiendom (adresse, gnr/bnr)"
        autoComplete="off"
        aria-expanded={treff.length > 0}
        aria-controls={`${id}treff`}
        aria-activedescendant={treff[aktiv] ? `${id}${aktiv}` : undefined}
        value={tekst}
        onClick={() => setÅpen(true)}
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
      <ul id={`${id}treff`} role="listbox" aria-label="Treff" className="max-h-64 overflow-y-auto">
        {treff.map((t, nummer) => (
          <li key={nummer} role="presentation" className="flex items-center gap-2">
            <div
              id={`${id}${nummer}`}
              role="option"
              aria-selected={nummer === aktiv}
              className="flex-1 cursor-pointer rounded-md bg-background px-2 py-1 hover:bg-muted aria-selected:bg-muted"
              onClick={() => velg(t)}
            >
              {t.adressetekst ?? 'Ingen adresse'}
              <span className="block text-xs text-muted-foreground">
                {t.postnummer} {t.poststed}
                {t.poststed && ', '}
                {kommunenavn(t.kommunenummer)}, {t.gnr}/{t.bnr}
                {t.festenr ? `/${t.festenr}` : ''}
              </span>
            </div>
            {finnes(t) ? (
              <span className="text-xs text-muted-foreground">Ligger i prosjektet</span>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-describedby={`${id}${nummer}`}
                disabled={opptatt}
                onClick={() => onLeggTil(matrikkel(t))}
              >
                Legg til
              </Button>
            )}
          </li>
        ))}
      </ul>
      <div role="status" className="text-xs text-muted-foreground">
        {svar && svar.antall === 0 && <p>Ingen treff</p>}
        {svar && svar.antall > treff.length && (
          <p>{`Viser ${treff.length} av ${svar.antall} treff. Skriv mer for å avgrense.`}</p>
        )}
        {svar?.merknad && <p>{svar.merknad}</p>}
      </div>
      {gjeldende && søk.isError && (
        <p role="alert" className="text-destructive">
          {forklaring(søk.error) ?? 'Søket feilet'}
        </p>
      )}
    </section>
  )
}
