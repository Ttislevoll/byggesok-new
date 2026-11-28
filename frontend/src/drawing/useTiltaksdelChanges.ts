import { useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { oppdaterForslag } from '@/eiendom/queries'
import {
  endreTiltaksdel,
  opprettTiltaksdel,
  slettTiltaksdel,
  type NyTiltaksdel,
  type Tiltaksdel,
  type TiltaksdelSkjema,
} from './api'
import { tiltaksdelvalg } from './queries'

/** En lagret endring. `null` betyr at tiltaksdelen ikke fantes. */
type Steg = { før: Tiltaksdel | null; etter: Tiltaksdel | null }

/** Hva angre eller gjør om traff. `finnes` er usann når tiltaksdelen ble borte. */
export type Gjenopprettet = { tiltaksdel: Tiltaksdel; finnes: boolean }

/**
 * Alle endringer av tiltaksdelene i et prosjekt, med historikk for angre og gjør om.
 * Hver endring lagres med en gang, én om gangen. Historikken lever like lenge som komponenten.
 */
export function useTiltaksdelChanges(prosjektId: string) {
  const klient = useQueryClient()
  const nøkkel = tiltaksdelvalg(prosjektId).queryKey
  const gjort = useRef<Steg[]>([])
  const angret = useRef<Steg[]>([])
  const [antall, setAntall] = useState({ gjort: 0, angret: 0 })
  const kø = useRef<Promise<unknown>>(Promise.resolve())

  const iKø = <T>(jobb: () => Promise<T>) => {
    const resultat = kø.current.then(jobb)
    kø.current = resultat.catch(() => {})
    return resultat
  }
  const tell = () => setAntall({ gjort: gjort.current.length, angret: angret.current.length })
  const registrer = (steg: Steg) => {
    gjort.current.push(steg)
    angret.current = []
    tell()
  }

  const liste = () => klient.getQueryData(nøkkel) ?? []
  const finn = (id: string) => liste().find((d) => d.id === id)
  const oppdater = async () => {
    await Promise.all([
      klient.invalidateQueries({ queryKey: nøkkel }),
      // «Sist endret» på forsiden
      klient.invalidateQueries({ queryKey: ['prosjekter'] }),
    ])
    oppdaterForslag(klient, prosjektId)
  }

  /**
   * Gjør tiltaksdelen lik `ønsket` og lagrer. `null` sletter den.
   * Med `visStraks` vises den før den er lagret, så kartet ikke hopper tilbake imens.
   */
  async function sett(id: string, ønsket: Tiltaksdel | null, visStraks = false) {
    await klient.cancelQueries({ queryKey: nøkkel })
    const forrige = liste()
    const finnes = forrige.some((d) => d.id === id)
    if (visStraks && ønsket) klient.setQueryData(nøkkel, forrige.map((d) => (d.id === id ? ønsket : d)))
    try {
      if (!ønsket) {
        await slettTiltaksdel(prosjektId, id)
        return null
      }
      return finnes ? await endreTiltaksdel(prosjektId, ønsket) : await opprettTiltaksdel(prosjektId, ønsket)
    } catch (feil) {
      klient.setQueryData(nøkkel, forrige)
      throw feil
    } finally {
      await oppdater()
    }
  }

  /** Flytter siste steg fra den ene bunken til den andre, når det er lagret. */
  const gå = (fra: typeof gjort, til: typeof gjort, side: keyof Steg) =>
    iKø(async (): Promise<Gjenopprettet | null> => {
      const steg = fra.current.at(-1)
      if (!steg) return null
      const ønsket = steg[side]
      const tiltaksdel = (ønsket ?? steg.før ?? steg.etter)!
      await sett(tiltaksdel.id, ønsket)
      fra.current.pop()
      til.current.push(steg)
      tell()
      return { tiltaksdel, finnes: ønsket !== null }
    })

  return {
    kanAngre: antall.gjort > 0,
    kanGjøreOm: antall.angret > 0,
    angre: () => gå(gjort, angret, 'før'),
    gjørOm: () => gå(angret, gjort, 'etter'),
    opprett: (ny: NyTiltaksdel) =>
      iKø(async () => {
        const lagret = await opprettTiltaksdel(prosjektId, ny)
        await oppdater()
        registrer({ før: null, etter: lagret })
        return lagret
      }),
    endre: (id: string, felter: Partial<TiltaksdelSkjema & Pick<Tiltaksdel, 'geometri'>>) =>
      iKø(async () => {
        const før = finn(id)
        if (!før) return
        const ønsket = { ...før, ...felter }
        if (JSON.stringify(ønsket) === JSON.stringify(før)) return
        registrer({ før, etter: await sett(id, ønsket, 'geometri' in felter) })
      }),
    slett: (id: string) =>
      iKø(async () => {
        const før = finn(id)
        if (!før) return
        await sett(id, null)
        registrer({ før, etter: null })
      }),
  }
}
