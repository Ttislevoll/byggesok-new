import { useCallback, useMemo, useState } from 'react'
import { ingenting, useMapContent, type Kartlag, type Planlag } from '@/map/mapContent'

/**
 * Hvilke kartlag som vises, og hvilke planlag kartet ikke får hentet.
 * Lagres ikke: neste visning av prosjektet starter fra utgangsstillingen.
 */
export function useLayerVisibility() {
  const [synlige, setSynlige] = useState(ingenting.synlige)
  const [feil, setFeil] = useState<Record<Planlag, boolean>>({ reguleringsplan: false, kommuneplan: false })
  const visLag = useCallback((lag: Kartlag, synlig: boolean) => {
    setSynlige((forrige) => (forrige[lag] === synlig ? forrige : { ...forrige, [lag]: synlig }))
  }, [])
  const onPlanfeil = useCallback((plan: Planlag, feilet: boolean) => {
    setFeil((forrige) => (forrige[plan] === feilet ? forrige : { ...forrige, [plan]: feilet }))
  }, [])
  useMapContent(useMemo(() => ({ synlige, onPlanfeil }), [synlige, onPlanfeil]))
  return { synlige, visLag, feil }
}
