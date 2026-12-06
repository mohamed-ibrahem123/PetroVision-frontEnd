import { useState } from 'react'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { plural } from '../../../lib/format'
import type { Agent, Permission } from '../api/types'
import { teamApi } from '../api/teamApi'
import { Person, SkeletonRows } from '../components/bits'
import { LeaveGuard } from '../components/LeaveGuard'
import { UnsavedBar } from '../components/UnsavedBar'
import { normalize, PERMISSIONS, samePermissions, SENIOR_TEMPLATE, togglePermission } from '../permissions'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

type Drafts = Record<number, Permission[]>

export function PermissionsTab() {
  const agents = useResource('agents:Active', signal => teamApi.agents('Active', signal))

  if (agents.status === 'error') {
    return (
      <Alert actionLabel="Try again" onAction={agents.retry}>
        {agents.error}
      </Alert>
    )
  }
  if (agents.status === 'loading') {
    return (
      <section className={`${styles.card} ${styles.tableCard}`} aria-label="Permissions">
        <table className={styles.table} aria-busy="true">
          <tbody>
            <SkeletonRows columns={8} />
          </tbody>
        </table>
      </section>
    )
  }
  return <Matrix agents={agents.data} onSaved={agents.replace} />
}

function Matrix({ agents, onSaved }: { agents: Agent[]; onSaved: (agents: Agent[]) => void }) {
  const [drafts, setDrafts] = useState<Drafts>({})
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()

  const current = (agent: Agent) => drafts[agent.id] ?? agent.permissions
  const changed = agents.filter(a => drafts[a.id] && !samePermissions(drafts[a.id]!, a.permissions))
  const allSelected = agents.length > 0 && selected.size === agents.length

  const set = (agent: Agent, permissions: Permission[]) => setDrafts(d => ({ ...d, [agent.id]: permissions }))

  const toggleSelected = (id: number, on: boolean) =>
    setSelected(s => {
      const next = new Set(s)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const applyTemplate = () =>
    setDrafts(d => {
      const next = { ...d }
      for (const id of selected) next[id] = normalize(SENIOR_TEMPLATE)
      return next
    })

  const save = async () => {
    setFailure(undefined)
    setSaving(true)
    try {
      const saved = await teamApi.setTeamPermissions(changed.map(a => ({ agentId: a.id, permissions: drafts[a.id]! })))
      onSaved(agents.map(a => saved.find(s => s.id === a.id) ?? a))
      setDrafts({})
      setSelected(new Set())
      pushToast({
        tone: 'success',
        title: 'Permissions saved',
        message: `${plural(saved.length, 'agent')} updated. They sign in again to use the new permissions.`,
        durationMs: 6_000,
      })
    } catch (error) {
      setFailure(errorText(error, 'Could not save the permissions. Nothing was changed. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <LeaveGuard dirty={changed.length > 0 && !saving} />
      <div className={styles.filters}>
        <Button type="button" onClick={applyTemplate} disabled={selected.size === 0 || saving}>
          Apply Senior template to selected
        </Button>
        <span className={styles.muted} aria-live="polite">
          {selected.size > 0 ? `${plural(selected.size, 'agent')} selected` : 'Select agents to apply the Senior template.'}
        </span>
      </div>
      <section className={`${styles.card} ${styles.tableCard}`} aria-label="Permissions">
        {failure && <Alert>{failure}</Alert>}
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">
                <input
                  type="checkbox"
                  aria-label="Select all agents"
                  checked={allSelected}
                  disabled={agents.length === 0 || saving}
                  onChange={event => setSelected(event.target.checked ? new Set(agents.map(a => a.id)) : new Set())}
                />
              </th>
              <th scope="col">Agent</th>
              {PERMISSIONS.map(p => (
                <th key={p.key} scope="col" className={styles.center}>
                  {p.column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {agents.length === 0 && (
              <tr>
                <td colSpan={2 + PERMISSIONS.length} className={styles.empty}>
                  No active agents. Approve a sign-up request to add one.
                </td>
              </tr>
            )}
            {agents.map(agent => (
              <tr key={agent.id}>
                <td>
                  <input
                    type="checkbox"
                    aria-label={`Select ${agent.fullName}`}
                    checked={selected.has(agent.id)}
                    disabled={saving}
                    onChange={event => toggleSelected(agent.id, event.target.checked)}
                  />
                </td>
                <td>
                  <Person name={agent.fullName} />
                </td>
                {PERMISSIONS.map(p => (
                  <td key={p.key} className={styles.center}>
                    <input
                      type="checkbox"
                      role="switch"
                      className={styles.switch}
                      aria-label={`${p.label} for ${agent.fullName}`}
                      checked={current(agent).includes(p.key)}
                      disabled={saving}
                      onChange={event => set(agent, togglePermission(current(agent), p.key, event.target.checked))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.footnote}>
          Permissions stay until you turn them off. An agent whose permissions change is signed out and signs in again to use them. The
          Senior template turns on Floor plan, Reassign, Team Logs and Announce, and you can still edit it afterwards.
        </p>
        {changed.length > 0 && (
          <UnsavedBar
            saving={saving}
            onCancel={() => {
              setDrafts({})
              setFailure(undefined)
            }}
            onSave={() => void save()}
          />
        )}
      </section>
    </>
  )
}
