import type { QueryClient, QueryKey } from '@tanstack/react-query'

/** Henter på nytt etter en endring. Det ventes ikke, siden kilden kan være treg. */
export function hentPåNytt(klient: QueryClient, queryKey: QueryKey) {
  // Et pågående svar kan være fra før endringen, og må ikke bli stående
  void klient.cancelQueries({ queryKey }).then(() => klient.invalidateQueries({ queryKey }))
}
