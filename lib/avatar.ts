// El avatar del perfil: piezas para elegir. Se guarda en los ajustes (viaja en perfil.md) y se dibuja en components/tracker/avatar.tsx.
export const AVATAR_PARTS = {
  skin: ['#ffd9c2', '#f5bd98', '#d9976b', '#a86a42', '#6f4329'],
  hairColor: ['#33302f', '#6b4226', '#c98a3c', '#f2c94c', '#d3543c', '#8a4dff'],
  hair: ['corto', 'rulos', 'largo', 'rodete', 'gorra', 'pelado'],
  shirt: ['#3d3d42', '#486cff', '#00a22c', '#ff5c5c', '#ff8c1e', '#8a4dff'],
  bg: ['#c6ffe4', '#d7e0ff', '#fff0bf', '#ffdcd6', '#ecdcff', '#e6f27a'],
  extra: ['nada', 'anteojos', 'barba', 'auriculares'],
} as const
export type AvatarPart = keyof typeof AVATAR_PARTS
/** El índice elegido de cada pieza. */
export type Avatar = Record<AvatarPart, number>
export const DEFAULT_AVATAR: Avatar = { skin: 0, hairColor: 0, hair: 0, shirt: 0, bg: 0, extra: 0 }

/** Lee lo guardado; una pieza que no existe vuelve a la de siempre. */
export function readAvatar(raw: unknown): Avatar {
  const r = (raw ?? {}) as Record<string, unknown>
  const out = { ...DEFAULT_AVATAR }
  for (const k of Object.keys(AVATAR_PARTS) as AvatarPart[]) {
    const v = r[k]
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < AVATAR_PARTS[k].length) out[k] = v
  }
  return out
}
