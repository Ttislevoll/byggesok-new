export class RequestError extends Error {
  /** Forklaring fra backend, når den har en */
  tittel: string | null

  constructor(status: number, tittel: string | null) {
    super(tittel ?? `Status ${status}`)
    this.tittel = tittel
  }
}

export async function kall(url: string, metode = 'GET', innhold?: unknown, signal?: AbortSignal) {
  const svar = await fetch(url, {
    method: metode,
    signal,
    headers: innhold === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: innhold === undefined ? undefined : JSON.stringify(innhold),
  })
  if (!svar.ok) {
    const problem = await svar.json().catch(() => null)
    throw new RequestError(svar.status, problem?.title ?? null)
  }
  return svar
}

export const forklaring = (feil: Error | null) => (feil instanceof RequestError ? feil.tittel : null)
