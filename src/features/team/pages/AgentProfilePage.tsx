import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { Button } from '../../../components/ui/Button'
import { Dialog } from '../../../components/ui/Dialog'
import { pushToast } from '../../../components/ui/toast/toastStore'
import { formatTime } from '../../../lib/format'
import type { AgentDetail, Permission } from '../api/types'
import { teamApi } from '../api/teamApi'
import { BackLink, Email, Fact, Pill } from '../components/bits'
import { LeaveGuard } from '../components/LeaveGuard'
import { PermissionToggles } from '../components/PermissionToggles'
import { UnsavedBar } from '../components/UnsavedBar'
import { normalize, samePermissions, SENIOR_TEMPLATE } from '../permissions'
import { activityText } from '../text'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

const LIST = '/team/agents'
const ACTIVITY_SHOWN = 5

export function AgentProfilePage() {
  const id = Number(useParams().id)
  const agent = useResource(`agent:${id}`, signal => teamApi.agent(id, signal))

  return (
    <div className={styles.page}>
      {agent.status === 'loading' && (
        <div className={styles.detailHeader}>
          <BackLink to={LIST} />
          <p className={styles.muted} role="status">
            Loading the agent…
          </p>
        </div>
      )}
      {agent.status === 'error' && (
        <>
          <div className={styles.detailHeader}>
            <BackLink to={LIST} />
          </div>
          <Alert actionLabel="Try again" onAction={agent.retry}>
            {agent.error}
          </Alert>
        </>
      )}
      {agent.status === 'ready' && <Profile key={id} agent={agent.data} onSaved={next => agent.replace(next)} />}
    </div>
  )
}

function Profile({ agent, onSaved }: { agent: AgentDetail; onSaved: (agent: AgentDetail) => void }) {
  const navigate = useNavigate()
  const active = agent.status === 'Active'
  const [draft, setDraft] = useState<Permission[]>()
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState<string>()
  const [ending, setEnding] = useState(false)
  const dirty = draft !== undefined && !samePermissions(draft, agent.permissions)
  const shown = draft ?? agent.permissions

  const save = async () => {
    if (!draft) return
    setFailure(undefined)
    setSaving(true)
    try {
      const saved = await teamApi.setPermissions(agent.id, draft)
      onSaved({ ...agent, ...saved })
      setDraft(undefined)
      pushToast({ tone: 'success', title: 'Permissions saved', message: `${agent.fullName} signs in again to use them.`, durationMs: 6_000 })
    } catch (error) {
      setFailure(errorText(error, 'Could not save the permissions. Try again.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <LeaveGuard dirty={dirty && !saving} />
      <div className={styles.detailHeader}>
        <BackLink to={LIST} />
        <h1 className={styles.detailTitle}>{agent.fullName}</h1>
        <div className={styles.detailMeta}>
          <Pill value={agent.status} />
          {active && <span className={agent.isOnline ? styles.online : styles.offline}>{agent.isOnline ? 'Online' : 'Offline'}</span>}
        </div>
      </div>
      {failure && <Alert>{failure}</Alert>}
      <div className={styles.columns}>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="agent-permissions">
            <div className={styles.panelHeader}>
              <h2 id="agent-permissions" className={styles.panelTitle}>
                Permissions
              </h2>
              {active && (
                <button type="button" className={styles.linkButton} onClick={() => setDraft(normalize(SENIOR_TEMPLATE))} disabled={saving}>
                  Apply Senior template
                </button>
              )}
            </div>
            <PermissionToggles value={shown} onChange={setDraft} disabled={!active || saving} />
            {!active && <p className={styles.note}>Reactivate the account to change its permissions.</p>}
            {dirty && <UnsavedBar saving={saving} onCancel={() => setDraft(undefined)} onSave={() => void save()} />}
          </section>
          <RecentActivity agentId={agent.id} />
        </div>
        <div className={styles.stack}>
          <section className={styles.panel} aria-labelledby="agent-profile">
            <h2 id="agent-profile" className={styles.panelTitle}>
              Profile
            </h2>
            <dl className={styles.facts}>
              <Fact label="Employee ID">{agent.employeeCode}</Fact>
              <Fact label="Email">
                <Email address={agent.email} />
              </Fact>
              <Fact label="Department">{agent.department ?? '—'}</Fact>
              <Fact label="Role">Agent</Fact>
              <Fact label="Handled incidents">{agent.handledIncidents}</Fact>
            </dl>
          </section>
          {active && (
            <section className={styles.panel} aria-labelledby="agent-account">
              <h2 id="agent-account" className={styles.panelTitle}>
                Account
              </h2>
              <Button type="button" variant="secondary" className={styles.dangerButton} onClick={() => setEnding(true)}>
                End service
              </Button>
              <p className={styles.note}>Ending service makes the account Expired and signs it out everywhere. History stays, and you can reactivate it later.</p>
            </section>
          )}
        </div>
      </div>
      {ending && (
        <EndServiceDialog
          agent={agent}
          onCancel={() => setEnding(false)}
          onEnded={() => {
            pushToast({ tone: 'success', title: 'Service ended', message: `${agent.fullName}'s account is Expired.`, durationMs: 6_000 })
            navigate(LIST, { replace: true })
          }}
        />
      )}
    </>
  )
}

function EndServiceDialog({ agent, onCancel, onEnded }: { agent: AgentDetail; onCancel: () => void; onEnded: () => void }) {
  const [ending, setEnding] = useState(false)
  const [failure, setFailure] = useState<string>()

  const end = async () => {
    setFailure(undefined)
    setEnding(true)
    try {
      await teamApi.endService(agent.id)
      onEnded()
    } catch (error) {
      setFailure(errorText(error, 'Could not end the service. Try again.'))
      setEnding(false)
    }
  }

  return (
    <Dialog
      title="End service"
      onClose={onCancel}
      busy={ending}
      actions={
        <>
          <Button type="button" variant="secondary" onClick={onCancel} disabled={ending}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={() => void end()} loading={ending} loadingText="Ending…">
            End service
          </Button>
        </>
      }
    >
      <p>
        End service for {agent.fullName}? The account becomes Expired and is signed out. History stays, and you can reactivate the account later.
      </p>
      {failure && <Alert>{failure}</Alert>}
    </Dialog>
  )
}

function RecentActivity({ agentId }: { agentId: number }) {
  const activity = useResource(`activity:${agentId}`, signal => teamApi.activity(agentId, ACTIVITY_SHOWN, signal))

  return (
    <section className={styles.panel} aria-labelledby="agent-activity">
      <h2 id="agent-activity" className={styles.panelTitle}>
        Recent activity
      </h2>
      {activity.status === 'loading' && <div className={styles.skeleton} aria-label="Loading activity" />}
      {activity.status === 'error' && (
        <Alert actionLabel="Try again" onAction={activity.retry}>
          {activity.error}
        </Alert>
      )}
      {activity.status === 'ready' &&
        (activity.data.length === 0 ? (
          <p className={styles.muted}>Nothing yet. Alerts and incidents this agent handles show up here.</p>
        ) : (
          <ul className={styles.activity}>
            {activity.data.map(entry => (
              <li key={entry.id}>
                <time dateTime={entry.time}>{formatTime(entry.time)}</time>
                <span>{activityText(entry)}</span>
              </li>
            ))}
          </ul>
        ))}
      <Link to={`/team-log?user=${agentId}`} className={styles.textLink}>
        Open in Team Logs
      </Link>
    </section>
  )
}
