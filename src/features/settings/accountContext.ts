import { useOutletContext } from 'react-router'
import type { User } from '../auth/api/types'

export interface AccountContext {
  user: User
  updateUser: (user: User) => void
  photoUrl?: string
}

export const useAccount = () => useOutletContext<AccountContext>()
