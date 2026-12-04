import { useEffect, useState } from 'react'

/** Whole seconds left until `target` (epoch ms), ticking once a second; 0 once it has passed. */
export function useSecondsUntil(target: number) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = setInterval(tick, 1000)
    const first = setTimeout(tick, 0) // the target may have just changed
    return () => {
      clearInterval(timer)
      clearTimeout(first)
    }
  }, [target])

  return Math.max(0, Math.ceil((target - now) / 1000))
}
