// Colores de las ilustraciones: la versión "sin ganar" se calcula acá en vez de usar `filter: grayscale()` de CSS. Los
// filtros sobre SVG fallan en algunos Android (se ven restos repetidos al deslizar).

/** El gris de un color (`#rrggbb`), aclarado: se distinguen las formas pero no compite con lo que ya ganaste. */
export function toGray(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  const v = Math.round(255 * (0.56 + lum * 0.38)).toString(16).padStart(2, '0')
  return `#${v}${v}${v}`
}

/** La paleta entera en gris. */
export const grayPalette = <T extends Record<string, string>>(p: T): T => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, toGray(v)])) as T
