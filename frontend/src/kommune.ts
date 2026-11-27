export type Kommune = {
  nummer: string
  navn: string
  /** Startpunkt for kartet, øst og nord i EPSG:25832 */
  senter: [number, number]
}

/** Kommunen er en innstilling i backend. */
export async function hentKommune(): Promise<Kommune> {
  const svar = await fetch('/api/kommune')
  if (!svar.ok) throw new Error(`Status ${svar.status}`)
  return svar.json()
}
