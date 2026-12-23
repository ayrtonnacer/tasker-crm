'use client'

import { useMemo } from 'react'
import { BadgesGrid } from '@/components/tracker/badges-grid'
import { FlameIcon, GemIcon } from '@/components/tracker/game-icons'
import { GemRules, ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { LevelBadge } from '@/components/tracker/loot-panel'
import { MonthMedals, RecordsCard } from '@/components/tracker/records-card'
import { BetBox, ChestList, CosmeticShop, PickList, type SeasonActions } from '@/components/tracker/season-cards'
import type { Badge } from '@/lib/badges'
import type { Settings } from '@/lib/game'
import type { Day, LootData, LootState, LootSummary } from '@/lib/loot'
import { RANKS, type Rank } from '@/lib/oficio'
import { monthMedals, personalRecords } from '@/lib/records'
import type { Chest, Pick, WeeklyStreak } from '@/lib/season'

type Props = { summary: LootSummary; badges: Badge[]; unlocked: Set<string>; loot: LootState; today: string; onBuy: () => void; treats: TreatActions; season: SeasonActions; chests: Chest[]; picks: Pick[]; days: Map<string, Day>
  weekly: WeeklyStreak; rank: Rank; data: LootData; settings: Settings }

/** Pestaña Juego, como el perfil de Duolingo: quién sos (nivel, racha, rango), lo que hay para abrir, tus récords, la medalla del mes y los logros. La tienda y lo opcional, al final. */
export function GameView({ summary, badges, unlocked, loot, today, onBuy, treats, season, chests, picks, days, weekly, rank, data, settings }: Props) {
  const { wallet, gemsBy } = summary
  const records = useMemo(() => personalRecords(data, loot, settings, weekly.best, today), [data, loot, settings, weekly.best, today])
  const monthly = useMemo(() => monthMedals(data, loot, today), [data, loot, today])
  return (
    <section className="game-view">
      <div className="view-head"><h2>Juego</h2><LevelBadge level={summary.level} /></div>
      <ul className="game-facts">
        <li><FlameIcon size={24} lit={weekly.current > 0} /><span><b>{weekly.current}</b><small>{weekly.current === 1 ? 'semana activa' : 'semanas activas'}</small></span></li>
        <li><span className="fact-rank">{rank.n}</span><span><b>Rango {rank.n}</b><small>de {RANKS} este mes</small></span></li>
        <li><GemIcon size={24} idle /><span><b>{wallet.gems}</b><small>gemas</small></span></li>
      </ul>
      <ChestList chests={chests} onOpen={season.onOpenChest} />
      <PickList picks={picks} loot={loot} onClaim={season.onClaim} />
      <RecordsCard records={records} />
      <MonthMedals list={monthly} />
      <BadgesGrid badges={badges} unlocked={unlocked} dates={loot.badges ?? {}} today={today} />
      <div className="shop-panel">
        <div className="shop">
          <div className="quests-head"><h3>Tienda</h3><small>{wallet.gems} gemas</small></div>
          <TreatShop gems={wallet.gems} loot={loot} {...treats} />
          <ProtectorShop gems={wallet.gems} owned={wallet.protectors} onBuy={onBuy} />
          <small className="quests-note">Las monedas no se cambian por gemas ni se gastan: son tus dólares cobrados.</small>
        </div>
        <div className="shop"><BetBox loot={loot} days={days} today={today} gems={wallet.gems} goal={weekly.goal} onBet={season.onBet} /></div>
      </div>
      <details className="game-fold">
        <summary>Cosméticos <small>colores, sonidos y títulos</small></summary>
        <CosmeticShop loot={loot} gems={wallet.gems} onBuy={season.onBuyCosmetic} onEquip={season.onEquip} />
      </details>
      <details className="game-fold">
        <summary>Cómo ganar gemas <small>{gemsBy.earned} ganadas · {gemsBy.spent} gastadas</small></summary>
        <GemRules />
      </details>
    </section>
  )
}
