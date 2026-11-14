import React from 'react'
import { Outlet } from 'react-router-dom'
import { AdminNavbar } from '../admin/components/AdminNavbar'

export const AdminAuthLayout = () => {
  return (
    <>
      <AdminNavbar/>
      <div className='mt-20'></div>
      <Outlet/>
    </>
  )
}
