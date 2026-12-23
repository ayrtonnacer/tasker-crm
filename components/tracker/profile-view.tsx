'use client'

import { useState } from 'react'
import { useEscape } from '@/components/tracker/use-escape'
import { Pencil, Share2, X } from 'lucide-react'
import { AvatarArt } from '@/components/tracker/avatar'
import { BadgesGrid } from '@/components/tracker/badges-grid'
import { CoinIcon, FlameIcon, GemIcon } from '@/components/tracker/game-icons'
import { GemRules, ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { ShareModal } from '@/components/tracker/share-card'
import { BetBox, ChestList, CosmeticShop, DailyPrize, PickList, type SeasonActions } from '@/components/tracker/season-cards'
import { AVATAR_PARTS, readAvatar, type Avatar, type AvatarPart } from '@/lib/avatar'
import { medals, type Badge } from '@/lib/badges'
import type { Day, Level, LootState, LootSummary } from '@/lib/loot'
import type { Chest, Pick, WeeklyStreak } from '@/lib/season'

type Props = { name: string; onName: (v: string) => void; avatar?: Avatar; onAvatar: (a: Avatar) => void; level: Level; summary: LootSummary; badges: Badge[]; unlocked: Set<string>; loot: LootState; today: string; onBuy: () => void
  treats: TreatActions; season: SeasonActions; daily: boolean; chests: Chest[]; picks: Pick[]; days: Map<string, Day>; weekly: WeeklyStreak }

/** Tu perfil, como el de Duolingo: avatar, nivel, resumen e insignias. La tienda y lo opcional, al final. Se abre desde el avatar de arriba. */
export function ProfileView({ name, onName, avatar, onAvatar, level, summary, badges, unlocked, loot, today, onBuy, treats, season, daily, chests, picks, days, weekly }: Props) {
  const { wallet, gemsBy } = summary
  const [editing, setEditing] = useState(false)
  const [sharing, setSharing] = useState(false)
  const bg = AVATAR_PARTS.bg[readAvatar(avatar).bg]
  return (
    <section className="game-view profile">
      <header className="profile-hero" style={{ background: bg }}>
        <button className="profile-avatar" onClick={() => setEditing(true)} aria-label="Cambiar tu avatar"><AvatarArt avatar={avatar} size="100%" /></button>
        <div className="profile-tools">
          <button onClick={() => setEditing(true)} aria-label="Editar perfil" title="Editar perfil"><Pencil /></button>
          <button onClick={() => setSharing(true)} aria-label="Compartir perfil" title="Compartir perfil"><Share2 /></button>
        </div>
      </header>
      <div className="profile-id">
        <h2>{name || 'Tu perfil'}</h2>
        <div className="missions-level">
          <span className="level-badge">{level.n}</span>
          <span className="level-text">
            <span><b>Nivel {level.n}</b> <small>{level.title}</small></span>
            <span className="xp-track"><i style={{ width: `${level.pct}%` }} /></span>
            <small>Faltan {(level.to - level.xp).toLocaleString('es-AR')} XP para el nivel {level.n + 1}</small>
          </span>
        </div>
      </div>
      <ul className="game-facts">
        <li><FlameIcon size={30} lit={weekly.current > 0} /><span><b>{weekly.current}</b><small>{weekly.current === 1 ? 'semana activa' : 'semanas activas'}</small></span></li>
        <li><span className="fact-xp">XP</span><span><b>{level.xp.toLocaleString('es-AR')}</b><small>XP en total</small></span></li>
        <li><CoinIcon size={30} idle /><span><b>{wallet.coins.toLocaleString('es-AR')}</b><small>{wallet.coins === 1 ? 'dólar cobrado' : 'dólares cobrados'}</small></span></li>
        <li><GemIcon size={30} idle /><span><b>{wallet.gems.toLocaleString('es-AR')}</b><small>gemas</small></span></li>
      </ul>
      <details className="game-fold points-how">
        <summary>¿Para qué es cada cosa?</summary>
        <ul>
          <li><FlameIcon size={26} lit /><span><b>Racha: constancia.</b> Semanas seguidas en las que trabajaste varios días.</span></li>
          <li><span className="fact-xp">XP</span><span><b>XP: lo que hacés.</b> Postularte, rendir, terminar tareas. Sube tu nivel, y el nivel nunca baja.</span></li>
          <li><CoinIcon size={26} /><span><b>Monedas: lo que cobraste.</b> 1 moneda = 1 dólar. No se gastan ni suben el nivel.</span></li>
          <li><GemIcon size={26} /><span><b>Gemas: para gastar.</b> Salen de misiones, premios, niveles e insignias. Se cambian por antojos y protectores.</span></li>
        </ul>
      </details>
      <DailyPrize ready={daily} onClaim={season.onDaily} />
      <ChestList chests={chests} onOpen={season.onOpenChest} />
      <PickList picks={picks} loot={loot} onClaim={season.onClaim} />
      <BadgesGrid badges={badges} unlocked={unlocked} dates={loot.badges ?? {}} today={today} />
      <div className="shop-panel">
        <div className="shop">
          <div className="quests-head"><h3>Tienda</h3><small>{wallet.gems} gemas</small></div>
          <TreatShop gems={wallet.gems} loot={loot} {...treats} />
          <ProtectorShop gems={wallet.gems} owned={wallet.protectors} onBuy={onBuy} />
        </div>
      </div>
      <details className="game-fold">
        <summary>Cómo ganar gemas <small>{gemsBy.earned} ganadas · {gemsBy.spent} gastadas</small></summary>
        <GemRules />
      </details>
      <details className="game-fold">
        <summary>Apuesta de la semana</summary>
        <BetBox loot={loot} days={days} today={today} gems={wallet.gems} goal={weekly.goal} onBet={season.onBet} />
      </details>
      <details className="game-fold">
        <summary>Cosméticos <small>colores, sonidos y títulos</small></summary>
        <CosmeticShop loot={loot} gems={wallet.gems} onBuy={season.onBuyCosmetic} onEquip={season.onEquip} />
      </details>
      {editing && <ProfileEditor name={name} avatar={readAvatar(avatar)} onSave={(n, a) => { onName(n); onAvatar(a); setEditing(false) }} onClose={() => setEditing(false)} />}
      {sharing && <ShareModal avatar={avatar} name={name} level={level} weeks={weekly.current} medals={medals(badges, unlocked)} onClose={() => setSharing(false)} />}
    </section>
  )
}

const PART_LABEL: Record<AvatarPart, string> = { skin: 'Piel', hair: 'Pelo', hairColor: 'Color de pelo', extra: 'Extra', shirt: 'Ropa', bg: 'Fondo' }

function ProfileEditor({ name, avatar, onSave, onClose }: { name: string; avatar: Avatar; onSave: (name: string, a: Avatar) => void; onClose: () => void }) {
  useEscape(onClose)
  const [draft, setDraft] = useState(avatar)
  const [text, setText] = useState(name)
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-card avatar-editor" role="dialog" aria-modal="true" aria-label="Editar tu perfil" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); onSave(text.trim().slice(0, 40) || name, draft) }}>
        <button type="button" className="modal-close" onClick={onClose} aria-label="Cerrar"><X /></button>
        <span className="avatar-preview"><AvatarArt avatar={draft} size={132} round /></span>
        <label className="avatar-name">Nombre<input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} placeholder="Tu nombre" /></label>
        {(Object.keys(PART_LABEL) as AvatarPart[]).map((part) => (
          <fieldset key={part}>
            <legend>{PART_LABEL[part]}</legend>
            {AVATAR_PARTS[part].map((v, i) => {
              const color = v.startsWith('#')
              return <button type="button" key={v} className={`${color ? 'swatch' : 'avatar-opt'} ${draft[part] === i ? 'on' : ''}`} style={color ? { background: v } : undefined} aria-pressed={draft[part] === i} aria-label={`${PART_LABEL[part]}: ${color ? `color ${i + 1}` : v}`} onClick={() => setDraft({ ...draft, [part]: i })}>{color ? null : <AvatarArt avatar={{ ...draft, [part]: i }} size={56} blink={false} />}</button>
            })}
          </fieldset>
        ))}
        <button className="primary-button share-send">Guardar</button>
      </form>
    </div>
  )
}
