import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

type Props = {
  /** Meldingene vises når de har en tekst */
  henter?: string | false
  feil?: string | false
  ufullstendig?: string | false
  /** Uten den vises ingen «Prøv igjen» */
  onPrøvIgjen?: (() => unknown) | false
  /** Det hentes allerede */
  opptatt: boolean
  /** Står mellom feilen og meldingen om ufullstendig svar */
  children?: ReactNode
}

/** Hvordan det går med et svar fra en offentlig kilde. */
export function SourceStatus({ henter, feil, ufullstendig, onPrøvIgjen, opptatt, children }: Props) {
  return (
    <>
      {henter && <p role="status">{henter}</p>}
      {feil && (
        <p role="alert" className="text-destructive">
          {feil}
        </p>
      )}
      {children}
      {ufullstendig && (
        <p role="alert" className="text-destructive">
          {ufullstendig}
        </p>
      )}
      {onPrøvIgjen && (
        <Button variant="outline" size="sm" disabled={opptatt} onClick={() => void onPrøvIgjen()}>
          Prøv igjen
        </Button>
      )}
    </>
  )
}
