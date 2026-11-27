import LineString from 'ol/geom/LineString'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import { expect, test } from 'vitest'
import { sidemerker } from './sideLabels'

const a = [291000, 6704000]
const b = [291100, 6704000]
const c = [291100, 6704200]

const vis = (merker: ReturnType<typeof sidemerker>) =>
  merker.map(({ punkt, tekst }) => [punkt, tekst.replace(/\s/g, ' ')])

test('hver side i en linje merkes midt på med lengden', () => {
  expect(vis(sidemerker(new LineString([a, b, c])))).toEqual([
    [[291050, 6704000], '100,0 m'],
    [[291100, 6704100], '200,0 m'],
  ])
})

test('en flate får også siden tilbake til start', () => {
  expect(sidemerker(new Polygon([[a, b, c, a]]))).toHaveLength(3)
})

test('en flate under tegning med bare to punkter merker siden én gang', () => {
  expect(sidemerker(new Polygon([[a, b, a]]))).toHaveLength(1)
})

test('et punkt og sider uten lengde merkes ikke', () => {
  expect(sidemerker(new Point(a))).toEqual([])
  expect(sidemerker(new LineString([a, b, b]))).toHaveLength(1)
})
