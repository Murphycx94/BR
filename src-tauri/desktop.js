// 桌面版注入脚本：在手册页面脚本之前运行。
// 系统 WebView（WebView2 / WKWebView）对 <a download> 的 data:/blob: 下载支持不一致，
// 这里统一改为调用 Rust 命令，由原生保存对话框写文件；剪贴板也改走原生接口。
(() => {
  if (window.top !== window || window.__xiaoyeDesktop) return
  window.__xiaoyeDesktop = true
  const invoke = (cmd, args) => (window.__TAURI__?.core?.invoke ?? window.__TAURI_INTERNALS__.invoke)(cmd, args)

  // 记住 createObjectURL 生成的 Blob，避免页面提前 revoke 后无法读取
  const blobs = new Map()
  const createURL = URL.createObjectURL.bind(URL)
  URL.createObjectURL = obj => { const url = createURL(obj); if (obj instanceof Blob) blobs.set(url, obj); return url }

  async function bytesOf(href) {
    const blob = blobs.get(href) ?? await (await fetch(href)).blob()
    return Array.from(new Uint8Array(await blob.arrayBuffer()))
  }

  async function download(a) {
    const name = a.getAttribute('download') || 'download'
    try { await invoke('save_file', { name, data: await bytesOf(a.href) }) }
    catch (err) { alert('保存失败：' + err) }
  }

  // 返回 true 表示已由桌面端处理
  function handle(a) {
    if (!a?.href) return false
    if (a.hasAttribute('download') && /^(data|blob):/i.test(a.href)) { download(a); return true }
    if (/^(https?|mailto):/i.test(a.href) && new URL(a.href).host !== location.host) {
      invoke('open_external', { url: a.href }); return true
    }
    return false
  }

  // 页面按钮点击（已挂在文档上的链接）
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a')
    if (a && handle(a)) e.preventDefault()
  }, true)

  // 脚本里 new 出来、未挂到文档上的链接直接调用 .click()，事件不会冒泡到 document
  const nativeClick = HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click = function () { if (!handle(this)) nativeClick.call(this) }

  // 复制指令走原生剪贴板
  const writeText = text => invoke('copy_text', { text: String(text) })
  if (navigator.clipboard) navigator.clipboard.writeText = writeText
  else Object.defineProperty(navigator, 'clipboard', { value: { writeText } })

  // ---- 自动更新：右下角更新卡片 ----
  // 卡片放在 Shadow DOM 里，不受页面样式影响；保存离线手册时临时移除，离线文件不含它
  let host, ui
  function mount() {
    if (ui) return ui
    host = document.createElement('xiaoye-update')
    const root = host.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>
      :host{position:fixed;right:20px;bottom:20px;z-index:2147483647;font:14px/1.55 -apple-system,"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif}
      .card{width:300px;max-width:calc(100vw - 40px);box-sizing:border-box;background:#fff;color:#223654;border:1px solid #d9e0e8;border-radius:12px;box-shadow:0 12px 32px rgba(34,54,84,.18);padding:16px;animation:in .2s ease-out}
      @keyframes in{from{opacity:0;transform:translateY(8px)}}
      .title{font-weight:700;font-size:15px}.sub{color:#6b7a8f;font-size:12px;margin-top:2px}
      .notes{margin-top:8px;max-height:110px;overflow:auto;white-space:pre-wrap;font-size:13px;color:#425066}
      .bar{margin-top:12px;height:6px;background:#e8eef5;border-radius:3px;overflow:hidden}
      .bar i{display:block;height:100%;width:0;background:#19685F;transition:width .2s}
      .row{display:flex;gap:8px;justify-content:flex-end;margin-top:14px}
      button{font:inherit;font-size:13px;border-radius:8px;padding:6px 14px;cursor:pointer;border:1px solid #d9e0e8;background:#fff;color:#223654}
      button.primary{background:#19685F;border-color:#19685F;color:#fff;font-weight:600}
      button:hover{filter:brightness(.96)}
      [hidden]{display:none!important}
    </style>
    <div class="card" role="status" aria-live="polite">
      <div class="title"></div><div class="sub"></div><div class="notes"></div>
      <div class="bar"><i></i></div>
      <div class="row"><button class="b"></button><button class="a primary"></button></div>
    </div>`
    const q = s => root.querySelector(s)
    ui = { title: q('.title'), sub: q('.sub'), notes: q('.notes'), bar: q('.bar'), fill: q('.bar i'), row: q('.row'), a: q('.a'), b: q('.b') }
    return ui
  }
  let hideTimer
  // 渲染卡片：a 为主按钮、b 为次按钮，形如 ['文字', 回调]
  function render({ title, sub = '', notes = '', progress = null, a = null, b = null, autoHide = 0 }) {
    const u = mount()
    u.title.textContent = title; u.sub.textContent = sub; u.notes.textContent = notes
    u.sub.hidden = !sub; u.notes.hidden = !notes
    u.bar.hidden = progress === null; if (progress !== null) u.fill.style.width = progress + '%'
    for (const [btn, cfg] of [[u.a, a], [u.b, b]]) { btn.hidden = !cfg; if (cfg) { btn.textContent = cfg[0]; btn.onclick = cfg[1] } }
    u.row.hidden = !a && !b
    if (!host.isConnected) document.body.append(host)
    clearTimeout(hideTimer); if (autoHide) hideTimer = setTimeout(close, autoHide)
  }
  const close = () => host?.remove()

  let busy = false
  async function check(manual) {
    if (busy) return
    if (manual) render({ title: '正在检查更新…' })
    try {
      const { current, update } = await invoke('check_update')
      if (update) render({
        title: '发现新版本 v' + update.version, sub: '当前版本 v' + current, notes: update.notes || '',
        a: ['立即更新', install], b: ['稍后', close]
      })
      else if (manual) render({ title: '已是最新版本', sub: '当前版本 v' + current, autoHide: 3000 })
    } catch (err) {
      if (manual) render({ title: '暂时无法检查更新', notes: String(err), a: ['重试', () => check(true)], b: ['关闭', close] })
    }
  }

  async function install() {
    busy = true
    render({ title: '正在下载更新…', sub: '请勿关闭应用', progress: 0 })
    const unlisten = await window.__TAURI__?.event?.listen('update-progress', ({ payload: [done, total] }) => {
      const mb = (done / 1048576).toFixed(1) + ' MB'
      if (total) render({ title: done >= total ? '正在安装，完成后自动重启…' : '正在下载更新…', sub: mb + ' / ' + (total / 1048576).toFixed(1) + ' MB', progress: Math.min(100, Math.round(done / total * 100)) })
      else render({ title: '正在下载更新…', sub: mb, progress: 50 })
    })
    try {
      await invoke('install_update') // 成功后应用会自动重启
    } catch (err) {
      busy = false
      render({ title: '更新失败', notes: String(err), a: ['重新检查', () => check(true)], b: ['关闭', close] })
    } finally { unlisten?.() }
  }

  window.__xiaoyeUpdate = { check }

  addEventListener('DOMContentLoaded', () => {
    // 保存离线手册前移除更新卡片
    const save = window.save
    if (typeof save === 'function') window.save = function () {
      const shown = host?.isConnected; if (shown) host.remove()
      try { return save.apply(this, arguments) } finally { if (shown) document.body.append(host) }
    }
    setTimeout(() => check(false), 1500)
    setInterval(() => check(false), 6 * 3600 * 1000)
  })
})()
