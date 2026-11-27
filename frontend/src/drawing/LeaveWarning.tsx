import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { Button } from '@/components/ui/button'
import { Modal } from '@/components/ui/modal'

/** Varsler før man forlater siden med en tegning som ikke er lagret. */
export function LeaveWarning({ ulagret }: { ulagret: boolean }) {
  // Er prosjektet slettet, er det ingenting å bli værende for
  const sperre = useBlocker(({ nextLocation }) => ulagret && !nextLocation.state?.slettet)

  // Ble tegningen lagret mens varselet sto, fullføres navigeringen
  useEffect(() => {
    if (!ulagret && sperre.state === 'blocked') sperre.proceed()
  }, [ulagret, sperre])

  // Lukking og omlasting av fanen. Da viser nettleseren sin egen tekst.
  useEffect(() => {
    if (!ulagret) return
    const varsle = (hendelse: BeforeUnloadEvent) => hendelse.preventDefault()
    window.addEventListener('beforeunload', varsle)
    return () => window.removeEventListener('beforeunload', varsle)
  }, [ulagret])

  if (sperre.state !== 'blocked') return null
  return (
    <Modal tittel="Tegningen er ikke lagret" onLukk={() => sperre.reset()}>
      <p>Forlater du siden, går tegningen tapt.</p>
      <div className="flex gap-2">
        <Button variant="destructive" onClick={() => sperre.proceed()}>
          Forlat siden
        </Button>
        <Button variant="outline" onClick={() => sperre.reset()}>
          Bli her
        </Button>
      </div>
    </Modal>
  )
}
