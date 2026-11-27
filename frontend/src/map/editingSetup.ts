import Collection from 'ol/Collection'
import { noModifierKeys, primaryAction } from 'ol/events/condition'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import Modify from 'ol/interaction/Modify'
import Snap from 'ol/interaction/Snap'
import Translate from 'ol/interaction/Translate'
import VectorLayer from 'ol/layer/Vector'
import type Map from 'ol/Map'
import type MapBrowserEvent from 'ol/MapBrowserEvent'
import VectorSource from 'ol/source/Vector'
import CircleStyle from 'ol/style/Circle'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style from 'ol/style/Style'
import type { Geometri, Redigering } from '@/drawing/api'
import { hjørnerI, punkterI, utenPunkt } from '@/drawing/geometry'
import { erKommando, iFeltEllerDialog } from '@/lib/keyboard'
import { geometriFra, olGeometri } from './drawingSetup'
import { kanVelges } from './mapSetup'

/** Så mange piksler må pekeren dras før det regnes som en endring og ikke et klikk */
const dragterskel = 3
const treffradius = 10

type Hendelser = {
  onRedigert: (geometri: Geometri) => void
  onFerdig: () => void
}

/**
 * Redigering av én tiltaksdel i `kilde`. Pekeren fester seg bare til de andre.
 * Esc avbryter et drag, ellers avslutter den. Returnerer en funksjon som rydder opp.
 */
export function startRedigering(
  kart: Map,
  kilde: VectorSource,
  id: string,
  type: Redigering,
  hendelser: Hendelser,
) {
  const feature = kilde.getFeatures().find((f) => f.get('tiltaksdel') === id)
  if (!feature) return () => {}
  const geometri = () => geometriFra(feature.getGeometry()!)
  const nærNok = () => kanVelges(kart.getView().getResolution()!)
  /** Linjer og flater flyttes som helhet. Et punkt flyttes ved å dra i det, så det kan feste seg. */
  const helFlytting = type === 'flytt' && geometri().type !== 'punkt'

  const merke = new VectorLayer({
    map: kart,
    source: new VectorSource(),
    style: new Style({
      image: new CircleStyle({ radius: 8, fill: new Fill({ color: '#fff' }), stroke: new Stroke({ color: '#b91c1c', width: 4 }) }),
    }),
  })
  /** Nummeret til punktet som er merket for sletting */
  let merket: number | null = null
  const merk = (nummer: number | null) => {
    merket = nummer
    const kildeForMerke = merke.getSource()!
    kildeForMerke.clear()
    if (nummer !== null) kildeForMerke.addFeature(new Feature(new Point(punkterI(geometri())[nummer])))
  }

  let nede: number[] = []
  /** Geometrien slik den var da draget begynte, null utenom drag */
  let før: ReturnType<typeof olGeometri> | null = null
  const kanDra = (hendelse: MapBrowserEvent) => {
    nede = hendelse.pixel
    return primaryAction(hendelse) && noModifierKeys(hendelse) && nærNok()
  }
  const begynn = () => {
    før = feature.getGeometry()!.clone() as ReturnType<typeof olGeometri>
    merk(null)
  }
  const slutt = (hendelse: { mapBrowserEvent: MapBrowserEvent | null }) => {
    if (!før) return
    const piksel = hendelse.mapBrowserEvent?.pixel ?? nede
    // Et klikk skal ikke flytte noe, heller ikke noen få millimeter
    if (Math.hypot(piksel[0] - nede[0], piksel[1] - nede[1]) <= dragterskel) feature.setGeometry(før)
    else hendelser.onRedigert(geometri())
    før = null
  }

  const lagInteraksjoner = () => {
    if (helFlytting) {
      const flytting = new Translate({ features: new Collection([feature]), hitTolerance: 6, condition: kanDra })
      flytting.on('translatestart', begynn)
      flytting.on('translateend', slutt)
      return [flytting]
    }
    const endring = new Modify({
      features: new Collection([feature]),
      pixelTolerance: treffradius,
      condition: kanDra,
      // Punkter fjernes med Delete, ikke med Alt og klikk
      deleteCondition: () => false,
    })
    endring.on('modifystart', begynn)
    endring.on('modifyend', slutt)
    // Må legges til etter Modify, så den får hendelsene først
    const feste = new Snap({ features: new Collection(kilde.getFeatures().filter((f) => f !== feature)) })
    return [endring, feste]
  }
  const leggTil = () => {
    const nye = lagInteraksjoner()
    nye.forEach((i) => kart.addInteraction(i))
    return nye
  }
  let interaksjoner = leggTil()
  const fjern = () => interaksjoner.forEach((i) => kart.removeInteraction(i))

  const klikk = (hendelse: MapBrowserEvent) => {
    if (type !== 'punkter') return
    const avstander = hjørnerI(geometri()).map((punkt) => {
      const piksel = kart.getPixelFromCoordinate(punkt)
      return Math.hypot(piksel[0] - hendelse.pixel[0], piksel[1] - hendelse.pixel[1])
    })
    const nærmest = Math.min(...avstander)
    merk(nærmest <= treffradius ? avstander.indexOf(nærmest) : null)
  }
  kart.on('singleclick', klikk)

  const tast = (hendelse: KeyboardEvent) => {
    if (iFeltEllerDialog(hendelse)) return
    if (hendelse.key === 'Escape') {
      if (!før) return hendelser.onFerdig()
      // OpenLayers kan ikke avbryte et drag, så interaksjonene byttes ut
      fjern()
      feature.setGeometry(før)
      før = null
      interaksjoner = leggTil()
    } else if (hendelse.key === 'Delete' && merket !== null && nærNok()) {
      const uten = utenPunkt(geometri(), merket)
      if (!uten) return
      merk(null)
      feature.setGeometry(olGeometri(uten))
      hendelser.onRedigert(uten)
    }
  }
  window.addEventListener('keydown', tast)
  // Angre midt i et drag ville revet bort det man holder på med. Fanges før de andre lytterne.
  const sperrAngre = (hendelse: KeyboardEvent) => {
    if (!før || !(erKommando(hendelse, 'z') || erKommando(hendelse, 'y'))) return
    hendelse.preventDefault()
    hendelse.stopPropagation()
  }
  window.addEventListener('keydown', sperrAngre, true)

  return () => {
    window.removeEventListener('keydown', sperrAngre, true)
    window.removeEventListener('keydown', tast)
    kart.un('singleclick', klikk)
    fjern()
    merke.setMap(null)
  }
}
