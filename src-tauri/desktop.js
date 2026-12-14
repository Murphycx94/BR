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
})()
