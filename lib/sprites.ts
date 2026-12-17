// Atlas de sprites (public/sprites/loot.png), generado por scripts/build-sprites.py. Arte: "Coins, Gems, Chests, etc 2.0" de greatdocbrown (itch.io).
// Cada sprite es una tira horizontal de `frames` cuadros de `w`×`h` que empieza en (0, y).

export type SpriteDef = { y: number; w: number; h: number; frames: number }

export const SPRITES = {
  'coin-oro': { y: 0, w: 16, h: 16, frames: 6 },
  'coin-plata': { y: 16, w: 16, h: 16, frames: 6 },
  'coin-acero': { y: 32, w: 16, h: 16, frames: 6 },
  'coin-bronce': { y: 48, w: 16, h: 16, frames: 6 },
  'gem-azul': { y: 64, w: 16, h: 16, frames: 6 },
  'gemrect-azul': { y: 80, w: 16, h: 16, frames: 6 },
  'gemdiamond-azul': { y: 96, w: 16, h: 16, frames: 1 },
  'gem-rosa': { y: 112, w: 16, h: 16, frames: 6 },
  'gemrect-rosa': { y: 128, w: 16, h: 16, frames: 6 },
  'gemdiamond-rosa': { y: 144, w: 16, h: 16, frames: 1 },
  'gem-verde': { y: 160, w: 16, h: 16, frames: 6 },
  'gemrect-verde': { y: 176, w: 16, h: 16, frames: 6 },
  'gemdiamond-verde': { y: 192, w: 16, h: 16, frames: 1 },
  'gem-rojo': { y: 208, w: 16, h: 16, frames: 6 },
  'gemrect-rojo': { y: 224, w: 16, h: 16, frames: 6 },
  'gemdiamond-rojo': { y: 240, w: 16, h: 16, frames: 1 },
  'chest-madera': { y: 256, w: 16, h: 20, frames: 4 },
  'chestgold-madera': { y: 276, w: 16, h: 20, frames: 4 },
  'chest-roja': { y: 296, w: 16, h: 20, frames: 4 },
  'chestgold-roja': { y: 316, w: 16, h: 20, frames: 4 },
  'chest-azul': { y: 336, w: 16, h: 20, frames: 4 },
  'chestgold-azul': { y: 356, w: 16, h: 20, frames: 4 },
  'chest-verde': { y: 376, w: 16, h: 20, frames: 4 },
  'chestgold-verde': { y: 396, w: 16, h: 20, frames: 4 },
  'star': { y: 416, w: 16, h: 16, frames: 7 },
  'heart': { y: 432, w: 16, h: 16, frames: 1 },
  'mystery': { y: 448, w: 16, h: 16, frames: 1 },
  'mystery-rojo': { y: 464, w: 16, h: 16, frames: 1 },
  'bag-dolar': { y: 480, w: 16, h: 16, frames: 1 },
} as const satisfies Record<string, SpriteDef>

export type SpriteName = keyof typeof SPRITES

export const ATLAS = { src: '/sprites/loot.png', w: 112, h: 496 }
