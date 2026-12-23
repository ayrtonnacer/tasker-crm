import { UserRound } from 'lucide-react'
import { PHOTO_SIZE, initialOf, isPhoto, squareCrop } from '@/lib/photo'

/** Tu foto en un círculo; sin foto, tu inicial. */
export function ProfilePic({ photo, name, size }: { photo?: string; name: string; size: number }) {
  const letter = initialOf(name)
  return (
    <span className="profile-pic" style={{ width: size, height: size, fontSize: size * 0.44 }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- es un dato local, no hay nada que optimizar */}
      {isPhoto(photo) ? <img src={photo} alt="" width={size} height={size} /> : letter || <UserRound style={{ width: size * 0.5, height: size * 0.5 }} />}
    </span>
  )
}

async function decode(file: File): Promise<{ source: CanvasImageSource; w: number; h: number; done: () => void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { source: bitmap, w: bitmap.width, h: bitmap.height, done: () => bitmap.close() }
  } catch {
    // Algunos navegadores no abren todos los formatos así, pero sí como imagen.
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.src = url
    try { await img.decode() } catch (e) { URL.revokeObjectURL(url); throw e }
    return { source: img, w: img.naturalWidth, h: img.naturalHeight, done: () => URL.revokeObjectURL(url) }
  }
}

/** Recorta y achica la foto en el dispositivo. Falla si no es una imagen que el navegador sepa abrir. */
export async function readPhoto(file: File): Promise<string> {
  const { source, w, h, done } = await decode(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = PHOTO_SIZE; canvas.height = PHOTO_SIZE
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE)
    ctx.imageSmoothingQuality = 'high'
    const { x, y, side } = squareCrop(w, h)
    ctx.drawImage(source, x, y, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE)
    const data = canvas.toDataURL('image/jpeg', 0.85)
    if (!isPhoto(data)) throw new Error('foto inválida')
    return data
  } finally { done() }
}
