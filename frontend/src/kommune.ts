export type Kommune = {
  nummer: string
  navn: string
  /** Startpunkt for kartet, øst og nord i EPSG:25832 */
  senter: [number, number]
}

// Senteret er «punktIOmrade» fra ws.geonorge.no/kommuneinfo/v1/kommuner/4627
export const askøy: Kommune = { nummer: '4627', navn: 'Askøy', senter: [284065, 6714636] }
