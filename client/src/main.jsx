import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter, Navigate } from 'react-router-dom';
import { App } from './App.jsx';
import './index.css';
import { Index } from './pages/Index.jsx';
import { Apply } from './pages/Apply.jsx';
import { UserAuthLayout } from './layout/UserAuthLayout.jsx';
import RootLayout from './layout/RootLayout.jsx';
import {Login} from './pages/Login.jsx'
import { AdminAuthLayout } from './layout/AdminAuthLayout.jsx';
import { HomeRedirect, SessionGuard } from './layout/SessionGuard.jsx';
import { AdminGuard } from './admin/AdminGuard.jsx';
import { AdminLogin } from './admin/AdminLogin.jsx';
import { AdminIndex } from './admin/AdminIndex.jsx';
import { AdminApplications } from './admin/pages/AdminApplications.jsx';
import { AdminJobs } from './admin/pages/AdminJobs.jsx';
import { AdminStatistics } from './admin/pages/AdminStatistics.jsx';
import { AdminNotifications } from './admin/pages/AdminNotifications.jsx';
import Profile from './admin/applications-components/Profile.jsx';
import { Job } from './admin/jobs-components/Job.jsx';
import { UserIndex } from './user/UserIndex.jsx';
import { BrowseRoles } from './user/BrowseRoles.jsx';
import { Credentials } from './user/Credentials.jsx';
import { Exam } from './user/Exam.jsx';

const router = createBrowserRouter([
    {
      element : <App/>,
    },
    {
      path : '/',
      element : <SessionGuard allow="public"><RootLayout/></SessionGuard>,
      children : [
        {
          index : true,
          element : <Index/>
        },
        {
          path : '/login',
          element : <SessionGuard allow="guest"><Login/></SessionGuard>
        },
        {
          path : '/apply',
          element : <Apply/>
        }
      ]
      }, // Main Layout, User Index
      {
        path : '/admin/login',
        element : <SessionGuard allow="guest"><AdminLogin/></SessionGuard>
      },
      {
        path : '/admin',
        element : <AdminGuard/>,
        children : [
          {
            element : <AdminAuthLayout/>,
            children : [
              {
                index : true,
                element : <Navigate to="/admin/index" replace={true}/>
              },
              {
                path : 'index',
                element : <AdminIndex/>
              },
              {
                path : 'applications',
                element : <AdminApplications/>,
                children : [
                  {
                    path : ':id',
                    element : <Profile/>
                  }
                ]
              },
              {
                path : 'jobs',
                element : <AdminJobs/>,
                children : [
                  {
                    path : ':id',
                    element : <Job/>
                  }
                ]
              },
              {
                path : 'statistics',
                element : <AdminStatistics/>
              },
              {
                path : 'notifications',
                element : <AdminNotifications/>
              }
            ]
          }
        ]
      },
      {
        path : '/user/index',
        element : <HomeRedirect/>
      },
      {
        path : '/user/:id',
        element : <UserAuthLayout/>,
        children : [
          {
            path : '/user/:id/index',
            element : <UserIndex/>
          },
          {
            path : '/user/:id/credentials',
            element : <Credentials/>
          },
          {
            path : '/user/:id/exams',
            element : <Exam/>
          },
          {
            path : '/user/:id/roles',
            element : <BrowseRoles/>
          }
          ]
      }



  ])


createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
);
