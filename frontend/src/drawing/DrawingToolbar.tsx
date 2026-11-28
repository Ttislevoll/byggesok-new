import { Button } from '@/components/ui/button'
import { geometrinavn, type Geometri, type Geometritype } from './api'
import { målenavn, type Måletype } from './measure'
import { MeasureResult } from './MeasureResult'

type Props = {
  verktøy: Geometritype | null
  måling: Måletype | null
  /** Det som er målt, vises under verktøylinjen */
  målt?: Geometri | null
  onMål: (måling: Måletype | null) => void
  /** Kartet er nært nok til å begynne å tegne */
  nærNok: boolean
  melding: string | null
  onVelg: (verktøy: Geometritype | null) => void
  /** `null` når det ikke er noe å angre */
  onAngre: (() => void) | null
  onGjørOm: (() => void) | null
}

/** Verktøylinjen på kartet. */
export function DrawingToolbar({ verktøy, måling, målt, nærNok, melding, onVelg, onMål, onAngre, onGjørOm }: Props) {
  return (
    <div className="absolute top-2 right-2 flex max-w-[calc(100%-24rem)] flex-col items-end gap-1">
      <div role="toolbar" aria-label="Tegn, mål og angre" className="flex flex-wrap justify-end gap-1 rounded-lg border bg-background/90 p-1">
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
        {(Object.keys(målenavn) as Måletype[]).map((type, i) => (
          <Button
            key={type}
            size="sm"
            className={i === 0 ? 'ml-2' : undefined}
            variant={måling === type ? 'default' : 'outline'}
            aria-pressed={måling === type}
            onClick={() => onMål(måling === type ? null : type)}
          >
            {målenavn[type]}
          </Button>
        ))}
        <Button size="sm" variant="outline" className="ml-2" title="Ctrl+Z" disabled={!onAngre} onClick={() => onAngre?.()}>
          Angre
        </Button>
        <Button size="sm" variant="outline" title="Ctrl+Y" disabled={!onGjørOm} onClick={() => onGjørOm?.()}>
          Gjør om
        </Button>
      </div>
      {verktøy && (
        <p className="rounded-md border bg-background/90 px-2 py-1 text-xs">
          Esc avbryter{verktøy !== 'punkt' && ', Backspace fjerner siste punkt, dobbeltklikk avslutter'}
        </p>
      )}
      {måling && (
        <p className="rounded-md border bg-background/90 px-2 py-1 text-xs">
          Esc avslutter, Backspace fjerner siste punkt, dobbeltklikk fullfører
        </p>
      )}
      {måling && målt && <MeasureResult type={måling} geometri={målt} />}
      {melding && (
        <p role="alert" className="max-w-64 rounded-md border bg-background px-2 py-1 text-xs text-destructive">
          {melding}
        </p>
      )}
    </div>
  )
}
