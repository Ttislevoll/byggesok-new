import { useState } from 'react'
import type { Kartlag, Synlighet } from '@/map/mapContent'
import { tegnforklaring } from '@/map/mapSetup'
import { erPlanslag, planslag, plankilde, plantitler, type Planslag } from '@/plans/kinds'

/** Øverste lag i kartet står først */
const rader: [Kartlag, string][] = [
  ['tiltaksdeler', 'Tiltaksdeler'],
  ['eiendommer', 'Prosjektets eiendommer'],
  ['eiendomsgrenser', 'Eiendomsgrenser'],
  ...planslag.map((plan): [Kartlag, string] => [plan, plantitler[plan]]),
]

type Props = {
  synlige: Synlighet
  onVis: (lag: Kartlag, synlig: boolean) => void
  /** Planlagene der kartbildet uteble */
  feil: Partial<Record<Planslag, boolean>>
  /** Det tegnes eller redigeres, så tiltaksdelene kan ikke skjules */
  tiltaksdelerLåst: boolean
}

/** Av og på for kartlagene, lukket fra start. */
export function LayerSection({ synlige, onVis, feil, tiltaksdelerLåst }: Props) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-base font-semibold">Kartlag</summary>
      <ul className="mt-2 flex flex-col gap-1">
        {rader.map(([lag, navn]) => {
          const låst = lag === 'tiltaksdeler' && tiltaksdelerLåst
          return (
            <li key={lag}>
              <label
                className="flex cursor-pointer items-center gap-2 has-disabled:cursor-default"
                title={låst ? 'Kan ikke skjules mens du tegner eller redigerer' : undefined}
              >
                <input
                  type="checkbox"
                  checked={synlige[lag]}
                  disabled={låst}
                  onChange={(e) => onVis(lag, e.target.checked)}
                />
                {navn}
              </label>
              {erPlanslag(lag) && synlige[lag] && <PlanDetails plan={lag} utenKartbilde={feil[lag] ?? false} />}
            </li>
          )
        })}
      </ul>
      <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
        <p>
          Tomt kart betyr ikke at det ikke finnes en plan. Andre vertikalnivåer enn på grunnen vises ikke. Planforslag
          vises ikke i kartet. Spør kommunen.
        </p>
        <p>{plankilde}</p>
      </div>
    </details>
  )
}

/** Under raden til et planlag som er på: tegnforklaringen, og om noe ikke kunne hentes. */
function PlanDetails({ plan, utenKartbilde }: { plan: Planslag; utenKartbilde: boolean }) {
  const [utenForklaring, setUtenForklaring] = useState(false)
  const navn = plantitler[plan].toLowerCase()
  return (
    <div className="mt-1 ml-5 flex flex-col gap-1">
      {(utenKartbilde || utenForklaring) && (
        <p role="alert" className="text-destructive">
          Får ikke hentet {navn}
        </p>
      )}
      {!utenForklaring && (
        // Bildet er stort og vises i full størrelse, så teksten kan leses
        <div
          role="region"
          aria-label={`Tegnforklaring for ${navn}`}
          tabIndex={0}
          className="max-h-48 overflow-auto rounded-md border bg-white"
        >
          <img
            src={tegnforklaring(plan)}
            alt="Tegnforklaring"
            className="max-w-none"
            onError={() => setUtenForklaring(true)}
          />
        </div>
      )}
    </div>
  )
}
