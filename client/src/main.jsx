import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import {
  RouterProvider,
  createBrowserRouter,
  Navigate,
} from "react-router-dom";
import "./index.css";
import { MotionProvider } from "./motion";
import { Index } from "./pages/Index.jsx";
import RootLayout from "./layout/RootLayout.jsx";
import {
  HomeRedirect,
  SessionChecking,
  SessionGuard,
} from "./layout/SessionGuard.jsx";
import { AdminGuard } from "./admin/AdminGuard.jsx";

/* Code splitting: only the public careers home ships in the first download.
   Every other page loads on demand through React Router's `lazy`, so the
   current page stays on screen while the next one's code arrives.
   lazyPage(() => import(...), 'ExportName', wrap?) -> route.lazy */
const lazyPage = (load, name, wrap) => async () => {
  const Page = (await load())[name];
  return { Component: wrap ? () => wrap(<Page />) : Page };
};
const guest = (page) => <SessionGuard allow="guest">{page}</SessionGuard>;

const router = createBrowserRouter([
  {
    lazy: lazyPage(() => import("./App.jsx"), "App"),
  },
  {
    path: "/",
    element: (
      <SessionGuard allow="guest">
        <RootLayout />
      </SessionGuard>
    ),
    HydrateFallback: SessionChecking,
    children: [
      {
        index: true,
        element: <Index />,
      },
      {
        path: "/login",
        lazy: lazyPage(() => import("./pages/Login.jsx"), "Login", guest),
      },
      {
        path: "/forgot-password",
        lazy: lazyPage(
          () => import("./pages/ForgotPassword.jsx"),
          "ForgotPassword",
          guest,
        ),
      },
      {
        path: "/reset-password",
        lazy: lazyPage(
          () => import("./pages/ResetPassword.jsx"),
          "ResetPassword",
          guest,
        ),
      },
      {
        path: "/apply",
        lazy: lazyPage(() => import("./pages/Apply.jsx"), "Apply"),
      },
    ],
  }, // Main Layout, User Index
  {
    path: "/admin/login",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(() => import("./admin/AdminLogin.jsx"), "AdminLogin", guest),
  },
  {
    path: "/admin/forgot-password",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(
      () => import("./admin/AdminForgotPassword.jsx"),
      "AdminForgotPassword",
      guest,
    ),
  },
  {
    path: "/admin/reset-password",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(
      () => import("./admin/AdminResetPassword.jsx"),
      "AdminResetPassword",
      guest,
    ),
  },
  {
    // Links from staff emails. Public: the one-time token is the credential.
    path: "/admin/invite",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(
      () => import("./pages/AcceptInvite.jsx"),
      "AcceptInvite",
      guest,
    ),
  },
  {
    path: "/admin/confirm-email",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(
      () => import("./pages/ConfirmEmail.jsx"),
      "ConfirmEmail",
      guest,
    ),
  },
  {
    path: "/admin",
    element: <AdminGuard />,
    HydrateFallback: SessionChecking,
    children: [
      {
        lazy: lazyPage(
          () => import("./layout/AdminAuthLayout.jsx"),
          "AdminAuthLayout",
        ),
        children: [
          {
            index: true,
            element: <Navigate to="/admin/index" replace={true} />,
          },
          {
            path: "index",
            lazy: lazyPage(
              () => import("./admin/AdminIndex.jsx"),
              "AdminIndex",
            ),
          },
          {
            path: "applications",
            lazy: lazyPage(
              () => import("./admin/pages/AdminApplications.jsx"),
              "AdminApplications",
            ),
            children: [
              {
                path: ":id",
                lazy: lazyPage(
                  () => import("./admin/applications-components/Profile.jsx"),
                  "default",
                ),
              },
            ],
          },
          {
            path: "exams",
            lazy: lazyPage(
              () => import("./admin/pages/AdminExams.jsx"),
              "AdminExams",
              (page) => <SessionGuard allow="manager">{page}</SessionGuard>,
            ),
          },
          {
            path: "exams/:id/edit",
            lazy: lazyPage(
              () => import("./admin/exams-components/ExamEditor.jsx"),
              "ExamEditor",
              (page) => <SessionGuard allow="manager">{page}</SessionGuard>,
            ),
          },
          {
            path: "exams/:id/review",
            lazy: lazyPage(
              () => import("./admin/exams-components/ExamEditor.jsx"),
              "ExamEditor",
              (page) => <SessionGuard allow="manager">{page}</SessionGuard>,
            ),
          },
          {
            path: "jobs",
            lazy: lazyPage(
              () => import("./admin/pages/AdminJobs.jsx"),
              "AdminJobs",
            ),
            children: [
              {
                path: ":id",
                lazy: lazyPage(
                  () => import("./admin/jobs-components/Job.jsx"),
                  "Job",
                ),
              },
            ],
          },
          {
            path: "statistics",
            lazy: lazyPage(
              () => import("./admin/pages/AdminStatistics.jsx"),
              "AdminStatistics",
            ),
          },
          {
            path: "logs",
            lazy: lazyPage(
              () => import("./admin/pages/AdminLogs.jsx"),
              "AdminLogs",
            ),
          },
          {
            path: "notifications",
            lazy: lazyPage(
              () => import("./admin/pages/AdminNotifications.jsx"),
              "AdminNotifications",
            ),
          },
          {
            path: "account",
            lazy: lazyPage(
              () => import("./admin/pages/AdminAccount.jsx"),
              "AdminAccount",
            ),
          },
          {
            path: "staff",
            lazy: lazyPage(
              () => import("./admin/pages/AdminStaff.jsx"),
              "AdminStaff",
              (page) => <SessionGuard allow="manager">{page}</SessionGuard>,
            ),
          },
        ],
      },
    ],
  },
  {
    path: "/user/index",
    element: <HomeRedirect />,
    HydrateFallback: SessionChecking,
  },
  {
    path: "/user/:id",
    HydrateFallback: SessionChecking,
    lazy: lazyPage(
      () => import("./layout/UserAuthLayout.jsx"),
      "UserAuthLayout",
    ),
    children: [
      {
        path: "/user/:id/index",
        lazy: lazyPage(() => import("./user/UserIndex.jsx"), "UserIndex"),
      },
      {
        path: "/user/:id/credentials",
        lazy: lazyPage(() => import("./user/Credentials.jsx"), "Credentials"),
      },
      {
        path: "/user/:id/exams",
        lazy: lazyPage(() => import("./user/Exam.jsx"), "Exam"),
      },
      {
        path: "/user/:id/roles",
        lazy: lazyPage(() => import("./user/BrowseRoles.jsx"), "BrowseRoles"),
      },
      {
        path: "/user/:id/apply",
        lazy: lazyPage(() => import("./user/UserApply.jsx"), "UserApply"),
      },
    ],
  },
]);

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MotionProvider>
      <RouterProvider router={router} />
    </MotionProvider>
  </StrictMode>,
);
