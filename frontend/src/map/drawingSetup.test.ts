import { expect, test } from 'vitest'
import type { Geometri } from '@/drawing/api'
import { geometriFra, nyttSenter, tiltaksdelFeature } from './drawingSetup'

const a = [291074.4212345678, 6704324.160987654]
const b = [291067.2900000001, 6704319.66]
const c = [291061.8, 6704330.270000003]

const geometrier: Geometri[] = [
  { type: 'punkt', koordinater: a },
  { type: 'linje', koordinater: [a, b, c] },
  { type: 'flate', koordinater: [[a, b, c, a]] },
]

test.each(geometrier)('$type går gjennom kartet med identiske koordinater', (geometri) => {
  const feature = tiltaksdelFeature({ id: '1', geometri })

  expect(geometriFra(feature.getGeometry()!)).toEqual(geometri)
  expect(feature.get('tiltaksdel')).toBe('1')
})

test('kartet flyttes bare til det som ligger helt utenfor utsnittet', () => {
  const utsnitt = [0, 0, 100, 100]

  expect(nyttSenter(utsnitt, { type: 'linje', koordinater: [[50, 50], [200, 200]] })).toBeNull()
  expect(nyttSenter(utsnitt, { type: 'linje', koordinater: [[200, 200], [300, 400]] })).toEqual([250, 300])
  // Omrisset overlapper utsnittet, men selve streken går utenom
  expect(nyttSenter(utsnitt, { type: 'linje', koordinater: [[-50, 60], [60, 200]] })).toEqual([5, 130])
})
