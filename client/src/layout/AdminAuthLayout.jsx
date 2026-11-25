import { Outlet } from 'react-router-dom'
import { AdminShell } from '../admin/components/AdminShell.jsx'

export const AdminAuthLayout = () => (
  <AdminShell>
    <Outlet />
  </AdminShell>
)
