import type { CSSProperties } from 'react'
import { ATLAS, SPRITES, type SpriteName } from '@/lib/sprites'

type Props = {
  name: SpriteName
  /** Aumento entero (pixel art: nunca fraccionario). */
  scale?: number
  /** Reproduce los cuadros en loop. Sin esto muestra el cuadro `frame`. */
  play?: boolean
  frame?: number
  /** Duración de una vuelta, en segundos. */
  duration?: number
  className?: string
  style?: CSSProperties
  title?: string
}

/** Un sprite del atlas, con animación opcional hecha sólo con CSS (sin JS por cuadro). */
export function Sprite({ name, scale = 3, play = false, frame = 0, duration = 0.8, className = '', style, title }: Props) {
  const s = SPRITES[name]
  const w = s.w * scale
  const css = {
    width: w,
    height: s.h * scale,
    backgroundImage: `url(${ATLAS.src})`,
    backgroundSize: `${ATLAS.w * scale}px ${ATLAS.h * scale}px`,
    backgroundPosition: `${-frame * w}px ${-s.y * scale}px`,
    ['--sw' as string]: `${s.frames * w}px`,
    ['--frames' as string]: s.frames,
    ['--dur' as string]: `${duration}s`,
    ...style,
  } as CSSProperties
  return <span className={`sprite ${play && s.frames > 1 ? 'sprite-play' : ''} ${className}`} style={css} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true} title={title} />
}
