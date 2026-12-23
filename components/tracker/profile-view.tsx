'use client'

import { useRef, useState } from 'react'
import { Camera, Pencil, Share2 } from 'lucide-react'
import { ProfilePic, readPhoto } from '@/components/tracker/avatar'
import { BadgesGrid } from '@/components/tracker/badges-grid'
import { CoinIcon, FlameIcon, GemIcon } from '@/components/tracker/game-icons'
import { ProtectorShop, TreatShop, type TreatActions } from '@/components/tracker/gem-shop'
import { ShareModal } from '@/components/tracker/share-card'
import { BetBox, ChestList, CosmeticShop, DailyPrize, PickList, type SeasonActions } from '@/components/tracker/season-cards'
import { medals, type Badge } from '@/lib/badges'
import type { Day, Level, LootState, LootSummary } from '@/lib/loot'
import { isPhoto } from '@/lib/photo'
import { pointGroups } from '@/lib/points'
import type { Pick, WaitingChest, WeeklyStreak } from '@/lib/season'

type Props = { name: string; onName: (v: string) => void; photo?: string; /** `undefined` = sacarla. */ onPhoto: (p: string | undefined) => void; level: Level; summary: LootSummary; badges: Badge[]; unlocked: Set<string>; loot: LootState; today: string; onBuy: () => void
  treats: TreatActions; season: SeasonActions; daily: boolean; chests: WaitingChest[]; picks: Pick[]; days: Map<string, Day>; weekly: WeeklyStreak }

/** Tu perfil: foto, nivel, resumen, lo que hay para abrir, insignias y tienda. Se abre desde la foto de arriba. */
export function ProfileView({ name, onName, photo, onPhoto, level, summary, badges, unlocked, loot, today, onBuy, treats, season, daily, chests, picks, days, weekly }: Props) {
  const { wallet, gemsBy } = summary
  const [sharing, setSharing] = useState(false)
  return (
    <section className="game-view profile">
      <ProfileHead name={name} onName={onName} photo={photo} onPhoto={onPhoto} level={level} onShare={() => setSharing(true)} />
      <ul className="game-facts">
        <li><FlameIcon size={30} lit={weekly.current > 0} /><span><b>{weekly.current}</b><small>{weekly.current === 1 ? 'semana activa' : 'semanas activas'}</small></span></li>
        <li><span className="fact-xp">XP</span><span><b>{level.xp.toLocaleString('es-AR')}</b><small>XP en total</small></span></li>
        <li><CoinIcon size={30} idle /><span><b>{wallet.coins.toLocaleString('es-AR')}</b><small>{wallet.coins === 1 ? 'dólar cobrado' : 'dólares cobrados'}</small></span></li>
        <li><GemIcon size={30} idle /><span><b>{wallet.gems.toLocaleString('es-AR')}</b><small>gemas</small></span></li>
      </ul>
      {daily && <DailyPrize ready onClaim={season.onDaily} />}
      <ChestList chests={chests} onOpen={season.onOpenChest} />
      <PickList picks={picks} loot={loot} onClaim={season.onClaim} />
      <BadgesGrid badges={badges} unlocked={unlocked} dates={loot.badges ?? {}} today={today} />
      <div className="shop">
        <div className="quests-head"><h3>Tienda</h3><small>{wallet.gems} gemas</small></div>
        <TreatShop gems={wallet.gems} loot={loot} {...treats} />
        <ProtectorShop gems={wallet.gems} owned={wallet.protectors} onBuy={onBuy} />
      </div>
      <details className="game-fold points">
        <summary>Qué da cada cosa <small>XP y gemas</small></summary>
        <ul className="points-legend">
          <li><span className="fact-xp">XP</span><span><b>Lo que hacés.</b> Sube tu nivel, que nunca baja.</span></li>
          <li><GemIcon size={26} /><span><b>Para gastar</b> en antojos y protectores. {gemsBy.earned} ganadas, {gemsBy.spent} gastadas.</span></li>
          <li><CoinIcon size={26} /><span><b>Lo que cobraste.</b> 1 moneda = 1 dólar. No se gasta.</span></li>
          <li><FlameIcon size={26} lit /><span><b>Tu constancia:</b> semanas seguidas trabajando varios días.</span></li>
        </ul>
        <table>
          <thead><tr><th scope="col">Qué hacés</th><th scope="col">XP</th><th scope="col">Gemas</th></tr></thead>
          {pointGroups().map((g) => (
            <tbody key={g.title}>
              <tr className="points-group"><th scope="colgroup" colSpan={3}>{g.title}</th></tr>
              {g.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}{r.note && <small>{r.note}</small>}</th><td>{r.xp ? `+${r.xp}` : ''}</td><td className="points-gem">{r.gems}</td></tr>)}
            </tbody>
          ))}
        </table>
      </details>
      <details className="game-fold">
        <summary>Extras <small>apuesta, colores y sonidos</small></summary>
        <BetBox loot={loot} days={days} today={today} gems={wallet.gems} goal={weekly.goal} onBet={season.onBet} />
        <CosmeticShop loot={loot} gems={wallet.gems} onBuy={season.onBuyCosmetic} onEquip={season.onEquip} />
      </details>
      {sharing && <ShareModal photo={photo} name={name} level={level} weeks={weekly.current} medals={medals(badges, unlocked)} onClose={() => setSharing(false)} />}
    </section>
  )
}

