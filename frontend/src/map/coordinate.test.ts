import { expect, test } from 'vitest'
import { formaterKoordinat } from './coordinate'

test('viser øst før nord i hele meter med norsk tusenskille', () => {
  expect(formaterKoordinat([288260.849, 6707720.435])).toBe('Ø 288 261  N 6 707 720')
})
