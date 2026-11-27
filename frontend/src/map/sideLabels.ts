import type Geometry from 'ol/geom/Geometry'
import LineString from 'ol/geom/LineString'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import Fill from 'ol/style/Fill'
import Stroke from 'ol/style/Stroke'
import Style from 'ol/style/Style'
import Text from 'ol/style/Text'
import { formaterLengde, sidelengder } from '@/drawing/measure'

/** Lengden av hver side og hvor den skal stå. Et punkt har ingen sider. */
export function sidemerker(geometri: Geometry) {
  const punkter =
    geometri instanceof LineString
      ? geometri.getCoordinates()
      : geometri instanceof Polygon
        ? geometri.getCoordinates()[0]
        : []
  const merker = sidelengder(punkter).flatMap((lengde, i) => {
    const [a, b] = [punkter[i], punkter[i + 1]]
    return lengde > 0 ? [{ punkt: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], tekst: formaterLengde(lengde) }] : []
  })
  // En flate med to punkter går fram og tilbake langs samme side
  return merker.filter((m, i) => merker.findIndex((n) => n.punkt.join() === m.punkt.join()) === i)
}

export const sidemerkestiler = (geometri: Geometry) =>
  sidemerker(geometri).map(
    ({ punkt, tekst }) =>
      new Style({
        geometry: new Point(punkt),
        text: new Text({
          text: tekst,
          font: '12px sans-serif',
          overflow: true,
          fill: new Fill({ color: '#000' }),
          stroke: new Stroke({ color: '#fff', width: 4 }),
        }),
        // Over strekene og punktene
        zIndex: 1,
      }),
  )
