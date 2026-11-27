import { Button } from '@/components/ui/button'

export function TopBar() {
  return (
    <header className="flex shrink-0 items-center justify-between border-b px-4 py-2">
      {/* Navnet er logo inntil videre */}
      <h1 className="text-xl font-semibold">Byggesøk</h1>
      {/* Gjør ingenting før appen får innlogging */}
      <Button variant="outline">Logg ut</Button>
    </header>
  )
}
