import { Outlet } from 'react-router'
import { TopBar } from './TopBar'

/** Toppfeltet over alle sidene. */
export function AppLayout() {
  return (
    <div className="flex h-screen flex-col">
      <TopBar />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </div>
    </div>
  )
}
