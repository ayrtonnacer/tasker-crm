'use client'

import type { Level } from '@/lib/loot'

/** Nivel y XP (los dólares ganados), junto al título de Juego. */
export function LevelBadge({ level }: { level: Level }) {
  return (
    <div className="level-chip" title={`US$ ${level.xp.toLocaleString('es-AR')} ganados · el nivel ${level.n + 1} arranca en US$ ${level.to.toLocaleString('es-AR')}`}>
      <span className="level-badge">{level.n}</span>
      <span className="level-text">
        <b>{level.title}</b>
        <span className="xp-track" aria-label={`${level.pct}% hacia el nivel ${level.n + 1}`}><i style={{ width: `${level.pct}%` }} /></span>
        <small>US$ {(level.to - level.xp).toLocaleString('es-AR')} para el nivel {level.n + 1}</small>
      </span>
    </div>
  )
}
