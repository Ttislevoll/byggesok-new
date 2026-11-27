import { never, noModifierKeys } from 'ol/events/condition'
import { boundingExtent, getCenter } from 'ol/extent'
import Feature, { type FeatureLike } from 'ol/Feature'
import type Geometry from 'ol/geom/Geometry'
import LineString from 'ol/geom/LineString'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import Draw from 'ol/interaction/Draw'
import Snap from 'ol/interaction/Snap'
import VectorLayer from 'ol/layer/Vector'
import type Map from 'ol/Map'
import VectorSource from 'ol/source/Vector'
import CircleStyle from 'ol/style/Circle'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style, { createEditingStyle } from 'ol/style/Style'
import type { Geometri, Geometritype } from '@/drawing/api'
import { punkterI } from '@/drawing/geometry'
import { erKommando, iFeltEllerDialog } from '@/lib/keyboard'
import { kanVelges } from './mapSetup'
import { sidemerkestiler } from './sideLabels'

export type MapTiltaksdel = { id: string; geometri: Geometri }

export const olTyper = { punkt: 'Point', linje: 'LineString', flate: 'Polygon' } as const

export function olGeometri({ type, koordinater }: Geometri): Geometry {
  if (type === 'punkt') return new Point(koordinater)
  if (type === 'linje') return new LineString(koordinater)
  return new Polygon(koordinater)
}

/** Koordinatene er allerede i kartets projeksjon og transformeres ikke. */
export const tiltaksdelFeature = ({ id, geometri }: MapTiltaksdel) =>
  new Feature({ geometry: olGeometri(geometri), tiltaksdel: id })

export function geometriFra(geometri: Geometry): Geometri {
  if (geometri instanceof Point) return { type: 'punkt', koordinater: geometri.getCoordinates() }
  if (geometri instanceof LineString) return { type: 'linje', koordinater: geometri.getCoordinates() }
  return { type: 'flate', koordinater: (geometri as Polygon).getCoordinates() }
}

/** Hvor kartet må flyttes for å vise geometrien, null når den alt er synlig. */
export function nyttSenter(utsnitt: number[], geometri: Geometri) {
  // Selve geometrien, ikke bare omrisset rundt den
  if (olGeometri(geometri).intersectsExtent(utsnitt)) return null
  return getCenter(boundingExtent(punkterI(geometri)))
}

const tiltaksdelstil = (bredde: number, radius: number) => {
  const farge = '#b91c1c'
  const stroke = new Stroke({ color: farge, width: bredde })
  const fill = new Fill({ color: 'rgba(185, 28, 28, 0.2)' })
  return new Style({
    stroke,
    fill,
    image: new CircleStyle({ radius, fill: new Fill({ color: farge }), stroke: new Stroke({ color: '#fff', width: 2 }) }),
  })
}

export function lagTiltaksdellag() {
  const vanlig = tiltaksdelstil(3, 6)
  const valgt = tiltaksdelstil(6, 9)
  return new VectorLayer({
    source: new VectorSource(),
    // Den valgte viser sidelengdene, som følger med mens den redigeres
    style: (feature) =>
      feature.get('valgt') ? [valgt, ...sidemerkestiler(feature.getGeometry() as Geometry)] : vanlig,
  })
}

/** Stilen til det man holder på å tegne, med sidelengder. */
export function skissestil(type: Geometritype) {
  const vanlig = createEditingStyle()
  return (feature: FeatureLike) => {
    const geometri = feature.getGeometry() as Geometry
    const form = geometri.getType()
    // En flate har også en hjelpelinje, som ikke skal merkes en gang til
    return [...(vanlig[form] ?? []), ...(form === olTyper[type] ? sidemerkestiler(geometri) : [])]
  }
}

type Hendelser = {
  /** Om det ligger en påbegynt tegning i kartet */
  onPåbegynt: (påbegynt: boolean) => void
  onTegnet: (geometri: Geometri) => void
  onAvbrutt: () => void
}

/**
 * Tegning av én geometri. Pekeren fester seg bare til tiltaksdelene i `kilde`.
 * Esc avbryter, Backspace og Ctrl+Z fjerner siste punkt. Returnerer en funksjon som rydder opp.
 */
export function startTegning(kart: Map, kilde: VectorSource, type: Geometritype, hendelser: Hendelser) {
  let påbegynt = false
  const meld = (ny: boolean) => hendelser.onPåbegynt((påbegynt = ny))

  const tegning = new Draw({
    type: olTyper[type],
    style: skissestil(type),
    // Ellers slipper det avsluttende klikket gjennom til eiendomsvalg og zoom
    stopClick: true,
    // Frihånd (Shift og dra) går utenom `condition` og dermed zoomgrensen
    freehandCondition: never,
    // Kan bare startes når kartet er nært nok, men fullføres uansett
    condition: (hendelse) =>
      noModifierKeys(hendelse) && (påbegynt || kanVelges(kart.getView().getResolution()!)),
  })
  tegning.on('drawstart', () => meld(true))
  tegning.on('drawabort', () => meld(false))
  tegning.on('drawend', ({ feature }) => {
    påbegynt = false
    hendelser.onTegnet(geometriFra(feature.getGeometry()!))
  })
  // Må legges til etter Draw, så den får hendelsene først
  const feste = new Snap({ source: kilde })

  const tast = (hendelse: KeyboardEvent) => {
    // I en dialog gjelder tastene dialogen: Esc i varselet skal ikke avbryte tegningen
    if (iFeltEllerDialog(hendelse)) return
    if (hendelse.key === 'Escape') {
      tegning.abortDrawing()
      hendelser.onAvbrutt()
    } else if (påbegynt && (hendelse.key === 'Backspace' || (erKommando(hendelse, 'z') && !hendelse.shiftKey))) {
      hendelse.preventDefault()
      tegning.removeLastPoint()
    }
  }

  kart.addInteraction(tegning)
  kart.addInteraction(feste)
  window.addEventListener('keydown', tast)
  return () => {
    window.removeEventListener('keydown', tast)
    kart.removeInteraction(feste)
    kart.removeInteraction(tegning)
    meld(false)
  }
}