/** Foto, nombre y nivel. Tocar la foto abre la galería; el lápiz edita el nombre ahí mismo. */
function ProfileHead({ name, onName, photo, onPhoto, level, onShare }: { name: string; onName: (v: string) => void; photo?: string; onPhoto: (p: string | undefined) => void; level: Level; onShare: () => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const has = isPhoto(photo)

  async function pick(f: File | undefined) {
    if (!f) return
    setBusy(true); setError('')
    try { onPhoto(await readPhoto(f)); setDraft(null) } catch { setError('No se pudo abrir esa imagen. Probá con una foto JPG o PNG.') }
    setBusy(false)
  }
  function save() {
    const clean = (draft ?? '').trim().slice(0, 40)
    if (clean) onName(clean)
    setDraft(null)
  }

  return (
    <header className="profile-head">
      <input ref={file} type="file" accept="image/*" hidden aria-label="Elegir tu foto" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
      <button className="profile-photo" onClick={() => file.current?.click()} disabled={busy} aria-label={has ? 'Cambiar tu foto' : 'Subir una foto'} title={has ? 'Cambiar tu foto' : 'Subir una foto'}><ProfilePic photo={photo} name={name} size={96} /><i><Camera /></i></button>
      <div className="profile-id">
        {draft === null
          ? <h2>{name || 'Tu perfil'}<button className="icon-button" onClick={() => setDraft(name)} aria-label="Editar tu nombre" title="Editar tu nombre"><Pencil /></button></h2>
          : <form className="profile-name" onSubmit={(e) => { e.preventDefault(); save() }}><input value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null) }} maxLength={40} placeholder="Tu nombre" aria-label="Tu nombre" /><button className="primary-button">Guardar</button></form>}
        <span className="profile-level"><b>Nivel {level.n}</b> {level.title}</span>
        <span className="xp-track" role="img" aria-label={`${level.pct} % del nivel`}><i style={{ width: `${level.pct}%` }} /></span>
        <small>{(level.to - level.xp).toLocaleString('es-AR')} XP para el nivel {level.n + 1}</small>
      </div>
      <button className="ghost-button profile-share" onClick={onShare}><Share2 /> Compartir perfil</button>
      {draft !== null && has && <button className="text-button" onClick={() => { onPhoto(undefined); setDraft(null) }}>Sacar la foto</button>}
      {error && <p className="share-error" role="alert">{error}</p>}
    </header>
  )
}
