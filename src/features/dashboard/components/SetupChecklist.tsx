import { Link } from 'react-router'
import { BellIcon, CheckIcon, LockClosedIcon } from '../../../components/ui/icons'
import type { Dashboard } from '../api/types'
import styles from './Setup.module.css'

const STEPS = 2

/** Manager's first screen until at least one camera runs a detection model. */
export function SetupChecklist({ data }: { data: Dashboard }) {
  const camerasDone = data.setup.camerasAdded > 0
  const modelsDone = data.setup.camerasWithModels > 0
  const done = Number(camerasDone) + Number(modelsDone)

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Set up your system</h1>
          <p className={styles.subtitle}>Two steps and live monitoring opens for your whole department.</p>
        </div>
        <div className={styles.progress}>
          <span className={styles.progressText}>
            <span id="setup-progress">Progress</span>
            <span>
              {done} of {STEPS} done
            </span>
          </span>
          <div
            className={styles.bar}
            role="progressbar"
            aria-labelledby="setup-progress"
            aria-valuemin={0}
            aria-valuemax={STEPS}
            aria-valuenow={done}
            aria-valuetext={`${done} of ${STEPS} steps done`}
          >
            <div className={styles.barFill} style={{ width: `${(done / STEPS) * 100}%` }} />
          </div>
        </div>
      </header>

      <div className={styles.layout}>
        <ol className={`${styles.card} ${styles.steps}`} aria-label="Setup steps">
          <li className={styles.step}>
            <span className={`${styles.marker} ${camerasDone ? styles.markerDone : ''}`} aria-hidden="true">
              {camerasDone ? <CheckIcon /> : 1}
            </span>
            <div>
              <h2 className={styles.stepTitle}>
                1. Add cameras
                <span className={`${styles.tag} ${camerasDone ? styles.tagDone : styles.tagNext}`}>{camerasDone ? 'Done' : 'Next step'}</span>
              </h2>
              <p className={styles.stepText}>
                {camerasDone
                  ? `${data.setup.camerasAdded} connected: ${data.cameras.map(c => `${c.name} · ${c.location}`).join(', ')}.`
                  : 'Connect the RTSP cameras that watch your area. You can test each connection before saving.'}
              </p>
              <Link className={camerasDone ? styles.soft : styles.primary} to="/configuration/cameras/new">
                {camerasDone ? 'Add another camera' : 'Add a camera'}
              </Link>
            </div>
          </li>

          <li className={styles.step}>
            <span
              className={`${styles.marker} ${modelsDone ? styles.markerDone : camerasDone ? '' : styles.markerUpcoming}`}
              aria-hidden="true"
            >
              {modelsDone ? <CheckIcon /> : 2}
            </span>
            <div>
              <h2 className={styles.stepTitle}>
                2. Assign models
                {camerasDone && <span className={`${styles.tag} ${styles.tagNext}`}>Next step</span>}
              </h2>
              <p className={styles.stepText}>
                Choose which detection models (PPE, Fall, Fire, Smoke) run on each camera. At least one camera needs a model.
              </p>
              {camerasDone && (
                <>
                  <ul className={styles.cameraList}>
                    {data.cameras.map(camera => (
                      <li key={camera.id} className={styles.cameraRow}>
                        <span className={styles.cameraName}>
                          {camera.name} · {camera.location}
                        </span>
                        {camera.models.length ? (
                          <span className={styles.monitored}>{camera.models.join(' · ')}</span>
                        ) : (
                          <span className={styles.notMonitored}>Not monitored</span>
                        )}
                        <Link className={styles.soft} to={`/configuration/cameras/${camera.id}`} aria-label={`Assign models to ${camera.name}`}>
                          Assign
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link className={styles.primary} to="/configuration">
                    Go to models
                  </Link>
                </>
              )}
            </div>
          </li>
        </ol>

        <aside className={styles.card} aria-labelledby="after-setup">
          <h2 id="after-setup" className={styles.asideTitle}>
            What opens after setup
          </h2>
          <ul className={styles.unlocks}>
            <li className={styles.unlock}>
              <LockClosedIcon />
              <span>
                <span className={styles.unlockTitle}>Live monitoring</span>
                <br />
                <span className={styles.unlockText}>Locked until a camera has a model.</span>
              </span>
            </li>
            <li className={styles.unlock}>
              <BellIcon />
              <span>
                <span className={styles.unlockTitle}>Your agents</span>
                <br />
                <span className={styles.unlockText}>They see a waiting screen now. Their dashboard opens by itself when you finish.</span>
              </span>
            </li>
          </ul>
          <p className={styles.asideNote}>You can leave and come back. Your progress is saved.</p>
        </aside>
      </div>
    </div>
  )
}
