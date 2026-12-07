import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { AlertsPage } from '../features/alerts/AlertsPage'
import { AlertDetailPage } from '../features/alerts/AlertDetailPage'
import { AlertsAccess } from '../features/alerts/AlertsAccess'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { ResetPasswordPage } from '../features/auth/pages/ResetPasswordPage'
import { SignInPage } from '../features/auth/pages/SignInPage'
import { SignUpPage } from '../features/auth/pages/SignUpPage'
import { SignUpSubmittedPage } from '../features/auth/pages/SignUpSubmittedPage'
import { AddCameraPage } from '../features/configuration/pages/AddCameraPage'
import { CameraSettingsPage } from '../features/configuration/pages/CameraSettingsPage'
import { ConfigurationPage } from '../features/configuration/pages/ConfigurationPage'
import { HomePage } from '../features/dashboard/pages/HomePage'
import { IncidentDetail } from '../features/incidents/IncidentDetail'
import { IncidentList } from '../features/incidents/IncidentList'
import { Inbox } from '../features/notes/Inbox'
import { NotesList, NotesPage } from '../features/notes/NotesPage'
import { TeamChat } from '../features/notes/TeamChat'
import { TeamLogs } from '../features/notes/TeamLogs'
import { LiveCameraPage } from '../features/live/pages/LiveCameraPage'
import { LiveMonitoringPage } from '../features/live/pages/LiveMonitoringPage'
import { AgentProfilePage } from '../features/team/pages/AgentProfilePage'
import { AgentsTab } from '../features/team/pages/AgentsTab'
import { CameraRequestPage } from '../features/team/pages/CameraRequestPage'
import { CameraRequestsTab } from '../features/team/pages/CameraRequestsTab'
import { PermissionsTab } from '../features/team/pages/PermissionsTab'
import { SignupRequestPage } from '../features/team/pages/SignupRequestPage'
import { SignupRequestsTab } from '../features/team/pages/SignupRequestsTab'
import { DepartmentsPage } from '../features/facility/DepartmentsPage'
import { ManagersPage } from '../features/facility/ManagersPage'
import { TeamGate, TeamLayout } from '../features/team/pages/TeamLayout'
import { NotFoundPage } from './NotFoundPage'
import { RequireAuth } from './RequireAuth'
import { AppShell } from './shell/AppShell'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <HomePage /> },
      { path: 'settings', lazy: async () => ({ Component: (await import('../features/settings/SettingsPage')).SettingsPage }) },
      { path: 'analytics', lazy: async () => ({ Component: (await import('../features/analytics/AnalyticsPage')).AnalyticsPage }) },
      { path: 'notes', element: <NotesPage />, children: [
        { index: true, element: <NotesList /> },
        { path: 'chat', element: <TeamChat /> },
        { path: 'handover', element: <NotesList key="handover" handover /> },
      ] },
      { path: 'team-log', element: <TeamLogs /> },
      { path: 'activity', element: <TeamLogs personal /> },
      { path: 'inbox', element: <Inbox /> },
      { path: 'alerts', element: <AlertsAccess><AlertsPage /></AlertsAccess> },
      { path: 'alerts/:id', element: <AlertsAccess><AlertDetailPage /></AlertsAccess> },
      { path: 'incidents', element: <IncidentList /> },
      { path: 'incidents/:id', element: <IncidentDetail /> },
      { path: 'live-monitoring', element: <LiveMonitoringPage /> },
      { path: 'live-monitoring/:id', element: <LiveCameraPage /> },
      { path: 'configuration', element: <ConfigurationPage /> },
      { path: 'configuration/cameras/new', element: <AddCameraPage /> },
      { path: 'configuration/cameras/:id', element: <CameraSettingsPage /> },
      {
        path: 'team',
        element: (
          <TeamGate>
            <TeamLayout />
          </TeamGate>
        ),
        children: [
          { index: true, element: <Navigate to="sign-ups" replace /> },
          { path: 'sign-ups', element: <SignupRequestsTab /> },
          { path: 'departments', element: <TeamGate ownerOnly><DepartmentsPage /></TeamGate> },
          { path: 'managers', element: <TeamGate ownerOnly><ManagersPage /></TeamGate> },
          { path: 'agents', element: <TeamGate managerOnly><AgentsTab /></TeamGate> },
          { path: 'camera-requests', element: <TeamGate managerOnly><CameraRequestsTab /></TeamGate> },
          { path: 'permissions', element: <TeamGate managerOnly><PermissionsTab /></TeamGate> },
        ],
      },
      { path: 'team/sign-ups/:userId', element: <TeamGate><SignupRequestPage /></TeamGate> },
      { path: 'team/agents/:id', element: <TeamGate managerOnly><AgentProfilePage /></TeamGate> },
      { path: 'team/camera-requests/:id', element: <TeamGate managerOnly><CameraRequestPage /></TeamGate> },
    ],
  },
  { path: '/sign-in', element: <SignInPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/reset-password', element: <ResetPasswordPage /> },
  { path: '/sign-up', element: <SignUpPage /> },
  { path: '/sign-up/submitted', element: <SignUpSubmittedPage /> },
  { path: '*', element: <NotFoundPage /> },
]

export const router = createBrowserRouter(routes)
