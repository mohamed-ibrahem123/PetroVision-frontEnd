import type { ReactNode } from 'react'
import {
  ActivityIcon, BellIcon, ChartIcon, ChatIcon, GearIcon, GridIcon, MapIcon, NoteIcon, SlidersIcon, TriangleAlertIcon, UsersIcon, VideoIcon,
} from '../../components/ui/icons'
import type { User } from '../../features/auth/api/types'

export type BadgeKey = 'alerts' | 'incidents'

export interface NavItem {
  to: string
  label: string
  icon: ReactNode
  badge?: BadgeKey
}

export interface NavSection {
  title?: string
  items: NavItem[]
}

// Permission names as the API sends them (PetroVision.DAL/Enums/PermissionType.cs).
const can = (user: User, ...permissions: string[]) => user.role === 'Manager' || permissions.some(p => user.permissions.includes(p))

/** The sidebar from the Figma design, limited to what this user may open (the API enforces the same rules). */
export function navigationFor(user: User): NavSection[] {
  if (user.role === 'Owner') {
    return [
      { items: [
        { to: '/', label: 'Dashboard', icon: <GridIcon /> },
        { to: '/incidents', label: 'Incidents', icon: <TriangleAlertIcon /> },
      ] },
      {
        title: 'Management',
        items: [
          { to: '/team', label: 'Managers', icon: <UsersIcon /> },
          { to: '/team-log', label: 'Team log', icon: <ChatIcon /> },
          { to: '/analytics', label: 'Analytics', icon: <ChartIcon /> },
        ],
      },
      { title: 'General', items: [{ to: '/settings', label: 'Settings', icon: <GearIcon /> }] },
    ]
  }

  const management: NavItem[] = [
    ...(user.role === 'Manager' ? [{ to: '/team', label: 'Management team', icon: <UsersIcon /> }] : []),
    ...(can(user, 'ViewTeamLogs') ? [{ to: '/team-log', label: 'Team log', icon: <ChatIcon /> }] : []),
    ...(user.role === 'Manager' ? [{ to: '/analytics', label: 'Analytics', icon: <ChartIcon /> }] : []),
    ...(can(user, 'ManageCameras', 'EditModelSettings') ? [{ to: '/configuration', label: 'Configuration', icon: <SlidersIcon /> }] : []),
  ]

  return [
    {
      items: [
        { to: '/', label: 'Dashboard', icon: <GridIcon /> },
        { to: '/live-monitoring', label: 'Live monitoring', icon: <VideoIcon /> },
        { to: '/floor-plan', label: 'Floor plan', icon: <MapIcon /> },
        { to: '/alerts', label: 'Alerts', icon: <BellIcon />, badge: 'alerts' },
        { to: '/incidents', label: 'Incidents', icon: <TriangleAlertIcon />, badge: 'incidents' },
        { to: '/notes', label: 'Notes', icon: <NoteIcon /> },
        { to: '/activity', label: 'My Activity', icon: <ActivityIcon /> },
      ],
    },
    ...(management.length ? [{ title: 'Management', items: management }] : []),
    { title: 'General', items: [{ to: '/settings', label: 'Settings', icon: <GearIcon /> }] },
  ]
}

export const ROLE_TITLE: Record<User['role'], string> = {
  Owner: 'Facility Owner',
  Manager: 'Safety Manager',
  Agent: 'Safety Agent',
}
