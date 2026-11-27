export type Prosjekt = {
  id: string
  navn: string
  beskrivelse: string | null
  /** Tomt til prosjektet har fått en eiendom */
  kommunenummer: string | null
  endret: string
}

export type ProsjektSkjema = Pick<Prosjekt, 'navn' | 'beskrivelse'>

async function kall(url: string, metode = 'GET', skjema?: ProsjektSkjema) {
  const svar = await fetch(url, {
    method: metode,
    headers: skjema && { 'Content-Type': 'application/json' },
    body: skjema && JSON.stringify(skjema),
  })
  if (!svar.ok) throw new Error(`Status ${svar.status}`)
  return svar
}

export const hentProsjekter = async (): Promise<Prosjekt[]> => (await kall('/api/prosjekter')).json()

export const opprettProsjekt = async (skjema: ProsjektSkjema): Promise<Prosjekt> =>
  (await kall('/api/prosjekter', 'POST', skjema)).json()

export const endreProsjekt = async (id: string, skjema: ProsjektSkjema): Promise<Prosjekt> =>
  (await kall(`/api/prosjekter/${id}`, 'PUT', skjema)).json()

export const slettProsjekt = async (id: string) => {
  await kall(`/api/prosjekter/${id}`, 'DELETE')
}
