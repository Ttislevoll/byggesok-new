import { Geodesic } from 'geographiclib-geodesic'
import proj4 from 'proj4'
import type { Geometri } from './api'

type Punkt = number[]

// ETRS89 UTM sone 32 til geografiske koordinater på samme ellipsoide
const tilGeografisk = proj4('+proj=utm +zone=32 +ellps=GRS80 +units=m +no_defs', '+proj=longlat +ellps=GRS80 +no_defs')
const jorden = Geodesic.WGS84

/** Avstanden i meter langs ellipsoiden mellom to punkter i EPSG:25832 */
function avstand(a: Punkt, b: Punkt) {
  const [lengdeA, breddeA] = tilGeografisk.forward(a)
  const [lengdeB, breddeB] = tilGeografisk.forward(b)
  return jorden.Inverse(breddeA, lengdeA, breddeB, lengdeB).s12!
}

/** Lengden av hver strekning mellom nabopunktene */
export const sidelengder = (punkter: Punkt[]) => punkter.slice(1).map((punkt, i) => avstand(punkter[i], punkt))

const sum = (tall: number[]) => tall.reduce((a, b) => a + b, 0)

/** Arealet i m² innenfor en lukket ring */
function areal(ring: Punkt[]) {
  const flate = jorden.Polygon(false)
  for (const punkt of ring.slice(0, -1)) {
    const [lengde, bredde] = tilGeografisk.forward(punkt)
    flate.AddPoint(bredde, lengde)
  }
  // Fortegnet følger omløpsretningen
  return Math.abs(flate.Compute(false, true).area!)
}

export type BeregnedeMål = { lengde: number } | { grunnflate: number; omkrets: number }

/** Mål utledet fra tegningen. Et punkt har ingen. */
export function beregnedeMål(geometri: Geometri): BeregnedeMål | null {
  if (geometri.type === 'punkt') return null
  if (geometri.type === 'linje') return { lengde: sum(sidelengder(geometri.koordinater)) }
  const ring = geometri.koordinater[0]
  return { grunnflate: areal(ring), omkrets: sum(sidelengder(ring)) }
}

const desimal = new Intl.NumberFormat('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const hele = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 })

export const formaterLengde = (meter: number) => `${desimal.format(meter)} m`
export const formaterAreal = (kvadratmeter: number) => `${hele.format(kvadratmeter)} m²`

/** Hva måleverktøyet måler */
export type Måletype = 'avstand' | 'areal'
export const målenavn: Record<Måletype, string> = { avstand: 'Mål avstand', areal: 'Mål areal' }
