import { useState } from 'react'
import { tegnforklaringer, utenTreff, type Kartutsnitt } from '@/map/mapSetup'
import { plantitler, type Planslag } from '@/plans/kinds'

type Svar = 'treff' | 'tomt' | 'feil'

type Props = { plan: Planslag; utsnitt: Kartutsnitt | null; utenKartbilde: boolean }

/** Under raden til et planlag som er på: tegnforklaringen, og om noe ikke kunne hentes. */
export function PlanDetails({ plan, utsnitt, utenKartbilde }: Props) {
  const ønsket = utsnitt ? tegnforklaringer(plan, utsnitt) : []
  const [svar, setSvar] = useState<Record<string, Svar>>({})
  // Den forrige står til alle bildene for det nye utsnittet er hentet, eller ett av dem svikter
  const [forrige, setForrige] = useState<typeof ønsket>([])
  const nøkkel = ønsket.map((del) => del.url).join()
  const [sistØnsket, setSistØnsket] = useState(nøkkel)
  const ferdig = ønsket.every((del) => svar[del.url]) || ønsket.some((del) => svar[del.url] === 'feil')
  const deler = ferdig ? ønsket : forrige
  if (nøkkel !== sistØnsket) {
    // Nytt utsnitt: bare svarene for bildene som blir stående, huskes. Resten hentes på nytt, også etter en feil.
    const beholdt = forrige.some((del) => svar[del.url] === 'feil') ? [] : forrige
    setSistØnsket(nøkkel)
    setForrige(beholdt)
    setSvar(Object.fromEntries(beholdt.map((del) => [del.url, svar[del.url]])))
  } else if (ferdig && ønsket.some((del, i) => del.url !== forrige[i]?.url)) {
    setForrige(ønsket)
  }

  const feilet = deler.some((del) => svar[del.url] === 'feil')
  const treff = feilet ? [] : deler.filter((del) => svar[del.url] === 'treff')
  // Alle bildene må ligge i siden for å bli hentet, også de som ikke vises ennå
  const hentes = [...deler, ...ønsket.filter((del) => deler.every((d) => d.url !== del.url))]
  const grunnlagsnavn = ønsket.at(-1)?.navn
  const navn = plantitler[plan].toLowerCase()

  return (
    <div className="mt-1 ml-5 flex flex-col gap-1">
      {(utenKartbilde || feilet) && (
        <p role="alert" className="text-destructive">
          Får ikke hentet {navn}
        </p>
      )}
      {!feilet && deler.length > 0 && treff.length === 0 && (
        <p className="text-muted-foreground">Ingen tegnforklaring for dette kartutsnittet</p>
      )}
      {/* Bildene er store og vises i full størrelse, så teksten kan leses */}
      <div
        role="region"
        aria-label={`Tegnforklaring for ${navn}`}
        tabIndex={0}
        hidden={treff.length === 0}
        className="max-h-48 overflow-auto rounded-md border bg-white text-black"
      >
        {hentes.map((del) => {
          const synlig = treff.includes(del)
          // Grunnlaget alene trenger ingen overskrift
          const overskrift = synlig && (del.navn !== grunnlagsnavn || treff.length > 1)
          return (
            <div key={del.url}>
              {overskrift && <h4 className="px-1 pt-1 font-semibold">{del.navn}</h4>}
              <img
                src={del.url}
                alt={synlig ? `Tegnforklaring ${del.navn.toLowerCase()}` : ''}
                hidden={!synlig}
                className="max-w-none"
                onLoad={(e) => {
                  const resultat = utenTreff(e.currentTarget) ? 'tomt' : 'treff'
                  setSvar((s) => ({ ...s, [del.url]: resultat }))
                }}
                onError={() => setSvar((s) => ({ ...s, [del.url]: 'feil' }))}
              />
            </div>
          )
        })}
      </div>
    </div>
  )
}
