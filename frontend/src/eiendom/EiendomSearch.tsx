import { useState } from 'react'
import { AddressSearch } from './AddressSearch'
import type { Matrikkel } from './api'
import { MatrikkelSearch } from './MatrikkelSearch'

type Props = {
  /** Prosjektets kommune. Begrenser søket når den er satt. */
  kommunenummer: string | null
  onVelg: (matrikkel: Matrikkel) => void
}

export function EiendomSearch({ kommunenummer, onVelg }: Props) {
  // Sist valgte kommune, som forslag i matrikkelsøket
  const [valgtKommune, setValgtKommune] = useState('')

  return (
    <section aria-label="Eiendomssøk" className="flex flex-col gap-3 text-sm">
      <h2 className="text-base font-semibold">Søk etter eiendom</h2>
      <AddressSearch
        kommunenummer={kommunenummer}
        onVelg={({ kommunenummer, gnr, bnr, festenr }) => {
          setValgtKommune(kommunenummer)
          onVelg({ kommunenummer, gnr, bnr, festenr })
        }}
      />
      <h3 className="font-medium">Matrikkel</h3>
      <MatrikkelSearch
        kommunenummer={kommunenummer ?? valgtKommune}
        låst={kommunenummer !== null}
        onKommune={setValgtKommune}
        onSøk={onVelg}
      />
    </section>
  )
}
