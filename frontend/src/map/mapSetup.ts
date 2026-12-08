import { boundingExtent } from 'ol/extent'
import Feature from 'ol/Feature'
import Polygon from 'ol/geom/Polygon'
import type Tile from 'ol/Tile'
import type BaseLayer from 'ol/layer/Base'
import ImageLayer from 'ol/layer/Image'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import Projection from 'ol/proj/Projection'
import ImageWMS from 'ol/source/ImageWMS'
import VectorSource from 'ol/source/Vector'
import WMTS from 'ol/source/WMTS'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style from 'ol/style/Style'
import WMTSTileGrid from 'ol/tilegrid/WMTS'
import View from 'ol/View'
import type { Teig } from '@/eiendom/api'
import { plankilde, type Planslag } from '@/plans/kinds'

// EUREF89 UTM sone 32, se docs/adr/0001-epsg-25832-i-hele-kjeden.md
const utm32 = new Projection({ code: 'EPSG:25832', units: 'm' })

// Rutenettet «utm32n» i Kartverkets WMTSCapabilities
const origo = [-2000000, 9045984]
const nivåer = Array.from({ length: 19 }, (_, nivå) => nivå)
const oppløsninger = nivåer.map((nivå) => 21664 / 2 ** nivå)

/**
 * Kartverkets topografiske kart. Egenskapen `feilet` sier om noen fliser uteble.
 * Flisene kommer hver for seg, så feilen står til alle som uteble, er hentet.
 */
export function lagBakgrunnskart() {
  const kilde = new WMTS({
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
  })
  const visning = new TileLayer({ source: kilde })
  const uteble = new Set<Tile>()
  const meld = () => visning.set('feilet', uteble.size > 0)
  meld()
  kilde.on('tileloaderror', (h) => {
    uteble.add(h.tile)
    meld()
  })
  kilde.on('tileloadend', (h) => {
    // Kartet tegnes ikke på nytt av seg selv for en flis det ikke ba om
    if (uteble.delete(h.tile)) visning.changed()
    meld()
  })
  // Bare flisene som uteble, hentes på nytt, så resten av kartet blir stående
  nyttForsøk.set(visning, () => uteble.forEach((flis) => flis.load()))
  return visning
}

/** Omtrent målestokk 1:5000 (0,28 mm per piksel). Herfra og nærmere kan eiendommer velges. */
const grenseoppløsning = 5000 * 0.00028

export const kanVelges = (oppløsning: number) => oppløsning < grenseoppløsning

/** Eiendomsgrensene fra matrikkelen, bare når kartet er nært nok til å velge. Egenskapen `feilet` sier om kartbildet uteble. */
export function lagEiendomsgrenser() {
  return medFeilmelding(
    new ImageLayer({ maxResolution: grenseoppløsning }),
    () =>
      new ImageWMS({
        url: 'https://wms.geonorge.no/skwms1/wms.matrikkelkart',
        params: { LAYERS: 'eiendomsgrense' },
        projection: utm32,
      }),
  )
}

/** Hvordan hvert lag med feilmelding henter alt på nytt */
const nyttForsøk = new WeakMap<BaseLayer, () => void>()

/** Melder feilen til `lag` med en gang og hver gang den skifter */
export function lyttPåFeil(lag: BaseLayer, meld: (feilet: boolean) => void) {
  meld(lag.get('feilet') as boolean)
  return lag.on('propertychange', (h) => h.key === 'feilet' && meld(lag.get('feilet') as boolean))
}

/**
 * Etter hver kartbevegelse: et lag som har feilet, hentes på nytt, og feilen står til det er hentet.
 * Vises ikke laget med denne oppløsningen, glemmes feilen.
 */
export function prøvIgjen(lag: BaseLayer, oppløsning: number) {
  if (!lag.get('feilet')) return
  nyttForsøk.get(lag)?.()
  if (oppløsning >= lag.getMaxResolution()) lag.set('feilet', false)
}

/**
 * Gir et lag med ett kartbilde en kilde fra `nyKilde` og egenskapen `feilet`, som sier om siste kartbilde uteble.
 * Et skjult lag har ingen feil.
 */
