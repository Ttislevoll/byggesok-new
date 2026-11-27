import { Navigate, Route, Routes } from 'react-router'
import { MapLayout } from '@/map/MapLayout'
import { NewProsjektPage } from '@/prosjekter/NewProsjektPage'
import { ProsjektListPage } from '@/prosjekter/ProsjektListPage'
import { ProsjektPage } from '@/prosjekter/ProsjektPage'

export default function App() {
  return (
    <Routes>
      <Route index element={<ProsjektListPage />} />
      <Route element={<MapLayout />}>
        <Route path="prosjekter/ny" element={<NewProsjektPage />} />
        <Route path="prosjekter/:id" element={<ProsjektPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
