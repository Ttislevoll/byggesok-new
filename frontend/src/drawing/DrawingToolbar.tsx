import { Button } from '@/components/ui/button'
import { geometrinavn, type Geometritype } from './api'

type Props = {
  verktøy: Geometritype | null
  /** Kartet er nært nok til å begynne å tegne */
  nærNok: boolean
  melding: string | null
  onVelg: (verktøy: Geometritype | null) => void
}

/** Verktøylinjen på kartet. */
export function DrawingToolbar({ verktøy, nærNok, melding, onVelg }: Props) {
  return (
    <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
      <div role="toolbar" aria-label="Tegn" className="flex gap-1 rounded-lg border bg-background/90 p-1">
        {(Object.keys(geometrinavn) as Geometritype[]).map((type) => (
          <Button
            key={type}
            size="sm"
            variant={verktøy === type ? 'default' : 'outline'}
            aria-pressed={verktøy === type}
            // Et valgt verktøy kan slås av selv om man har zoomet ut
            disabled={!nærNok && verktøy !== type}
            onClick={() => onVelg(verktøy === type ? null : type)}
          >
            {geometrinavn[type]}
          </Button>
        ))}
      </div>
      {verktøy && (
        <p className="rounded-md border bg-background/90 px-2 py-1 text-xs">
          Esc avbryter{verktøy !== 'punkt' && ', Backspace fjerner siste punkt, dobbeltklikk avslutter'}
        </p>
      )}
      {melding && (
        <p role="alert" className="max-w-64 rounded-md border bg-background px-2 py-1 text-xs text-destructive">
          {melding}
        </p>
      )}
    </div>
  )
}
