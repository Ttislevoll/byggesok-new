import { Button } from '@/components/ui/button'
import { forklaring } from '@/lib/request'
import { matrikkeltekst, type Matrikkel, type Oppslag } from './api'

type Props = {
  henter: boolean
  feil: Error | null
  eiendommer: Oppslag[] | undefined
  kommunenummer: string | null
  finnes: (matrikkel: Matrikkel) => boolean
  opptatt: boolean
  onLeggTil: (eiendom: Oppslag) => void
  onLukk: () => void
}

/** Boksen ved et klikk i kartet. */
export function EiendomPopup({ henter, feil, eiendommer, ...valg }: Props) {
  return (
    <div
      role="dialog"
      aria-label="Eiendommer i punktet"
      className="flex max-h-72 w-64 flex-col gap-2 overflow-y-auto rounded-lg border bg-background p-3 text-sm shadow-lg"
    >
      {henter && <p>Henter eiendommen …</p>}
      {feil && (
        <p role="alert" className="text-destructive">
          {forklaring(feil) ?? 'Får ikke hentet eiendommen'}
        </p>
      )}
      {eiendommer?.length === 0 && <p>Fant ingen eiendom her</p>}
      {eiendommer?.map((e) => (
        <div key={matrikkeltekst(e)} className="flex flex-col gap-1">
          <p className="font-semibold">{matrikkeltekst(e)}</p>
          <p>{e.adresser.join(', ') || 'Ingen adresse'}</p>
          <p className="text-xs text-muted-foreground">{e.kommunenavn}</p>
          {valg.finnes(e) ? (
            <p>Ligger i prosjektet</p>
          ) : valg.kommunenummer && valg.kommunenummer !== e.kommunenummer ? (
            <p>Ligger i en annen kommune enn prosjektet</p>
          ) : (
            <Button size="sm" className="self-start" disabled={valg.opptatt} onClick={() => valg.onLeggTil(e)}>
              Legg til
            </Button>
          )}
        </div>
      ))}
      <Button variant="outline" size="sm" className="self-start" onClick={valg.onLukk}>
        Lukk
      </Button>
    </div>
  )
}
