import React from 'react'
import { Outlet } from 'react-router-dom'
import RootLayout from './layout/RootLayout'
import { UserAuthLayout } from './layout/UserAuthLayout'
import { AdminAuthLayout } from './layout/AdminAuthLayout'

export const App = () => {
  return (
    <>
      <RootLayout/>
      {/* <AuthLayout/> */}
      <AdminAuthLayout/>
    </>
  )
}

