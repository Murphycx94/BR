// 自检脚本：仅在 XIAOYE_SELFTEST=1 时由桌面端注入，覆盖指令切换、两个下载和复制
(async () => {
  const invoke = (window.__TAURI__?.core?.invoke ?? window.__TAURI_INTERNALS__.invoke)
  const $ = id => document.getElementById(id)
  try {
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
      $('platform').value = String(i); $('step').value = String(j); $('step').onchange()
      const text = $('prompt').textContent
      if (!text.includes('YS01-' + 'XKV'[i]) || !text.includes('ABCDEF'[j] + '　')) throw new Error('指令 ' + i + '/' + j)
    }
    if (document.querySelectorAll('.card').length !== 3) throw new Error('平台卡片数量')
    $('excel').click()
    save()
    await copyText()
    if ($('msg').textContent !== '已复制') throw new Error('复制失败：' + $('msg').textContent)
    await invoke('selftest_report', { ok: true, detail: $('prompt').textContent })
  } catch (err) {
    await invoke('selftest_report', { ok: false, detail: String(err && err.stack || err) })
  }
})()
