// Subtítulos en vivo sobre la pestaña que se está escuchando. Se queda dormido hasta que meeting-bg.js le manda una frase.
(() => {
  let host = null, box = null, lineEs = null, lineEn = null, status = null, showEn = true, hideTimer = null

  function build() {
    host = document.createElement('div')
    host.style.cssText = 'all:initial;position:fixed;left:0;right:0;bottom:72px;z-index:2147483647;display:flex;justify-content:center;pointer-events:none'
    const root = host.attachShadow({ mode: 'closed' })
    root.innerHTML = `<style>
      .box{pointer-events:auto;max-width:min(860px,80vw);padding:10px 16px;border-radius:12px;background:rgba(20,20,20,.86);color:#fff;font:16px/1.4 system-ui,sans-serif;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.4)}
      .es{font-size:20px;font-weight:600}.en{margin-top:4px;font-size:13px;color:#b9b9b9}
      .bar{display:flex;gap:10px;justify-content:center;align-items:center;margin-bottom:4px;font-size:11px;color:#9a9a9a}
      .bar i{width:8px;height:8px;border-radius:50%;background:#d44c47;animation:p 1.4s infinite}@keyframes p{50%{opacity:.3}}
      button{all:unset;cursor:pointer;color:#9a9a9a;padding:0 4px}button:hover{color:#fff}
    </style><div class="box"><div class="bar"><i></i><span class="st"></span><button class="tg" title="Mostrar u ocultar el original">EN</button><button class="x" title="Ocultar subtítulos">×</button></div><div class="es"></div><div class="en"></div></div>`
    box = root.querySelector('.box'); lineEs = root.querySelector('.es'); lineEn = root.querySelector('.en'); status = root.querySelector('.st')
    root.querySelector('.tg').onclick = () => { showEn = !showEn; lineEn.style.display = showEn ? '' : 'none' }
    root.querySelector('.x').onclick = () => remove()
    document.documentElement.append(host)
  }
  function remove() { clearTimeout(hideTimer); host?.remove(); host = box = null }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'meeting:caption') {
      if (!host) build()
      status.textContent = 'Tasker · escuchando'
      lineEs.textContent = msg.es || msg.en || ''
      lineEn.textContent = msg.es ? msg.en || '' : ''
      lineEn.style.display = showEn ? '' : 'none'
      clearTimeout(hideTimer)
      hideTimer = setTimeout(() => { if (lineEs) { lineEs.textContent = ''; lineEn.textContent = ''; status.textContent = 'Tasker · escuchando…' } }, 9000)
    } else if (msg?.type === 'meeting:status') {
      if (msg.status === 'listening') { if (!host) build(); status.textContent = 'Tasker · escuchando…' }
      else remove()
    }
  })
})()
