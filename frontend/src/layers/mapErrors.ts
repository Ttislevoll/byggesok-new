import type { Kartfeil, Synlighet } from '@/map/mapContent'

export type Kartmeldinger = {
  synlige: Synlighet
  feil: Kartfeil
}

/** Det som skal sies om bakgrunnskartet og eiendomsgrensene. Et skjult lag har ingen feil. */
export function kartmeldinger({ synlige, feil }: Kartmeldinger) {
  return {
    bakgrunnskart: feil.bakgrunnskart ? 'Får ikke hentet bakgrunnskartet' : null,
    eiendomsgrenser: synlige.eiendomsgrenser && feil.eiendomsgrenser ? 'Får ikke hentet eiendomsgrenser' : null,
  }
}
