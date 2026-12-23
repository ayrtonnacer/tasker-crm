import { AVATAR_PARTS, readAvatar, type Avatar } from '@/lib/avatar'

/** Tu avatar, plano como los de Duolingo pero propio. `round` lo recorta en un círculo (la barra de arriba). */
export function AvatarArt({ avatar, size = 40, round, x, y, blink = true }: { avatar?: Avatar; size?: number | string; round?: boolean; x?: number; y?: number; blink?: boolean }) {
  const a = readAvatar(avatar)
  const skin = AVATAR_PARTS.skin[a.skin]
  const hair = AVATAR_PARTS.hairColor[a.hairColor]
  const shirt = AVATAR_PARTS.shirt[a.shirt]
  const style = AVATAR_PARTS.hair[a.hair]
  const extra = AVATAR_PARTS.extra[a.extra]
  const eye = (cx: number) => <g><ellipse cx={cx} cy={57} rx={9} ry={10} fill="#fff" /><circle cx={cx} cy={58} r={6.4} fill="#2b2b33" /><circle cx={cx + 2.4} cy={55} r={2.3} fill="#fff" /><circle cx={cx - 2.2} cy={60.5} r={1.2} fill="#fff" /></g>
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} x={x} y={y} className="avatar-art" style={round ? { borderRadius: '50%' } : undefined} aria-hidden="true">
      <rect width={120} height={120} fill={AVATAR_PARTS.bg[a.bg]} />
      {style === 'largo' && <path d="M29 48c0-22 13-33 31-33s31 11 31 33v42c0 6-5 9-10 9H39c-5 0-10-3-10-9z" fill={hair} />}
      {style === 'rodete' && <circle cx={60} cy={13} r={11} fill={hair} />}
      <path d="M22 122c0-18 14-29 38-29s38 11 38 29z" fill={shirt} />
      <path d="M50 78h20v16c0 5-4 8-10 8s-10-3-10-8z" fill={skin} /><path d="M50 82h20v5c-6 4-14 4-20 0z" fill="#000" opacity={0.12} />
      <circle cx={33} cy={60} r={7} fill={skin} /><circle cx={87} cy={60} r={7} fill={skin} />
      <rect x={34} y={27} width={52} height={58} rx={20} fill={skin} />
      {extra === 'barba' && <path d="M34 62c5 6 9 8 14 8h24c5 0 9-2 14-8v6c0 13-10 21-26 21S34 81 34 68z" fill={hair} />}
      <g className={blink ? 'avatar-eyes' : undefined}>{eye(48)}{eye(72)}</g>
      <path d="M58 65q2 4 5 1" stroke="#000" strokeOpacity={0.25} strokeWidth={3} strokeLinecap="round" fill="none" />
      <path d="M52 73q8 8 16 0z" fill={extra === 'barba' ? '#fff' : '#7a2e2e'} />
      {style === 'corto' && <path d="M32 50V36c0-13 9-21 22-21 6 0 8 3 13 1 11-4 21 4 21 17v17c-3-1-4-4-4-8-9 1-14-4-18-4-9 0-16 4-26 2-3 3-4 8-8 10z" fill={hair} />}
      {style === 'rulos' && <g fill={hair}>{[[36, 36, 10], [46, 25, 11], [60, 20, 12], [74, 25, 11], [84, 36, 10], [33, 47, 6], [87, 47, 6]].map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} />)}</g>}
      {(style === 'largo' || style === 'rodete') && <path d="M32 50c0-22 11-33 28-33s28 11 28 33c-12-2-22-7-27-17-5 10-16 16-29 17z" fill={hair} />}
      {style === 'gorra' && <><path d="M31 41c0-17 12-27 29-27s29 10 29 27z" fill={shirt} /><path d="M31 38h72c0 6-5 9-12 9H31z" fill={shirt} /><path d="M31 41h72c-1 4-6 6-12 6H31z" fill="#000" opacity={0.22} /><circle cx={60} cy={14} r={4} fill="#fff" opacity={0.8} /></>}
      {extra === 'anteojos' && <g fill="none" stroke="#2b2b33" strokeWidth={3.4}><circle cx={47.5} cy={57} r={12.5} /><circle cx={72.5} cy={57} r={12.5} /><path d="M35 55l-4-2M85 55l4-2" strokeLinecap="round" /></g>}
      {extra === 'auriculares' && <><path d="M30 56C28 26 44 10 60 10s32 16 30 46" stroke="#2b2b33" strokeWidth={5} fill="none" /><rect x={23} y={50} width={12} height={22} rx={6} fill="#ff5c5c" /><rect x={85} y={50} width={12} height={22} rx={6} fill="#ff5c5c" /></>}
    </svg>
  )
}
