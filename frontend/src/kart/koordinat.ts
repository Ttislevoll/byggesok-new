const meter = new Intl.NumberFormat('nb-NO', { maximumFractionDigits: 0 })

/** Hele meter: kartet gir ikke grunnlag for å vise mer. */
export function formaterKoordinat([øst, nord]: number[]) {
  return `Ø ${meter.format(øst)}  N ${meter.format(nord)}`
}
