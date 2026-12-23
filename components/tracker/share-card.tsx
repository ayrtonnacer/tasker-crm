'use client'

import { useRef, useState } from 'react'
import { useEscape } from '@/components/tracker/use-escape'
import { Download, Share2, X } from 'lucide-react'
import { BadgeArt } from '@/components/tracker/badge-art'
import type { Medal } from '@/lib/badges'
import type { Level } from '@/lib/loot'
import { initialOf, isPhoto } from '@/lib/photo'

const W = 1080
const H = 1350
const FONT = "ui-rounded, 'SF Pro Rounded', Nunito, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"

/** Compartir el perfil: arma una imagen en el dispositivo (no se publica nada). La plata queda afuera salvo que la sumes. */
export function ShareModal({ photo, name, level, weeks, medals, onClose }: { photo?: string; name: string; level: Level; weeks: number; medals: Medal[]; onClose: () => void }) {
  useEscape(onClose)
  const ref = useRef<SVGSVGElement>(null)
  const [withName, setWithName] = useState(true)
  const [withMoney, setWithMoney] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const won = medals.filter((m) => m.level > 0 && (withMoney || m.group !== 'plata')).sort((a, b) => b.level - a.level)
  const shown = won.slice(0, 6)
  const cell = 300

  async function send() {
    if (!ref.current) return
    setBusy(true); setError('')
    try {
      const file = await toPng(ref.current)
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url; a.download = file.name; a.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 2000)
      }
    } catch (e) {
      // Cerrar el menú de compartir no es un error.
      if ((e as Error)?.name !== 'AbortError') setError('No se pudo armar la imagen. Probá con una captura de pantalla.')
    }
    setBusy(false)
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card share-modal" role="dialog" aria-modal="true" aria-label="Compartir tu perfil" onClick={(e) => e.stopPropagation()}>
        <button className="modal-close" autoFocus onClick={onClose} aria-label="Cerrar"><X /></button>
        <h2>Compartir tu perfil</h2>
        <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} fontFamily={FONT} className="share-art" role="img" aria-label="Vista previa de la imagen">
          <rect width={W} height={H} fill="#d9e82c" />
          <circle cx={90} cy={120} r={190} fill="#e6f27a" /><circle cx={1010} cy={420} r={150} fill="#e6f27a" />
          <clipPath id="share-avatar"><circle cx={W / 2} cy={250} r={165} /></clipPath>
          <circle cx={W / 2} cy={250} r={181} fill="#ffffff" />
          {isPhoto(photo)
            ? <image href={photo} x={W / 2 - 165} y={85} width={330} height={330} preserveAspectRatio="xMidYMid slice" clipPath="url(#share-avatar)" />
            : <><circle cx={W / 2} cy={250} r={165} fill="#111111" /><text x={W / 2} y={305} textAnchor="middle" fontSize={160} fontWeight={800} fill="#d9e82c">{withName && name ? initialOf(name) : level.n}</text></>}
          <text x={W / 2} y={515} textAnchor="middle" fontSize={68} fontWeight={800} fill="#111111">{withName && name ? name : level.title}</text>
          <text x={W / 2} y={575} textAnchor="middle" fontSize={38} fontWeight={600} fill="#4c5208">{`Nivel ${level.n}${withName && name ? ` · ${level.title}` : ''} · ${weeks} ${weeks === 1 ? 'semana activa' : 'semanas activas'}`}</text>
          <rect x={60} y={625} width={W - 120} height={620} rx={56} fill="#ffffff" />
          {shown.length === 0 && <text x={W / 2} y={945} textAnchor="middle" fontSize={40} fill="#666666">Recién empieza</text>}
          {shown.map((m, i) => {
            const rows = Math.ceil(shown.length / 3)
            const row = Math.floor(i / 3)
            const inRow = Math.min(3, shown.length - row * 3)
            const cx = W / 2 + ((i % 3) - (inRow - 1) / 2) * cell
            const size = rows === 1 ? 280 : 210
            const y = rows === 1 ? 750 : 655 + row * 290
            return <g key={m.id}><BadgeArt id={m.id} group={m.group} mark={m.mark} on size={size} x={cx - size / 2} y={y} /><text x={cx} y={y + size * 1.05 + 38} textAnchor="middle" fontSize={29} fontWeight={700} fill="#2b2b2b">{m.title}</text></g>
          })}
          <text x={W / 2} y={1308} textAnchor="middle" fontSize={32} fontWeight={700} fill="#4c5208">Tasker CRM</text>
        </svg>
        <label className="check-line"><input type="checkbox" checked={withName} onChange={(e) => setWithName(e.target.checked)} /> Mostrar mi nombre</label>
        <label className="check-line"><input type="checkbox" checked={withMoney} onChange={(e) => setWithMoney(e.target.checked)} /> Mostrar insignias de plata cobrada</label>
        {error && <p className="share-error" role="alert">{error}</p>}
        <button className="primary-button share-send" onClick={send} disabled={busy}>{typeof navigator !== 'undefined' && 'share' in navigator ? <Share2 /> : <Download />}{busy ? 'Armando la imagen…' : 'Compartir imagen'}</button>
      </div>
    </div>
  )
}

async function toPng(svg: SVGSVGElement): Promise<File> {
  const copy = svg.cloneNode(true) as SVGSVGElement
  copy.setAttribute('width', String(W)); copy.setAttribute('height', String(H))
  const img = new Image()
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = W; canvas.height = H
  canvas.getContext('2d')!.drawImage(img, 0, 0, W, H)
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/png'))
  if (!blob) throw new Error('sin imagen')
  return new File([blob], 'mi-perfil-tasker.png', { type: 'image/png' })
}
