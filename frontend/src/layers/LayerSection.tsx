import type { Kartlag, Synlighet } from '@/map/mapContent'

/** Øverste lag i kartet står først */
const rader: [Kartlag, string][] = [
  ['tiltaksdeler', 'Tiltaksdeler'],
  ['eiendommer', 'Prosjektets eiendommer'],
  ['eiendomsgrenser', 'Eiendomsgrenser'],
]

type Props = {
  synlige: Synlighet
  onVis: (lag: Kartlag, synlig: boolean) => void
}

/** Av og på for kartlagene, lukket fra start. */
export function LayerSection({ synlige, onVis }: Props) {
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
          </li>
        ))}
      </ul>
    </details>
  )
}
