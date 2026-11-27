import type { Geometri } from './api'

type Punkt = number[]

/** Alle punktene i geometrien */
export const punkterI = (g: Geometri): Punkt[] =>
  g.type === 'punkt' ? [g.koordinater] : g.type === 'linje' ? g.koordinater : g.koordinater[0]

/** Hvilken side av linjen a–b punktet c ligger på, 0 når det ligger på den. */
const side = (a: Punkt, b: Punkt, c: Punkt) =>
  Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))

/** For et punkt på linjen a–b: ligger det mellom endene? */
const mellom = (a: Punkt, b: Punkt, p: Punkt) =>
  p[0] >= Math.min(a[0], b[0]) &&
  p[0] <= Math.max(a[0], b[0]) &&
  p[1] >= Math.min(a[1], b[1]) &&
  p[1] <= Math.max(a[1], b[1])

const berører = (a: Punkt, b: Punkt, p: Punkt) => side(a, b, p) === 0 && mellom(a, b, p)

const møtes = (a: Punkt, b: Punkt, c: Punkt, d: Punkt) =>
  (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) ||
  berører(a, b, c) ||
  berører(a, b, d) ||
  berører(c, d, a) ||
  berører(c, d, b)

/** Om kantene i en lukket ring krysser eller berører hverandre andre steder enn i hjørnene. */
export function harKryssendeKanter(ring: Punkt[]) {
  // Uten gjentatte punkter og uten det lukkende punktet
  const hjørner = ring.filter((p, i) => i === 0 || p[0] !== ring[i - 1][0] || p[1] !== ring[i - 1][1]).slice(0, -1)
  const n = hjørner.length
  if (n < 3) return true
  const hjørne = (i: number) => hjørner[i % n]

  for (let i = 0; i < n; i++) {
    // Nabokanter kan bare overlappe ved å gå tilbake langs hverandre
    if (berører(hjørne(i), hjørne(i + 1), hjørne(i + 2)) || berører(hjørne(i + 1), hjørne(i + 2), hjørne(i)))
      return true
    for (let j = i + 2; j < n; j++) {
      if ((j + 1) % n === i) continue
      if (møtes(hjørne(i), hjørne(i + 1), hjørne(j), hjørne(j + 1))) return true
    }
  }
  return false
}

export function foreslåttNavn(navn: string[]) {
  const numre = navn.map((n) => Number(/^Mur (\d+)$/.exec(n)?.[1] ?? 0))
  return `Mur ${Math.max(0, ...numre) + 1}`
}
