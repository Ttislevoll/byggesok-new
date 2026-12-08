import { useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { RightColumnContext } from '@/map/mapContent'

/**
 * Nederst i høyre kolonne. Analysen kommer i milepæl 2, så knappen sier bare at ingenting er kontrollert.
 * Meldingen lagres ikke og står til man forlater prosjektet.
 */
export function AnalyzeTiltak() {
  const høyre = useContext(RightColumnContext)
  const [trykket, setTrykket] = useState(false)
  if (!høyre) return null
  return createPortal(
    <section aria-label="Analyse" className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-neutral-200 pt-2 text-sm">
      {trykket && (
        <p role="status" className="rounded-md border bg-background p-2">
          Analyse er ikke tilgjengelig ennå. Ingenting i prosjektet er kontrollert.
        </p>
      )}
      <Button onClick={() => setTrykket(true)}>Analyser tiltak</Button>
    </section>,
    høyre,
  )
}
