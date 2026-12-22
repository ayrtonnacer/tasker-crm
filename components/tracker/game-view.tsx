'use client'

import { BadgesGrid } from '@/components/tracker/badges-grid'
import { GemRules, ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { LevelBadge, LootPanel } from '@/components/tracker/loot-panel'
import type { Badge } from '@/lib/badges'
import type { LootState, LootSummary } from '@/lib/loot'

type Props = { summary: LootSummary; badges: Badge[]; unlocked: Set<string>; loot: LootState; today: string; onBuy: () => void; treats: TreatActions }

/** Pestaña Juego: nivel, misiones del día, billetera, tienda (antojos y protectores), cómo se ganan las gemas y los logros. En Inicio sólo queda un resumen de una línea. */
export function GameView({ summary, badges, unlocked, loot, today, onBuy, treats }: Props) {
  const { wallet, gemsBy } = summary
  return (
    <section className="game-view">
      <div className="view-head"><h2>Juego</h2><LevelBadge level={summary.level} /></div>
      <LootPanel summary={summary} />
      <div className="shop-panel">
        <div className="shop">
          <div className="quests-head"><h3>Tienda</h3><small>{wallet.gems} gemas</small></div>
          <TreatShop gems={wallet.gems} loot={loot} {...treats} />
          <ProtectorShop gems={wallet.gems} owned={wallet.protectors} onBuy={onBuy} />
          <small className="quests-note">Las monedas no se cambian por gemas ni se gastan: son tus dólares cobrados.</small>
        </div>
        <div className="shop">
          <div className="quests-head"><h3>Cómo ganar gemas</h3><small>{gemsBy.earned} ganadas · {gemsBy.spent} gastadas</small></div>
          <GemRules />
        </div>
      </div>
      <BadgesGrid badges={badges} unlocked={unlocked} dates={loot.badges ?? {}} today={today} />
    </section>
  )
}
