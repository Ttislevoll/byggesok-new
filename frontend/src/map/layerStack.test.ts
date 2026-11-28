import ImageWMS from 'ol/source/ImageWMS'
import { expect, test } from 'vitest'
import { lagKartlagene } from './layerStack'

test('kartlagene ligger nedenfra og opp med kommuneplanen nederst og tiltaksdelene øverst', () => {
  const lag = lagKartlagene()

  expect(Object.keys(lag)).toEqual([
    'kommuneplan',
    'reguleringsplan',
    'eiendomsgrenser',
    'eiendommer',
    'forhåndsvisning',
    'fremhevet',
    'tiltaksdeler',
  ])
  // Navnene peker på riktig tjeneste
  expect((lag.kommuneplan.getSource() as ImageWMS).getUrl()).toMatch(/kommuneplaner$/)
  expect((lag.reguleringsplan.getSource() as ImageWMS).getUrl()).toMatch(/reguleringsplaner$/)
})
