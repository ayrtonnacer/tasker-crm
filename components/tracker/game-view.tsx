'use client'

import { BadgesGrid } from '@/components/tracker/badges-grid'
import { GemRules, ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { LevelBadge, LootPanel } from '@/components/tracker/loot-panel'
import type { Badge } from '@/lib/badges'
import { BetBox, ChestList, CosmeticShop, PickList, type SeasonActions } from '@/components/tracker/season-cards'
import type { Day, LootState, LootSummary } from '@/lib/loot'
import type { Chest, Pick } from '@/lib/season'

type Props = { summary: LootSummary; badges: Badge[]; unlocked: Set<string>; loot: LootState; today: string; onBuy: () => void; treats: TreatActions; season: SeasonActions; chests: Chest[]; picks: Pick[]; days: Map<string, Day>; weekGoal: number }

/** Pestaña Juego: nivel, misiones del día, billetera, tienda (antojos y protectores), cómo se ganan las gemas y los logros. En Inicio sólo queda un resumen de una línea. */
export function GameView({ summary, badges, unlocked, loot, today, onBuy, treats, season, chests, picks, days, weekGoal }: Props) {
  const { wallet, gemsBy } = summary
  return (
    <section className="game-view">
      <div className="view-head"><h2>Juego</h2><LevelBadge level={summary.level} /></div>
      <LootPanel summary={summary} />
      <ChestList chests={chests} onOpen={season.onOpenChest} />
      <PickList picks={picks} loot={loot} onClaim={season.onClaim} />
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
      <div className="shop-panel">
        <div className="shop"><BetBox loot={loot} days={days} today={today} gems={wallet.gems} goal={weekGoal} onBet={season.onBet} /></div>
        <div className="shop">
          <div className="quests-head"><h3>Cosméticos</h3><small>{wallet.gems} gemas</small></div>
          <CosmeticShop loot={loot} gems={wallet.gems} onBuy={season.onBuyCosmetic} onEquip={season.onEquip} />
        </div>
      </div>
      <BadgesGrid badges={badges} unlocked={unlocked} dates={loot.badges ?? {}} today={today} />
    </section>
  )
}
