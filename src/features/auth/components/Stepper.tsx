import { Fragment } from 'react'
import { CheckIcon } from '../../../components/ui/icons'
import styles from './Stepper.module.css'

interface StepperProps {
  steps: readonly string[]
  /** Index of the current step; equal to steps.length when every step is complete. */
  current: number
}

export function Stepper({ steps, current }: StepperProps) {
  return (
    <ol className={styles.stepper} aria-label="Sign-up progress">
      {steps.map((caption, index) => {
        const state = index < current ? 'done' : index === current ? 'current' : 'upcoming'
        return (
          <Fragment key={caption}>
            {index > 0 && <li role="presentation" className={`${styles.line} ${index <= current ? styles.lineDone : ''}`} />}
            <li className={`${styles.step} ${state !== 'upcoming' ? styles[state] : ''}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className={styles.marker} aria-hidden="true">
                {state === 'done' ? <CheckIcon /> : index + 1}
              </span>
              <span className={styles.text}>
                <span className={styles.name}>Step {index + 1}</span>
                <span className={styles.caption}>{caption}</span>
                <span className="visually-hidden">
                  {state === 'done' ? ', completed' : state === 'current' ? ', current step' : ', not started'}
                </span>
              </span>
            </li>
          </Fragment>
        )
      })}
    </ol>
  )
}
