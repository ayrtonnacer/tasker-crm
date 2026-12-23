import { useEffect, useRef } from 'react'

/** Escape cierra, esté donde esté el foco (un botón que se deshabilita lo pierde). */
export function useEscape(onClose: () => void) {
  const fn = useRef(onClose)
  useEffect(() => { fn.current = onClose })
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') fn.current() }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
}
