import { useQuery } from '@tanstack/react-query'

type Status = {
  database: boolean
  postgisVersjon: string | null
}

async function hentStatus(): Promise<Status> {
  const svar = await fetch('/api/status')
  if (!svar.ok) throw new Error(`Status ${svar.status}`)
  return svar.json()
}

export function ServerStatus() {
  const { data, isPending, isError } = useQuery({ queryKey: ['status'], queryFn: hentStatus })

  if (isPending) return <p>Kontrollerer tilkoblingen …</p>
  if (isError) return <p role="alert">Får ikke kontakt med backend</p>
  if (!data.database) return <p role="alert">Backend får ikke kontakt med databasen</p>
  if (!data.postgisVersjon) return <p role="alert">Databasen mangler PostGIS</p>
  return <p>Database med PostGIS {data.postgisVersjon}</p>
}
