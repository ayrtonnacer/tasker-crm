'use client'

import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { timeLeftToday } from '@/lib/daily'

/** Cuánto queda del día: las misiones y el premio cambian a la medianoche. */
export function TimeLeft({ prefix = '' }: { prefix?: string }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 60_000); return () => window.clearInterval(t) }, [])
  return <span className="time-left"><Clock aria-hidden="true" />{prefix}{timeLeftToday(now)}</span>
}
