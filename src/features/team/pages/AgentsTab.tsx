import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert } from '../../../components/ui/Alert'
import { pushToast } from '../../../components/ui/toast/toastStore'
import type { Agent, AgentStatus } from '../api/types'
import { teamApi } from '../api/teamApi'
import { Person, Pill, SkeletonRows } from '../components/bits'
import { lastActiveText } from '../text'
import { errorText, useResource } from '../useResource'
import styles from '../Team.module.css'

export function AgentsTab() {
  const [params, setParams] = useSearchParams()
  const show: AgentStatus = params.get('show') === 'expired' ? 'Expired' : 'Active'
  const agents = useResource(`agents:${show}`, signal => teamApi.agents(show, signal))
  const [reactivating, setReactivating] = useState<number>()
  const [failure, setFailure] = useState<string>()

  const choose = (status: AgentStatus) => setParams(status === 'Expired' ? { show: 'expired' } : {}, { replace: true })

  const reactivate = async (agent: Agent) => {
    if (agents.status !== 'ready') return
    setFailure(undefined)
    setReactivating(agent.id)
    try {
      await teamApi.reactivate(agent.id)
      agents.replace(agents.data.filter(a => a.id !== agent.id))
      pushToast({ tone: 'success', title: 'Account reactivated', message: `${agent.fullName} can sign in again.`, durationMs: 6_000 })
    } catch (error) {
      setFailure(errorText(error, `Could not reactivate ${agent.fullName}. Try again.`))
    } finally {
      setReactivating(undefined)
    }
  }

  return (
    <>
      <div className={styles.filters} role="group" aria-label="Show agents">
        <span className={styles.filtersLabel}>Show</span>
        {(['Active', 'Expired'] as const).map(status => (
          <button
            key={status}
            type="button"
            className={`${styles.filter} ${show === status ? styles.filterOn : ''}`}
            aria-pressed={show === status}
            onClick={() => choose(status)}
          >
            {status}
          </button>
        ))}
      </div>
      <section className={`${styles.card} ${styles.tableCard}`} aria-label={`${show} agents`}>
        {failure && <Alert>{failure}</Alert>}
        {agents.status === 'error' && (
          <Alert actionLabel="Try again" onAction={agents.retry}>
            {agents.error}
          </Alert>
        )}
        {agents.status !== 'error' && (
          <table className={styles.table} aria-busy={agents.status === 'loading'}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Employee ID</th>
                <th scope="col">Status</th>
                <th scope="col">Online</th>
                <th scope="col">Last active</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {agents.status === 'loading' && <SkeletonRows columns={6} />}
              {agents.status === 'ready' && agents.data.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.empty}>
                    {show === 'Active'
                      ? 'No active agents yet. Approved sign-up requests appear here.'
                      : 'No expired accounts. Ending an agent’s service moves them here.'}
                  </td>
                </tr>
              )}
              {agents.status === 'ready' &&
                agents.data.map(agent => (
                  <tr key={agent.id}>
                    <td>
                      <Person name={agent.fullName} />
                    </td>
                    <td>{agent.employeeCode}</td>
                    <td>
                      <Pill value={agent.status} />
                    </td>
                    <td>{agent.status === 'Expired' ? '—' : <span className={agent.isOnline ? styles.online : styles.offline}>{agent.isOnline ? 'Online' : 'Offline'}</span>}</td>
                    <td>{lastActiveText(agent)}</td>
                    <td>
                      {agent.status === 'Active' ? (
                        <Link to={`/team/agents/${agent.id}`} className={styles.rowLink} aria-label={`Open ${agent.fullName}`}>
                          Open
                        </Link>
                      ) : (
                        <button
                          type="button"
                          className={styles.linkButton}
                          onClick={() => void reactivate(agent)}
                          disabled={reactivating !== undefined}
                          aria-label={`Reactivate ${agent.fullName}`}
                        >
                          {reactivating === agent.id ? 'Reactivating…' : 'Reactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        )}
        <p className={styles.footnote}>There is no permanent delete. End service makes the account Expired, and you can reactivate it later.</p>
      </section>
    </>
  )
}
