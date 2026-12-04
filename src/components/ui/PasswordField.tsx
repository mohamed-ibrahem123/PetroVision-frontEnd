import { forwardRef, useState } from 'react'
import { EyeIcon, EyeOffIcon, LockIcon } from './icons'
import { TextField, type TextFieldProps } from './TextField'
import styles from './Field.module.css'

type PasswordFieldProps = Omit<TextFieldProps, 'type' | 'icon' | 'action'>

export const PasswordField = forwardRef<HTMLInputElement, PasswordFieldProps>(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      ref={ref}
      {...props}
      type={visible ? 'text' : 'password'}
      icon={<LockIcon />}
      spellCheck={false}
      autoCapitalize="off"
      action={
        <button
          type="button"
          className={styles.action}
          onClick={() => setVisible(v => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          aria-controls={props.id}
        >
          {visible ? <EyeIcon /> : <EyeOffIcon />}
        </button>
      }
    />
  )
})
