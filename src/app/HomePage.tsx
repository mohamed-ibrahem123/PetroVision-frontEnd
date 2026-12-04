import { useNavigate } from 'react-router'
import { Button } from '../components/ui/Button'
import { clearSession, getSession } from '../lib/auth/session'

// Placeholder until the dashboard screens are built.
export function HomePage() {
  const navigate = useNavigate()
  const user = getSession()?.user

  const signOut = () => {
    clearSession()
    navigate('/sign-in', { replace: true })
  }

  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 24 }}>
      <div style={{ display: 'grid', gap: 16, maxWidth: 420, textAlign: 'center' }}>
        <h1 style={{ color: 'var(--color-primary)', fontSize: 28, fontWeight: 500 }}>Signed in</h1>
        <p style={{ color: 'var(--color-muted)' }}>
          {user ? `${user.fullName} · ${user.role}${user.departmentName ? ` · ${user.departmentName}` : ''}` : ''}
        </p>
        <p style={{ color: 'var(--color-muted)' }}>The dashboard comes next.</p>
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
      </div>
    </main>
  )
}
