import React from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { Index } from '../pages/Index.jsx'
import { App } from '../App.jsx'
import { Outlet } from 'react-router-dom'
import { Navbar } from '../components/Navbar.jsx'

const RootLayout = () => {
  return (
    <>
    <Navbar/>
    <Outlet/>
    </>
  )
}

export default RootLayout