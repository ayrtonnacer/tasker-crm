'use client'

import { LevelBadge, LootPanel } from '@/components/tracker/loot-panel'
import type { LootState, LootSummary } from '@/lib/loot'

type Props = { summary: LootSummary; setLoot: (fn: (cur: LootState) => LootState) => void; soundOn: boolean }

/** Pestaña Juego: nivel, misiones del día y tu billetera (monedas, gemas, estrellas). En Inicio sólo queda un resumen de una línea. */
export function GameView({ summary, setLoot, soundOn }: Props) {
  return (
    <section className="game-view">
      <div className="view-head"><h2>Juego</h2><LevelBadge level={summary.level} /></div>
      <LootPanel summary={summary} setState={setLoot} soundOn={soundOn} />
    </section>
  )
}
