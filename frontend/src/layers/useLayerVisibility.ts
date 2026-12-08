import { useCallback, useMemo, useState } from 'react'
import { ingenting, useMapContent, type Feillag, type Kartlag } from '@/map/mapContent'
import type { Kartutsnitt } from '@/map/mapSetup'

/**
 * Hvilke kartlag som vises, hvilke lag kartet ikke får hentet, og utsnittet tegnforklaringene gjelder.
 * Lagres ikke: neste visning av prosjektet starter fra utgangsstillingen.
 */
export function useLayerVisibility() {
  const [synlige, setSynlige] = useState(ingenting.synlige)
  const [feil, setFeil] = useState<Partial<Record<Feillag, boolean>>>({})
  const visLag = useCallback((lag: Kartlag, synlig: boolean) => {
    setSynlige((forrige) => (forrige[lag] === synlig ? forrige : { ...forrige, [lag]: synlig }))
  }, [])
  const onKartfeil = useCallback((lag: Feillag, feilet: boolean) => {
    setFeil((forrige) => (forrige[lag] === feilet ? forrige : { ...forrige, [lag]: feilet }))
  }, [])
  const [kartutsnitt, setKartutsnitt] = useState<Kartutsnitt | null>(null)
  useMapContent(
    useMemo(() => ({ synlige, onKartfeil, onKartutsnitt: setKartutsnitt }), [synlige, onKartfeil]),
  )
  return { synlige, visLag, feil, kartutsnitt }
}
