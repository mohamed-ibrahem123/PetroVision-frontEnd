import { CheckIcon } from '../../../components/ui/icons'
import { PASSWORD_RULES } from '../schemas/rules'
import styles from './PasswordRequirements.module.css'

/** Live checklist under the new-password field. */
export function PasswordRequirements({ id, password }: { id: string; password: string }) {
  return (
    <ul id={id} className={styles.list} aria-label="Password requirements">
      {PASSWORD_RULES.map(rule => {
        const met = rule.test(password)
        return (
          <li key={rule.id} className={`${styles.item} ${met ? styles.met : ''}`}>
            {met ? <CheckIcon /> : <span className={styles.dot} aria-hidden="true" />}
            <span>{rule.label}</span>
            <span className="visually-hidden">{met ? ', met' : ', not met yet'}</span>
          </li>
        )
      })}
    </ul>
  )
}
