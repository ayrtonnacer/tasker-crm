// Tu foto de perfil. Se guarda recortada y chica (un JPEG de PHOTO_SIZE px) adentro de `Settings.photo`, así viaja con el
// perfil a tus otros dispositivos sin subir el original a ningún lado. Sin foto se ve tu inicial.
export const PHOTO_SIZE = 256
/** Con más que esto algo salió mal: no se guarda ni se muestra (el perfil se sincroniza entero). */
const MAX_LENGTH = 200_000

/** ¿Es una foto que guardó la app? Lo que llega de otro dispositivo se revisa antes de mostrarlo. */
export const isPhoto = (v: unknown): v is string => typeof v === 'string' && v.length <= MAX_LENGTH && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(v)

/** El cuadrado más grande que entra, centrado; en las verticales un poco más arriba, donde suele estar la cara. */
export function squareCrop(w: number, h: number): { x: number; y: number; side: number } {
  const side = Math.min(w, h)
  return { x: Math.round((w - side) / 2), y: Math.round((h - side) * (h > w ? 0.35 : 0.5)), side }
}

/** La inicial para cuando no hay foto. */
export const initialOf = (name: string): string => (Array.from(name.trim())[0] ?? '').toLocaleUpperCase('es-AR')
