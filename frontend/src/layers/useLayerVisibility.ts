import { useCallback, useMemo, useState } from 'react'
import { ingenting, useMapContent, type Kartlag } from '@/map/mapContent'
import type { Kartutsnitt } from '@/map/mapSetup'
import type { Planslag } from '@/plans/kinds'

/**
 * Hvilke kartlag som vises, hvilke planlag kartet ikke får hentet, og utsnittet tegnforklaringene gjelder.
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
  const [kartutsnitt, setKartutsnitt] = useState<Kartutsnitt | null>(null)
  useMapContent(
    useMemo(() => ({ synlige, onPlanfeil, onKartutsnitt: setKartutsnitt }), [synlige, onPlanfeil]),
  )
  return { synlige, visLag, feil, kartutsnitt }
}
