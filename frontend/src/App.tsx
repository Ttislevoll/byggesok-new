import { ServerStatus } from '@/status/ServerStatus'

export default function App() {
  return (
    <main className="p-8">
      <h1 className="mb-2 text-2xl font-semibold">Byggesøk</h1>
      <ServerStatus />
    </main>
  )
}
