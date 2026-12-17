#!/usr/bin/env python3
"""Convierte un video (p. ej. una grabación de pantalla explicando qué hacer) en algo que Claude puede leer y mirar:
la transcripción con tiempos (Whisper local) + hojas de cuadros clave con el segundo marcado. Mismo flujo que la fábrica de reels
(engine/audio/escuchar.py + engine/analisis/medir.py): se mira la HOJA, no cuadro por cuadro.

Uso:
  .venv-scripts/bin/python scripts/ver_video.py ruta/al/video.mp4
  .venv-scripts/bin/python scripts/ver_video.py video.mp4 --modelo medium --cada 8 --salida analisis-video/mi-video

Salida (por defecto en analisis-video/<nombre>/, fuera de git):
  RESUMEN.md          lo que hay que leer: por cada hoja, sus cuadros y lo que se dijo mientras tanto
  hoja_01.jpg …       6 cuadros por hoja (2×3, 640 px de ancho cada uno: se lee la interfaz), con el minuto:segundo de cada cuadro
  transcripcion.json  frases con inicio y fin, por si hace falta
Los cuadros se eligen cuando la imagen cambia (cambio de pantalla, clic, scroll), con un cuadro al menos cada --cada segundos.
Requiere ffmpeg y `pip install -r scripts/requirements.txt`. La primera vez baja el modelo de Hugging Face (small ≈ 480 MB, en ~/.cache).
Todo corre local: el audio y el video no salen de la máquina."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

COLS, ROWS = 2, 3          # cuadros por hoja: 6, a 640 px de ancho (la hoja mide 1280 px: legible sin ampliar)
TW = 640
MIN_GAP = 2                # segundos mínimos entre dos cuadros elegidos
UMBRAL = 6.0               # diferencia media (0-255) entre miniaturas para contar como "cambió la pantalla"


def reloj(s: float) -> str:
    s = int(s)
    return f"{s // 3600:d}:{s % 3600 // 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60:02d}:{s % 60:02d}"


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, capture_output=True, **kw)


def duracion(ruta: Path) -> float:
    out = run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "json", str(ruta)], text=True).stdout
    return float(json.loads(out)["format"]["duration"])


def audio(ruta: Path) -> np.ndarray:
    """Audio mono a 16 kHz como float32 (ffmpeg → numpy). Vacío si el video no tiene audio."""
    b = run(["ffmpeg", "-v", "error", "-i", str(ruta), "-vn", "-ac", "1", "-ar", "16000", "-f", "s16le", "-"]).stdout
    return np.frombuffer(b, np.int16).astype(np.float32) / 32768


def transcribir(ruta: Path, modelo: str, idioma: str) -> list[dict]:
    pcm = audio(ruta)
    if pcm.size < 16000:
        print("El video no tiene audio (o dura menos de 1 s): sin transcripción.", file=sys.stderr)
        return []
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("Falta faster-whisper. Instalalo con:\n  python3 -m venv .venv-scripts && .venv-scripts/bin/pip install -r scripts/requirements.txt")
    print(f"Escuchando con Whisper ({modelo}; la primera vez baja el modelo)…", file=sys.stderr)
    seg, info = WhisperModel(modelo, device="cpu", compute_type="int8").transcribe(pcm, language=None if idioma == "auto" else idioma, vad_filter=True)
    print(f"Idioma: {info.language}", file=sys.stderr)
    return [dict(ini=round(s.start, 1), fin=round(s.end, 1), texto=s.text.strip()) for s in seg if s.text.strip()]


def miniaturas(ruta: Path) -> np.ndarray:
    """Un cuadro por segundo, en gris y a 64×36: sólo sirve para detectar cuándo cambia la pantalla."""
    b = run(["ffmpeg", "-v", "error", "-i", str(ruta), "-an", "-vf", "fps=1,scale=64:36", "-f", "rawvideo", "-pix_fmt", "gray", "-"]).stdout
    n = 64 * 36
    return np.frombuffer(b[: len(b) // n * n], np.uint8).reshape(-1, 36, 64).astype(np.float32)


def elegir(minis: np.ndarray, cada: int, maximo: int) -> list[int]:
    """Segundos de los cuadros clave: cuando la imagen cambia, y al menos uno cada `cada` segundos. Si son demasiados, se reparten parejo."""
    if len(minis) == 0:
        return [0]
    sel, ult = [0], 0
    for t in range(1, len(minis)):
        if t - ult >= cada or (t - ult >= MIN_GAP and float(np.abs(minis[t] - minis[ult]).mean()) > UMBRAL):
            sel.append(t)
            ult = t
    if len(sel) > maximo:
        sel = sorted({sel[round(i)] for i in np.linspace(0, len(sel) - 1, maximo)})
    return sel


def cuadro(ruta: Path, t: int) -> Image.Image | None:
    b = run(["ffmpeg", "-v", "error", "-ss", str(t), "-i", str(ruta), "-frames:v", "1", "-vf", f"scale={TW}:-2", "-f", "image2pipe", "-vcodec", "png", "-"]).stdout
    if not b:
        return None
    from io import BytesIO
    return Image.open(BytesIO(b)).convert("RGB")


def fuente(size: int):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow viejo
        return ImageFont.load_default()


def hoja(items: list[tuple[int, Image.Image]], destino: Path) -> None:
    th = max(im.height for _, im in items)
    bar = 24
    filas = (len(items) + COLS - 1) // COLS  # sólo las filas que se usan: una hoja incompleta no deja un hueco negro
    img = Image.new("RGB", (COLS * TW, filas * (th + bar)), (20, 20, 20))
    d, f = ImageDraw.Draw(img), fuente(18)
    for k, (t, im) in enumerate(items):
        x, y = (k % COLS) * TW, (k // COLS) * (th + bar)
        d.text((x + 8, y + 3), f"{k + 1}  ·  {reloj(t)}", fill=(255, 220, 0), font=f)
        img.paste(im, (x, y + bar))
    img.save(destino, quality=85)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("video", type=Path)
    ap.add_argument("--modelo", default="small", help="tiny, base, small (por defecto), medium, large-v3: más grande = más preciso y más lento")
    ap.add_argument("--idioma", default="es", help="idioma hablado (es por defecto); 'auto' para detectarlo")
    ap.add_argument("--cada", type=int, default=6, help="como mucho esta cantidad de segundos sin un cuadro (6 por defecto)")
    ap.add_argument("--maximo", type=int, default=48, help="tope de cuadros (8 hojas por defecto)")
    ap.add_argument("--salida", type=Path, default=None, help="carpeta de salida (por defecto analisis-video/<nombre del video>)")
    ap.add_argument("--solo-cuadros", action="store_true", help="no transcribir")
    ap.add_argument("--solo-texto", action="store_true", help="no sacar cuadros")
    a = ap.parse_args()
    if not a.video.is_file():
        return print(f"No encuentro el video: {a.video}", file=sys.stderr) or 1
    out = a.salida or Path("analisis-video") / a.video.stem
    out.mkdir(parents=True, exist_ok=True)
    dur = duracion(a.video)

    texto = [] if a.solo_cuadros else transcribir(a.video, a.modelo, a.idioma)
    if texto:
        (out / "transcripcion.json").write_text(json.dumps(texto, ensure_ascii=False, indent=1), encoding="utf-8")

    hojas: list[list[tuple[int, Image.Image]]] = []
    if not a.solo_texto:
        tiempos = elegir(miniaturas(a.video), a.cada, a.maximo)
        cuadros = [(t, im) for t in tiempos if (im := cuadro(a.video, t)) is not None]
        n = COLS * ROWS
        hojas = [cuadros[i:i + n] for i in range(0, len(cuadros), n)]
        for k, h in enumerate(hojas, 1):
            hoja(h, out / f"hoja_{k:02d}.jpg")

    md = [f"# {a.video.name}", "", f"Duración {reloj(dur)} · {len(texto)} frases · {sum(len(h) for h in hojas)} cuadros en {len(hojas)} hojas", ""]
    if hojas:
        for k, h in enumerate(hojas, 1):
            ini = h[0][0] if k > 1 else 0
            fin = hojas[k][0][0] if k < len(hojas) else dur
            md += [f"## Hoja {k} · {reloj(ini)}–{reloj(fin)}", "", f"![hoja {k}](hoja_{k:02d}.jpg)", "", "Cuadros: " + ", ".join(f"{i + 1} = {reloj(t)}" for i, (t, _) in enumerate(h)), ""]
            md += [f"- [{reloj(s['ini'])}] {s['texto']}" for s in texto if ini <= s["ini"] < fin] or ["- (sin voz en este tramo)"]
            md.append("")
    else:
        md += [f"- [{reloj(s['ini'])}] {s['texto']}" for s in texto]
    (out / "RESUMEN.md").write_text("\n".join(md) + "\n", encoding="utf-8")
    print(f"\nListo: {out}/RESUMEN.md  (leerlo y mirar las {len(hojas)} hojas)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
