import { boundingExtent } from 'ol/extent'
import Feature from 'ol/Feature'
import Polygon from 'ol/geom/Polygon'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import Projection from 'ol/proj/Projection'
import VectorSource from 'ol/source/Vector'
import WMTS from 'ol/source/WMTS'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style from 'ol/style/Style'
import WMTSTileGrid from 'ol/tilegrid/WMTS'
import View from 'ol/View'
import type { Teig } from '@/eiendom/api'

// EUREF89 UTM sone 32, se docs/adr/0001-epsg-25832-i-hele-kjeden.md
const utm32 = new Projection({ code: 'EPSG:25832', units: 'm' })

// Rutenettet «utm32n» i Kartverkets WMTSCapabilities
const origo = [-2000000, 9045984]
const nivåer = Array.from({ length: 19 }, (_, nivå) => nivå)
const oppløsninger = nivåer.map((nivå) => 21664 / 2 ** nivå)

export function lagBakgrunnskart() {
  return new TileLayer({
    source: new WMTS({
      url: 'https://cache.kartverket.no/v1/wmts/1.0.0/{Layer}/default/{TileMatrixSet}/{TileMatrix}/{TileRow}/{TileCol}.png',
      requestEncoding: 'REST',
      layer: 'topo',
      style: 'default',
      matrixSet: 'utm32n',
      format: 'image/png',
      projection: utm32,
      tileGrid: new WMTSTileGrid({
        origin: origo,
        resolutions: oppløsninger,
        matrixIds: nivåer.map((nivå) => String(nivå).padStart(2, '0')),
      }),
      attributions: '© <a href="https://www.kartverket.no/">Kartverket</a>',
    }),
  })
}

/** Fastlands-Norge i EPSG:25832: [vest, sør, øst, nord] */
export const norge = [250000, 6420000, 1320000, 7980000]

const fjernesteNivå = 2
const nærmesteNivå = nivåer.length - 1

export function lagKartvisning() {
  return new View({
    projection: utm32,
    center: [(norge[0] + norge[2]) / 2, (norge[1] + norge[3]) / 2],
    resolution: oppløsninger[fjernesteNivå],
    maxResolution: oppløsninger[fjernesteNivå],
    minResolution: oppløsninger[nærmesteNivå],
  })
}

/** Lagrede teiger har heltrukket strek, forhåndsvisningen stiplet. */
export function lagTeiglag(type: 'lagrede' | 'forhåndsvisning') {
  const [farge, fyll, strek] =
    type === 'lagrede'
      ? ['#1d4ed8', 'rgba(29, 78, 216, 0.15)', undefined]
      : ['#c2410c', 'rgba(194, 65, 12, 0.1)', [8, 6]]
  return new VectorLayer({
    source: new VectorSource(),
    style: new Style({
      stroke: new Stroke({ color: farge, width: 2.5, lineDash: strek }),
      fill: new Fill({ color: fyll }),
    }),
  })
}

/** Koordinatene er allerede i kartets projeksjon og transformeres ikke. */
export const teigFeatures = (teiger: Teig[]) => teiger.map((teig) => new Feature(new Polygon(teig.koordinater)))

export const utstrekning = (teiger: Teig[]) => boundingExtent(teiger.flatMap((teig) => teig.koordinater[0]))
