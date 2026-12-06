import { lazy } from "react";
import { createBrowserRouter, RouterProvider } from "react-router";

import { LazyRoute } from "@/app/LazyRoute";
import { StudioLayout } from "@/components/layout/StudioShell";
import { DashboardPage } from "@/features/projects";

const ProjectWorkspacePage = lazy(async () => {
  const mod = await import("@/features/projects/components/ProjectWorkspacePage");
  return { default: mod.ProjectWorkspacePage };
});
const ProjectDashboardTab = lazy(async () => {
  const mod = await import("@/features/projects/components/ProjectDashboardTab");
  return { default: mod.ProjectDashboardTab };
});
const ProjectMediaTab = lazy(async () => {
  const mod = await import("@/features/media/components/ProjectMediaTab");
  return { default: mod.ProjectMediaTab };
});
const MediaSpeakersPage = lazy(async () => {
  const mod = await import("@/features/media/components/MediaSpeakersPage");
  return { default: mod.MediaSpeakersPage };
});
const ProjectProfilesTab = lazy(async () => {
  const mod = await import("@/features/profiles/components/ProjectProfilesTab");
  return { default: mod.ProjectProfilesTab };
});
const ProjectJobsTab = lazy(async () => {
  const mod = await import("@/features/jobs/components/ProjectJobsTab");
  return { default: mod.ProjectJobsTab };
});
const SettingsPage = lazy(async () => {
  const mod = await import("@/features/settings/components/SettingsPage");
  return { default: mod.SettingsPage };
});
const NotFoundPage = lazy(async () => {
  const mod = await import("@/components/layout/NotFoundPage");
  return { default: mod.NotFoundPage };
});

const appRouter = createBrowserRouter([
  {
    element: <StudioLayout />,
    children: [
      {
        path: "/",
        element: <DashboardPage />,
      },
      {
        path: "/projects/:projectId/media/:mediaId/speakers",
        element: (
          <LazyRoute>
            <MediaSpeakersPage />
          </LazyRoute>
        ),
      },
      {
        path: "/projects/:projectId",
        element: (
          <LazyRoute>
            <ProjectWorkspacePage />
          </LazyRoute>
        ),
        children: [
          {
            index: true,
            element: (
              <LazyRoute>
                <ProjectDashboardTab />
              </LazyRoute>
            ),
          },
          {
            path: "media",
            element: (
              <LazyRoute>
                <ProjectMediaTab />
              </LazyRoute>
            ),
          },
          {
            path: "profiles",
            element: (
              <LazyRoute>
                <ProjectProfilesTab />
              </LazyRoute>
            ),
          },
          {
            path: "jobs",
            element: (
              <LazyRoute>
                <ProjectJobsTab />
              </LazyRoute>
            ),
          },
        ],
      },
      {
        path: "/settings",
        element: (
          <LazyRoute>
            <SettingsPage />
          </LazyRoute>
        ),
      },
      {
        path: "*",
        element: (
          <LazyRoute>
            <NotFoundPage />
          </LazyRoute>
        ),
      },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={appRouter} />;
}
