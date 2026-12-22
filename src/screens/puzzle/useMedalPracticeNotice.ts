import { useEffect, useRef, useState } from 'react'

export function useMedalPracticeNotice(isPractice: boolean): boolean {
  const alreadyShown = useRef(isPractice)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!isPractice || alreadyShown.current) return
    alreadyShown.current = true
    setVisible(true)
    const timer = window.setTimeout(() => setVisible(false), 3500)
    return () => window.clearTimeout(timer)
  }, [isPractice])

  return visible
}