function medFeilmelding(visning: ImageLayer<ImageWMS>, nyKilde: () => ImageWMS) {
  visning.set('feilet', false)

  function kildeSomMelder() {
    const kilde = nyKilde()
    const meld = (feilet: boolean) => {
      if (kilde !== visning.getSource()) return
      // Et svar som kommer etter at kartet er zoomet forbi laget, gjelder ikke noe som vises
      const kart = visning.getMapInternal()
      if (feilet && kart?.getView().isDef() && !visning.isVisible(kart.getView())) return
      visning.set('feilet', feilet)
    }
    // Et sent svar på et eldre utsnitt teller ikke
    let siste: unknown
    kilde.on('imageloadstart', (h) => (siste = h.image))
    kilde.on('imageloadend', (h) => h.image === siste && meld(false))
    kilde.on('imageloaderror', (h) => h.image === siste && meld(true))
    return kilde
  }

  // OpenLayers henter ikke et mislykket bilde på nytt, ikke engang etter refresh()
  const hentPåNytt = () => visning.setSource(kildeSomMelder())
  hentPåNytt()
  nyttForsøk.set(visning, hentPåNytt)
  visning.on('change:visible', () => {
    if (visning.get('feilet')) hentPåNytt()
    visning.set('feilet', false)
  })
  return visning
}

const dibk = 'https://nap.ft.dibk.no/services/wms'

// `deler` går nedenfra og opp: bebyggelsesplaner over vertikalnivå 2, kommunedelplan over kommuneplan.
const planlag: Record<Planslag, { url: string; deler: { lag: string; navn: string }[] }> = {
  reguleringsplan: {
    url: `${dibk}/reguleringsplaner`,
    deler: [
      { lag: 'vertikalniva_2', navn: 'Reguleringsplan' },
      { lag: 'bebyggelsesplan_vn2', navn: 'Bebyggelsesplan' },
    ],
  },
  kommuneplan: {
    url: `${dibk}/kommuneplaner`,
    deler: [
      { lag: 'kommuneplan', navn: 'Kommuneplan' },
      { lag: 'kommunedelplan', navn: 'Kommunedelplan' },
    ],
  },
}

/** Det kartet viser: [vest, sør, øst, nord] i EPSG:25832, og størrelsen i piksler */
export type Kartutsnitt = { område: number[]; bredde: number; høyde: number }

/**
 * Bildene med tegnforklaringen for det av et planlag som finnes i kartutsnittet, øverste lag i kartet først.
 */
export function tegnforklaringer(plan: Planslag, { område, bredde, høyde }: Kartutsnitt) {
  const { url, deler } = planlag[plan]
  const utsnittsparametre = `CRS=EPSG:25832&SRS=EPSG:25832&BBOX=${område.join(',')}&SRCWIDTH=${bredde}&SRCHEIGHT=${høyde}`
  return deler.toReversed().map(({ lag, navn }) => ({
    navn,
    url: `${url}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&FORMAT=image/png&LAYER=${lag}&${utsnittsparametre}&LEGEND_OPTIONS=hideEmptyRules:true`,
  }))
}

/** Har kartutsnittet ingenting å forklare, svarer tjenesten med et bilde på 2 × 1 piksler. */
export const utenTreff = (bilde: HTMLImageElement) => bilde.naturalWidth <= 2 && bilde.naturalHeight <= 1

/** Et planlag fra DiBK, av fra start. Egenskapen `feilet` sier om kartbildet uteble. */
export function lagPlanlag(plan: Planslag) {
  const { url, deler } = planlag[plan]
  const lag = deler.map((del) => del.lag).join(',')
  return medFeilmelding(
    new ImageLayer({ visible: false, opacity: 0.6 }),
    () => new ImageWMS({ url, params: { LAYERS: lag }, projection: utm32, attributions: plankilde }),
  )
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

const teigstiler = {
  eiendommer: { farge: '#1d4ed8', fyll: 'rgba(29, 78, 216, 0.15)', bredde: 2.5, strek: undefined },
  forhåndsvisning: { farge: '#c2410c', fyll: 'rgba(194, 65, 12, 0.1)', bredde: 2.5, strek: [8, 6] },
  fremhevet: { farge: '#1d4ed8', fyll: 'rgba(29, 78, 216, 0.35)', bredde: 5, strek: undefined },
}

/** Teigene til prosjektets eiendommer har heltrukket strek, forhåndsvisningen stiplet, fremhevede tykk. */
export function lagTeiglag(type: keyof typeof teigstiler) {
  const { farge, fyll, bredde, strek } = teigstiler[type]
  return new VectorLayer({
    source: new VectorSource(),
    style: new Style({
      stroke: new Stroke({ color: farge, width: bredde, lineDash: strek }),
      fill: new Fill({ color: fyll }),
    }),
  })
}

/** Koordinatene er allerede i kartets projeksjon og transformeres ikke. */
export const teigFeatures = (teiger: Teig[]) => teiger.map((teig) => new Feature(new Polygon(teig.koordinater)))

export const utstrekning = (teiger: Teig[]) => boundingExtent(teiger.flatMap((teig) => teig.koordinater[0]))
