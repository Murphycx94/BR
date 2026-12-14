'use strict'
// 小野和子 AI 内容研发中枢 · 桌面版主进程（Windows / macOS）
const { app, BrowserWindow, Menu, dialog, shell, protocol, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const ROOT = path.join(__dirname, '..')
const MANUAL = path.join(ROOT, 'manual.html')
const WORKBOOK = path.join(ROOT, 'preview', 'pilot.xlsx')
const SCHEME = 'xiaoye'
const HOME_URL = SCHEME + '://app/index.html'
const WORKBOOK_NAME = '小野和子_羊毛蚕丝袜_试点工作簿.xlsx'
const isMac = process.platform === 'darwin'
// 自动化测试时跳过保存对话框，直接写入该目录
const AUTO_DIR = process.env.XIAOYE_DOWNLOAD_DIR

protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }
])

// 与 serve.py 相同：把工作簿以 base64 注入手册页面
function renderManual() {
  const html = fs.readFileSync(MANUAL, 'utf8')
  return html.replace('EXCELTOKEN', fs.readFileSync(WORKBOOK).toString('base64'))
}

// ---- 窗口位置记忆 ----
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json')
function loadBounds() {
  try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')) } catch { return {} }
}
function saveBounds(win) {
  try {
    if (win.isMinimized() || win.isFullScreen()) return
    fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() }))
  } catch {}
}

const FILTERS = {
  '.xlsx': [{ name: 'Excel 工作簿', extensions: ['xlsx'] }],
  '.html': [{ name: '网页文件', extensions: ['html'] }],
  '.pdf': [{ name: 'PDF 文档', extensions: ['pdf'] }]
}

async function askSavePath(win, name) {
  if (AUTO_DIR) return path.join(AUTO_DIR, name)
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    defaultPath: path.join(app.getPath('downloads'), name),
    filters: FILTERS[path.extname(name)] || []
  })
  return canceled ? null : filePath
}

function notifySaved(win, file) {
  if (AUTO_DIR) return
  dialog.showMessageBox(win, {
    type: 'info', message: '已保存', detail: file, buttons: ['好', isMac ? '在访达中显示' : '在文件夹中显示'], defaultId: 0
  }).then(({ response }) => { if (response === 1) shell.showItemInFolder(file) })
}

// 页面内“下载 Excel 工作簿”“保存离线手册”均走浏览器下载，在此统一接管
function handleDownloads(ses) {
  ses.on('will-download', (_e, item, wc) => {
    const win = BrowserWindow.fromWebContents(wc)
    const name = item.getFilename()
    if (AUTO_DIR) item.setSavePath(path.join(AUTO_DIR, name))
    else item.setSaveDialogOptions({
      defaultPath: path.join(app.getPath('downloads'), name),
      filters: FILTERS[path.extname(name)] || []
    })
    item.once('done', (_ev, state) => {
      if (state === 'completed') notifySaved(win, item.getSavePath())
      else if (state === 'interrupted') dialog.showErrorBox('保存失败', name)
    })
  })
}

async function exportWorkbook(win) {
  const file = await askSavePath(win, WORKBOOK_NAME)
  if (!file) return
  fs.writeFileSync(file, fs.readFileSync(WORKBOOK))
  notifySaved(win, file)
}

async function exportPdf(win) {
  const file = await askSavePath(win, '小野和子_架构与试点手册.pdf')
  if (!file) return
  const data = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' })
  fs.writeFileSync(file, data)
  notifySaved(win, file)
}

function buildMenu() {
  const current = () => BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0]
  const run = code => () => current()?.webContents.executeJavaScript(code)
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: '文件',
      submenu: [
        { label: '导出 Excel 工作簿…', accelerator: 'CmdOrCtrl+E', click: () => exportWorkbook(current()) },
        { label: '保存离线手册…', accelerator: 'CmdOrCtrl+S', click: run('save()') },
        { label: '导出 PDF…', accelerator: 'CmdOrCtrl+Shift+P', click: () => exportPdf(current()) },
        { label: '打印…', accelerator: 'CmdOrCtrl+P', click: () => current()?.webContents.print() },
        { type: 'separator' },
        isMac ? { role: 'close', label: '关闭窗口' } : { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { role: 'undo', label: '撤销' }, { role: 'redo', label: '重做' }, { type: 'separator' },
        { role: 'cut', label: '剪切' }, { role: 'copy', label: '复制' }, { role: 'paste', label: '粘贴' },
        { role: 'selectAll', label: '全选' }, { type: 'separator' },
        { label: '复制当前 AI 指令', accelerator: 'CmdOrCtrl+Shift+C', click: run('copyText()') }
      ]
    },
    {
      label: '查看',
      submenu: [
        { label: '回到首页', accelerator: 'CmdOrCtrl+Shift+H', click: () => current()?.loadURL(HOME_URL) },
        { role: 'reload', label: '重新载入' },
        { type: 'separator' },
        { role: 'resetZoom', label: '实际大小' }, { role: 'zoomIn', label: '放大' }, { role: 'zoomOut', label: '缩小' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: '全屏' },
        ...(app.isPackaged ? [] : [{ role: 'toggleDevTools', label: '开发者工具' }])
      ]
    },
    { role: 'windowMenu', label: '窗口' },
    {
      role: 'help', label: '帮助',
      submenu: [{
        label: '关于小野和子',
        click: () => dialog.showMessageBox(current(), {
          type: 'info', message: app.getName(),
          detail: '版本 ' + app.getVersion() + '\n羊毛蚕丝袜试点 V1.0 操作手册与工作簿'
        })
      }]
    }
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function createWindow() {
  const saved = loadBounds()
  const win = new BrowserWindow({
    width: saved.width || 1300, height: saved.height || 890, x: saved.x, y: saved.y,
    minWidth: 380, minHeight: 500,
    title: '小野和子｜AI 内容研发中枢',
    backgroundColor: '#ffffff',
    show: false,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  })
  if (saved.maximized) win.maximize()
  win.once('ready-to-show', () => win.show())
  for (const ev of ['resize', 'move', 'close']) win.on(ev, () => saveBounds(win))

  // 外部链接用系统浏览器打开，应用内只允许本地页面
  const isExternal = url => /^(https?|mailto):/i.test(url)
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternal(url)) shell.openExternal(url)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith(SCHEME + '://')) return
    e.preventDefault()
    if (isExternal(url)) shell.openExternal(url)
  })
  win.loadURL(HOME_URL)
  return win
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0]
    if (win) { if (win.isMinimized()) win.restore(); win.focus() }
  })

  app.whenReady().then(() => {
    protocol.handle(SCHEME, req => {
      const { pathname } = new URL(req.url)
      if (pathname === '/' || pathname === '/index.html') {
        return new Response(renderManual(), { headers: { 'content-type': 'text/html; charset=utf-8' } })
      }
      return new Response('Not Found', { status: 404 })
    })
    // 剪贴板写入仅限本应用页面
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => {
      cb(perm === 'clipboard-sanitized-write' && wc.getURL().startsWith(SCHEME + '://'))
    })
    handleDownloads(session.defaultSession)
    buildMenu()
    createWindow()
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow() })
  })

  app.on('window-all-closed', () => { if (!isMac) app.quit() })
}
