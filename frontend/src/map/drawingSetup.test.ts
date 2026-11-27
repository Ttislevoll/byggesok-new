import { expect, test } from 'vitest'
import type { Geometri } from '@/drawing/api'
import { geometriFra, tiltaksdelFeature } from './drawingSetup'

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
