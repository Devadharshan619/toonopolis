import { useEffect, useState } from 'react'

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches)
  useEffect(() => {
    const mq = window.matchMedia?.(q)
    if (!mq) return
    const on = () => setM(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

/** Phones and small tablets in portrait get the touch layout. */
export const useIsMobile = () => useMediaQuery('(max-width: 767px), (pointer: coarse) and (max-width: 1024px)')
