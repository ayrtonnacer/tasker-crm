"""Arma public/sprites/loot.png (atlas) a partir del .aseprite de "Coins, Gems, Chests, etc 2.0".

Uso: python3 -I scripts/build-sprites.py ruta/al/archivo.aseprite
Las posiciones (x, y, cuadros) tienen que coincidir con lib/sprites.ts.
"""
import struct, sys, zlib
from PIL import Image

src = open(sys.argv[1], 'rb').read()
W, H = struct.unpack('<HH', src[8:12])
off = 128
_, _, old = struct.unpack('<IHH', src[off:off + 8])
n = struct.unpack('<I', src[off + 12:off + 16])[0] or old
p, layers, sheet = off + 16, [], None
for _ in range(n):
    size, kind = struct.unpack('<IH', src[p:p + 6])
    body = src[p + 6:p + size]
    if kind == 0x2004:
        nl = struct.unpack('<H', body[16:18])[0]
        layers.append(body[18:18 + nl].decode())
    elif kind == 0x2005:
        li, x, y, _, ctype = struct.unpack('<HhhBH', body[:9])
        if layers[li] == 'sprites' and ctype == 2:
            w, h = struct.unpack('<HH', body[16:20])
            sheet = (Image.frombytes('RGBA', (w, h), zlib.decompress(body[20:])), x, y)
    p += size
img, ox, oy = sheet
# Los sprites se buscan en coordenadas de la capa "sprites" (no del lienzo).
_ = (ox, oy)

# nombre: (x, y, ancho, alto, cuadros): los cuadros van uno al lado del otro, de a `ancho`.
ENTRIES = {}
for i, c in enumerate(['oro', 'plata', 'acero', 'bronce']):
    ENTRIES[f'coin-{c}'] = (48, 16 * i, 16, 16, 6)         # moneda girando
for i, c in enumerate(['azul', 'rosa', 'verde', 'rojo']):
    ENTRIES[f'gem-{c}'] = (64, 352 + 16 * i, 16, 16, 6)    # gema redonda con brillo
    ENTRIES[f'gemrect-{c}'] = (176, 352 + 16 * i, 16, 16, 6)  # gema rectangular con brillo
    ENTRIES[f'gemdiamond-{c}'] = (32, 352 + 16 * i, 16, 16, 1)
for i, c in enumerate(['madera', 'roja', 'azul', 'verde']):
    ENTRIES[f'chest-{c}'] = (80, 522 + 32 * i, 16, 20, 4)  # cerrado → abierto
    ENTRIES[f'chestgold-{c}'] = (240, 522 + 32 * i, 16, 20, 4)
ENTRIES['star'] = (48, 174, 16, 16, 7)                      # estrella con brillo
ENTRIES['heart'] = (320, 176, 16, 16, 1)
ENTRIES['mystery'] = (704, 448, 16, 16, 1)
ENTRIES['mystery-rojo'] = (704, 496, 16, 16, 1)
ENTRIES['bag-dolar'] = (640, 480, 16, 16, 1)               # bolsita de plata con $

W_OUT = max(w * f for (_, _, w, _, f) in ENTRIES.values())
H_OUT = sum(h for (_, _, _, h, _) in ENTRIES.values())
out = Image.new('RGBA', (W_OUT, H_OUT), (0, 0, 0, 0))
y = 0
for name, (sx, sy, w, h, f) in ENTRIES.items():
    for k in range(f):
        out.paste(img.crop((sx + k * w, sy, sx + (k + 1) * w, sy + h)), (k * w, y))
    print(f"  '{name}': {{ y: {y}, w: {w}, h: {h}, frames: {f} }},")
    y += h
out.save('public/sprites/loot.png', optimize=True)
print('atlas', out.size)
