import type { Kartfeil, Kartlag, Synlighet } from '@/map/mapContent'
import type { Kartutsnitt } from '@/map/mapSetup'
import { erPlanslag, planslag, plankilde, plantitler } from '@/plans/kinds'
import { kartmeldinger } from './mapErrors'
import { PlanDetails } from './PlanDetails'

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
  feil: Kartfeil
  /** Det tegnforklaringene gjelder. Null til kartet har meldt fra. */
  kartutsnitt: Kartutsnitt | null
  /** Det tegnes eller redigeres, så tiltaksdelene kan ikke skjules */
  tiltaksdelerLåst: boolean
}

/** Av og på for kartlagene, lukket fra start. */
export function LayerSection({ synlige, onVis, feil, kartutsnitt, tiltaksdelerLåst }: Props) {
  const { eiendomsgrenser: grensefeil } = kartmeldinger({ synlige, feil })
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
              {lag === 'eiendomsgrenser' && grensefeil && (
                <p role="alert" className="text-xs text-destructive">
                  {grensefeil}
                </p>
              )}
              {erPlanslag(lag) && synlige[lag] && (
                <PlanDetails plan={lag} utsnitt={kartutsnitt} utenKartbilde={feil[lag] ?? false} />
              )}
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
