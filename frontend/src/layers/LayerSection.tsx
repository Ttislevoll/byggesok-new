import type { Kartlag, Planlag, Synlighet } from '@/map/mapContent'
import { tegnforklaring } from '@/map/mapSetup'

/** Øverste lag i kartet står først */
const rader: [Kartlag, string][] = [
  ['tiltaksdeler', 'Tiltaksdeler'],
  ['eiendommer', 'Prosjektets eiendommer'],
  ['eiendomsgrenser', 'Eiendomsgrenser'],
  ['reguleringsplan', 'Reguleringsplan'],
  ['kommuneplan', 'Kommuneplan'],
]

const erPlanlag = (lag: Kartlag): lag is Planlag => lag === 'reguleringsplan' || lag === 'kommuneplan'

type Props = {
  synlige: Synlighet
  onVis: (lag: Kartlag, synlig: boolean) => void
  /** Planlagene der kartbildet uteble */
  feil: Record<Planlag, boolean>
}

/** Av og på for kartlagene, lukket fra start. */
export function LayerSection({ synlige, onVis, feil }: Props) {
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-base font-semibold">Kartlag</summary>
      <ul className="mt-2 flex flex-col gap-1">
        {rader.map(([lag, navn]) => (
          <li key={lag}>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={synlige[lag]} onChange={(e) => onVis(lag, e.target.checked)} />
              {navn}
            </label>
            {erPlanlag(lag) && synlige[lag] && (
              <div className="mt-1 ml-5 flex flex-col gap-1">
                {feil[lag] && (
                  <p role="alert" className="text-destructive">
                    Får ikke hentet {navn.toLowerCase()}
                  </p>
                )}
                {/* Bildet er stort og vises i full størrelse, så teksten kan leses */}
                <div
                  role="region"
                  aria-label={`Tegnforklaring for ${navn.toLowerCase()}`}
                  tabIndex={0}
                  className="max-h-48 overflow-auto rounded-md border bg-white"
                >
                  <img src={tegnforklaring(lag)} alt="Tegnforklaring" className="max-w-none" />
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
        <p>
          Tomt kart betyr ikke at det ikke finnes en plan. Andre vertikalnivåer enn på grunnen vises ikke. Planforslag
          vises ikke i kartet. Spør kommunen.
        </p>
        <p>Kilde: Direktoratet for byggkvalitet og kommunene</p>
      </div>
    </details>
  )
}
