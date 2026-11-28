import { useCallback, useMemo, useState } from 'react'
import { ingenting, useMapContent, type Kartlag } from '@/map/mapContent'
import type { Planslag } from '@/plans/kinds'

/**
 * Hvilke kartlag som vises, og hvilke planlag kartet ikke får hentet.
 * Lagres ikke: neste visning av prosjektet starter fra utgangsstillingen.
 */
export function useLayerVisibility() {
  const [synlige, setSynlige] = useState(ingenting.synlige)
  const [feil, setFeil] = useState<Partial<Record<Planslag, boolean>>>({})
  const visLag = useCallback((lag: Kartlag, synlig: boolean) => {
    setSynlige((forrige) => (forrige[lag] === synlig ? forrige : { ...forrige, [lag]: synlig }))
  }, [])
  const onPlanfeil = useCallback((plan: Planslag, feilet: boolean) => {
    setFeil((forrige) => (forrige[plan] === feilet ? forrige : { ...forrige, [plan]: feilet }))
  }, [])
  useMapContent(useMemo(() => ({ synlige, onPlanfeil }), [synlige, onPlanfeil]))
  return { synlige, visLag, feil }
}
