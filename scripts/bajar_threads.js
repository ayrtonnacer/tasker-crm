// Uso: node scripts/bajar_threads.js <url de Threads> [carpeta de salida]
// Abre el post con Chromium (Playwright), saca el .mp4 del <video> y lo baja.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

(async () => {
  const [url, out = 'descargas'] = process.argv.slice(2);
  if (!url) { console.error('Falta la URL'); process.exit(1); }
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
  await p.waitForTimeout(4000);
  const srcs = await p.$$eval('video', vs => vs.map(v => v.currentSrc || v.src).filter(s => s.startsWith('http')));
  const id = (p.url().match(/post\/([\w-]+)/) || [])[1] || 'threads';
  await b.close();
  if (!srcs.length) { console.error('No encontré un video en ese post'); process.exit(1); }
  fs.mkdirSync(out, { recursive: true });
  for (const [i, s] of srcs.entries()) {
    const r = await fetch(s);
    const file = path.join(out, `${id}${srcs.length > 1 ? '-' + (i + 1) : ''}.mp4`);
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    console.log('Guardado:', file);
  }
})();
