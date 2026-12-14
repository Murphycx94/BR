// 桌面注入脚本检查：npm test
// 在 Chromium 中加载 web/index.html，模拟 Tauri invoke，确认下载、复制、外链都转给 Rust 命令。
// 原生部分（保存对话框、落盘、剪贴板）由打包后的自检覆盖：XIAOYE_SELFTEST=1。
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const workbook = fs.readFileSync(path.join(root, 'preview', 'pilot.xlsx'))
const exe = process.env.CHROMIUM || ['/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync)
// 依次尝试：指定路径 → Playwright 自带浏览器 → 系统 Chrome → 系统 Edge
const browser = exe ? await chromium.launch({ executablePath: exe })
  : await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' })).catch(() => chromium.launch({ channel: 'msedge' }))
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 890 } })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    window.calls = []
    window.__TAURI__ = { core: { invoke: async (cmd, args) => { window.calls.push({ cmd, args }); return true } } }
  })
  await page.addInitScript({ path: path.join(root, 'src-tauri', 'desktop.js') })
  await page.goto(pathToFileURL(path.join(root, 'web', 'index.html')).href)
  const calls = () => page.evaluate(() => window.calls)
  const waitCall = async cmd => {
    await page.waitForFunction(c => window.calls.some(x => x.cmd === c), cmd)
    return (await calls()).filter(x => x.cmd === cmd).pop().args
  }

  for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) {
    await page.selectOption('#platform', String(i))
    await page.selectOption('#step', String(j))
    const text = await page.locator('#prompt').innerText()
    assert(text.includes('YS01-' + 'XKV'[i]) && text.includes('ABCDEF'[j] + '　'), `指令 ${i}/${j}`)
  }

  await page.locator('#excel').click()
  const xlsx = await waitCall('save_file')
  assert.equal(xlsx.name, '小野和子_羊毛蚕丝袜_试点工作簿.xlsx')
  assert(Buffer.from(xlsx.data).equals(workbook), '工作簿字节一致')

  await page.evaluate(() => { window.calls = [] })
  await page.getByText('保存离线手册').click()
  const html = await waitCall('save_file')
  assert.equal(html.name, '小野和子_架构与试点手册.html')
  const offline = Buffer.from(html.data).toString()
  assert(offline.startsWith('<!DOCTYPE html>') && offline.includes('AI 内容研发中枢'), '离线手册内容')
  assert(!offline.includes('__xiaoyeDesktop'), '离线手册不含桌面脚本')

  await page.getByText('复制本步指令').click()
  const copied = await waitCall('copy_text')
  assert.equal(copied.text, await page.locator('#prompt').textContent())
  assert.equal(await page.locator('#msg').textContent(), '已复制')

  const before = page.url()
  await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://example.com/'; a.textContent = 'ext'; a.id = 'ext'; document.body.append(a) })
  await page.locator('#ext').click()
  assert.equal((await waitCall('open_external')).url, 'https://example.com/')
  assert.equal(page.url(), before, '外链不在应用内跳转')

  await page.setViewportSize({ width: 390, height: 830 })
  assert(await page.evaluate('document.body.scrollWidth') <= 390, '窄窗口无横向滚动')
  assert.deepEqual(errors, [])
  console.log('verified')
} finally {
  await browser.close()
}
