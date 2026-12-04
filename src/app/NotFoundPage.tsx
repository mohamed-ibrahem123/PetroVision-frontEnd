import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100%', padding: 24, textAlign: 'center' }}>
      <div style={{ display: 'grid', gap: 12 }}>
        <h1 style={{ color: 'var(--color-primary)' }}>Page not found</h1>
        <p style={{ color: 'var(--color-muted)' }}>The address may be mistyped, or the page has moved.</p>
        <Link to="/sign-in">Go to sign in</Link>
      </div>
    </main>
  )
}
