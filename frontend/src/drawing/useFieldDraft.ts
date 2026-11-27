import { useState } from 'react'
import type { Tiltaksdel } from './api'
import { tilTekster, type Felt, type Felttekster } from './fields'

type Kladd = { id: string; felter: Partial<Felttekster> }

/**
 * Det som er skrevet i feltene til den valgte tiltaksdelen, men ikke lagret.
 * Felter man ikke har rørt, følger det som er lagret, også etter angre.
 */
export function useFieldDraft(valgt: Tiltaksdel | undefined) {
  const [kladd, setKladd] = useState<Kladd | null>(null)
  const lagret = valgt && tilTekster(valgt)
  const felter = (kladd && kladd.id === valgt?.id && kladd.felter) || {}
  const tekster = lagret && { ...lagret, ...felter }
  const endret = new Set(lagret ? (Object.keys(felter) as Felt[]).filter((f) => felter[f] !== lagret[f]) : [])

  return {
    tekster,
    endret,
    /** Tiltaksdelen det er skrevet noe ulagret om. Den kan være angret bort, og komme tilbake med gjør om. */
    ulagretId: kladd && (kladd.id === valgt?.id ? endret.size > 0 : Object.keys(kladd.felter).length > 0) ? kladd.id : null,
    skriv(felt: Felt, tekst: string) {
      if (!valgt) return
      const nye = { ...felter, [felt]: tekst }
      if (tekst === lagret![felt]) delete nye[felt]
      setKladd({ id: valgt.id, felter: nye })
    },
    /** Etter lagring. Det man har skrevet siden, beholdes. */
    erLagret(id: string, sendt: Felttekster) {
      setKladd((forrige) => {
        if (forrige?.id !== id) return forrige
        const igjen = Object.entries(forrige.felter).filter(([felt, tekst]) => tekst !== sendt[felt as Felt])
        return { id, felter: Object.fromEntries(igjen) }
      })
    },
    /** Uten `id` forkastes alt, ellers bare det som gjelder den tiltaksdelen. */
    forkast(id?: string) {
      setKladd((forrige) => (id && forrige?.id !== id ? forrige : null))
    },
  }
}
