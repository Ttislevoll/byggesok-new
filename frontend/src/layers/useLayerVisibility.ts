import { useCallback, useMemo, useState } from 'react'
import { ingenting, useMapContent, type Kartlag } from '@/map/mapContent'

/** Hvilke kartlag som vises. Lagres ikke: neste visning av prosjektet starter fra utgangsstillingen. */
export function useLayerVisibility() {
  const [synlige, setSynlige] = useState(ingenting.synlige)
  const visLag = useCallback((lag: Kartlag, synlig: boolean) => {
    setSynlige((forrige) => (forrige[lag] === synlig ? forrige : { ...forrige, [lag]: synlig }))
  }, [])
  useMapContent(useMemo(() => ({ synlige }), [synlige]))
  return { synlige, visLag }
}
