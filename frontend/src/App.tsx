import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '@/layout/AppLayout'
import { MapLayout } from '@/map/MapLayout'
import { NewProsjektPage } from '@/prosjekter/NewProsjektPage'
import { ProsjektListPage } from '@/prosjekter/ProsjektListPage'
import { ProsjektPage } from '@/prosjekter/ProsjektPage'

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<ProsjektListPage />} />
        <Route element={<MapLayout />}>
          <Route path="prosjekter/ny" element={<NewProsjektPage />} />
          <Route path="prosjekter/:id" element={<ProsjektPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
