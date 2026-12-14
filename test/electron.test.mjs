// 桌面版端到端检查：node test/electron.test.mjs
// 覆盖指令切换、页面下载（离线手册、工作簿）、菜单导出和窄窗口布局
import { _electron as electron } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'xiaoye-'))
const userData = fs.mkdtempSync(path.join(os.tmpdir(), 'xiaoye-profile-'))
const workbook = fs.readFileSync(path.join(root, 'preview', 'pilot.xlsx'))

const waitFile = async (file, ms = 8000) => {
  for (const t = Date.now(); Date.now() - t < ms; await new Promise(r => setTimeout(r, 100)))
    if (fs.existsSync(file) && fs.statSync(file).size) { await new Promise(r => setTimeout(r, 200)); return fs.readFileSync(file) }
  throw new Error('未生成 ' + file)
}

const app = await electron.launch({
  args: [root, '--user-data-dir=' + userData, ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
  env: { ...process.env, XIAOYE_DOWNLOAD_DIR: out }
})
const errors = []
try {
  const page = await app.firstWindow()
  page.on('pageerror', e => errors.push(e.message))
  await page.waitForSelector('#prompt')
  console.log(await page.title())

  for (let i = 0; i < 3; i++) {
    await page.selectOption('#platform', String(i))
    for (let j = 0; j < 6; j++) {
      await page.selectOption('#step', String(j))
      const text = await page.locator('#prompt').innerText()
      assert(text.includes('YS01-' + 'XKV'[i]) && text.includes('ABCDEF'[j] + '　'), `指令 ${i}/${j}`)
    }
  }

  await page.locator('#excel').click()
  assert(Buffer.compare(await waitFile(path.join(out, '小野和子_羊毛蚕丝袜_试点工作簿.xlsx')), workbook) === 0, '页面下载工作簿')

  await page.getByText('保存离线手册').click()
  const offline = (await waitFile(path.join(out, '小野和子_架构与试点手册.html'))).toString()
  assert(offline.startsWith('<!DOCTYPE html>') && offline.includes('AI 内容研发中枢'), '离线手册')

  fs.rmSync(path.join(out, '小野和子_羊毛蚕丝袜_试点工作簿.xlsx'))
  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(m => m.label === '文件').submenu.items[0].click())
  assert(Buffer.compare(await waitFile(path.join(out, '小野和子_羊毛蚕丝袜_试点工作簿.xlsx')), workbook) === 0, '菜单导出工作簿')

  await app.evaluate(({ Menu }) => Menu.getApplicationMenu().items.find(m => m.label === '文件').submenu.items[2].click())
  assert((await waitFile(path.join(out, '小野和子_架构与试点手册.pdf'))).subarray(0, 4).toString() === '%PDF', '导出 PDF')

  await page.setViewportSize({ width: 390, height: 830 })
  assert(await page.evaluate('document.body.scrollWidth') <= 390, '窄窗口无横向滚动')
  assert.deepEqual(errors, [])
  console.log('verified')
} finally {
  await app.close()
  fs.rmSync(out, { recursive: true, force: true })
  fs.rmSync(userData, { recursive: true, force: true })
}
