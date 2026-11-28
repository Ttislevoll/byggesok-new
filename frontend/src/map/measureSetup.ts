import Feature from 'ol/Feature'
import { never, noModifierKeys } from 'ol/events/condition'
import Draw from 'ol/interaction/Draw'
import Snap from 'ol/interaction/Snap'
import VectorLayer from 'ol/layer/Vector'
import type Map from 'ol/Map'
import VectorSource from 'ol/source/Vector'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style from 'ol/style/Style'
import type { Geometri } from '@/drawing/api'
import type { Måletype } from '@/drawing/measure'
import { erKommando, iFeltEllerDialog } from '@/lib/keyboard'
import { geometriFra, olTyper, skissestil } from './drawingSetup'
import { sidemerkestiler } from './sideLabels'

type Hendelser = {
  /** Det som måles nå, også mens man tegner. `null` når målingen er fjernet. */
  onMålt: (geometri: Geometri | null) => void
  onAvsluttet: () => void
}

const strek = new Style({
  stroke: new Stroke({ color: '#111827', width: 2, lineDash: [6, 6] }),
  fill: new Fill({ color: 'rgba(17, 24, 39, 0.08)' }),
})

/**
 * Måling av avstander eller arealer, i alle målestokker. Den siste målingen blir stående til en ny starter.
 * Pekeren fester seg bare til tiltaksdelene i `deler`, og ikke mens laget er skjult.
 * Esc avslutter, Backspace og Ctrl+Z fjerner siste punkt.
 * Returnerer en funksjon som rydder opp.
 */
export function startMåling(kart: Map, deler: VectorLayer<VectorSource>, type: Måletype, hendelser: Hendelser) {
  const form = type === 'areal' ? 'flate' : 'linje'
  const ferdige = new VectorSource()
  const lag = new VectorLayer({
    map: kart,
    source: ferdige,
    style: (feature) => [strek, ...sidemerkestiler((feature as Feature).getGeometry()!)],
  })
  let påbegynt = false

  const tegning = new Draw({
    type: olTyper[form],
    style: skissestil(form),
    stopClick: true,
    freehandCondition: never,
    condition: noModifierKeys,
  })
  tegning.on('drawstart', ({ feature }) => {
    påbegynt = true
    ferdige.clear()
    const geometri = feature.getGeometry()!
    const meld = () => hendelser.onMålt(geometriFra(geometri))
    geometri.on('change', meld)
    meld()
  })
  tegning.on('drawend', ({ feature }) => {
    påbegynt = false
    const geometri = feature.getGeometry()!
    ferdige.addFeature(new Feature(geometri))
    hendelser.onMålt(geometriFra(geometri))
  })
  tegning.on('drawabort', () => {
    påbegynt = false
    hendelser.onMålt(null)
  })
  // Må legges til etter Draw, så den får hendelsene først
  const feste = new Snap({ source: deler.getSource()! })
  const følgSynlighet = () => feste.setActive(deler.getVisible())

  // Fanges før de andre lytterne: en måling kan ikke angres, så under tegning gjelder Ctrl+Z punktene
  const tast = (hendelse: KeyboardEvent) => {
    if (iFeltEllerDialog(hendelse)) return
    if (hendelse.key === 'Escape') return hendelser.onAvsluttet()
    if (!påbegynt) return
    const angre = erKommando(hendelse, 'z') && !hendelse.shiftKey
    if (!angre && !erKommando(hendelse, 'y') && !erKommando(hendelse, 'z') && hendelse.key !== 'Backspace') return
    hendelse.preventDefault()
    hendelse.stopPropagation()
    if (angre || hendelse.key === 'Backspace') tegning.removeLastPoint()
  }

  kart.addInteraction(tegning)
  kart.addInteraction(feste)
  følgSynlighet()
  deler.on('change:visible', følgSynlighet)
  window.addEventListener('keydown', tast, true)
  return () => {
    window.removeEventListener('keydown', tast, true)
    deler.un('change:visible', følgSynlighet)
    kart.removeInteraction(feste)
    kart.removeInteraction(tegning)
    lag.setMap(null)
    hendelser.onMålt(null)
  }
}
