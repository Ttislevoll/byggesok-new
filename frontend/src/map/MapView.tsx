import { defaults as standardKontroller } from 'ol/control/defaults'
import { defaults as standardInteraksjoner } from 'ol/interaction/defaults'
import Map from 'ol/Map'
import 'ol/ol.css'
import { useEffect, useRef, useState } from 'react'
import { lagBakgrunnskart, lagKartvisning, norge } from './mapSetup'
import { formaterKoordinat } from './coordinate'

export function MapView() {
  const element = useRef<HTMLDivElement>(null)
  const [peker, setPeker] = useState<number[] | null>(null)

  useEffect(() => {
    const kart = new Map({
      target: element.current!,
      layers: [lagBakgrunnskart()],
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
    return () => kart.setTarget(undefined)
  }, [])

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
