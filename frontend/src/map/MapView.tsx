import { defaults as standardKontroller } from 'ol/control/defaults'
import { defaults as standardInteraksjoner } from 'ol/interaction/defaults'
import Map from 'ol/Map'
import 'ol/ol.css'
import { useEffect, useRef, useState } from 'react'
import type { MapContent } from './mapContent'
import { lagBakgrunnskart, lagKartvisning, lagTeiglag, norge, teigFeatures, utstrekning } from './mapSetup'
import { formaterKoordinat } from './coordinate'

export function MapView({ lagrede, forhåndsvisning, utsnitt }: MapContent) {
  const [lag] = useState(() => ({ lagrede: lagTeiglag('lagrede'), forhåndsvisning: lagTeiglag('forhåndsvisning') }))
  const kartet = useRef<Map>(null)
  const element = useRef<HTMLDivElement>(null)
  const [peker, setPeker] = useState<number[] | null>(null)

  useEffect(() => {
    const kart = new Map({
      target: element.current!,
      layers: [lagBakgrunnskart(), lag.lagrede, lag.forhåndsvisning],
      view: lagKartvisning(),
      // Må settes selv om det er standardvalg: elementet har tabIndex for piltastene,
      // og da krever Map ellers fokus før musa virker, så første dra blir ignorert.
      // Kartet skal ikke kunne roteres.
      interactions: standardInteraksjoner({ altShiftDragRotate: false, pinchRotate: false }),
      controls: standardKontroller({
        rotate: false,
        zoomOptions: { zoomInTipLabel: 'Zoom inn', zoomOutTipLabel: 'Zoom ut' },
        attributionOptions: { tipLabel: 'Kildehenvisning' },
      }),
    })
    // Etter at kartet har fått target, så utsnittet tilpasses kartets størrelse
    kart.getView().fit(norge)
    let piksel: number[] | null = null
    kart.on('pointermove', (hendelse) => {
      piksel = hendelse.pixel
      setPeker(hendelse.coordinate)
    })
    // Zoom og piltaster flytter kartet under en peker som står i ro
    kart.on('moveend', () => {
      if (piksel) setPeker((forrige) => forrige && kart.getCoordinateFromPixel(piksel!))
    })
    kartet.current = kart
    return () => kart.setTarget(undefined)
  }, [lag])

  useEffect(() => {
    const kilde = lag.lagrede.getSource()!
    kilde.clear()
    kilde.addFeatures(teigFeatures(lagrede))
  }, [lag, lagrede])

  useEffect(() => {
    const kilde = lag.forhåndsvisning.getSource()!
    kilde.clear()
    kilde.addFeatures(teigFeatures(forhåndsvisning))
  }, [lag, forhåndsvisning])

  useEffect(() => {
    if (!utsnitt?.length) return
    // minResolution: små eiendommer skal vises med litt omgivelser
    kartet.current!.getView().fit(utstrekning(utsnitt), { padding: [60, 60, 60, 60], minResolution: 0.33, duration: 400 })
  }, [utsnitt])

  return (
    <div className="relative h-full">
      <div
        ref={element}
        className="h-full"
        tabIndex={0}
        role="application"
        aria-label="Kart"
        onPointerLeave={() => setPeker(null)}
      />
      <p className="absolute bottom-2 left-2 rounded-md border bg-background/90 px-2 py-1 text-xs whitespace-pre tabular-nums">
        EUREF89 UTM 32{'  '}
        {peker ? formaterKoordinat(peker) : 'Hold pekeren over kartet'}
      </p>
    </div>
  )
}
