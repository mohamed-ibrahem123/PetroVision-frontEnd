import styles from './ProfileAvatar.module.css'

export function ProfileAvatar({ name, src, large = false }: { name: string; src?: string; large?: boolean }) {
  const initials = name.trim().split(/\s+/u).slice(0, 2)
    .map(part => Array.from(part)[0]?.toLocaleUpperCase()).join('')

  return (
    <span className={large ? `${styles.avatar} ${styles.large}` : styles.avatar} aria-hidden="true">
      {src ? <img src={src} alt="" /> : initials}
    </span>
  )
}
