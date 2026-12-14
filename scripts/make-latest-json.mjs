// 生成自动更新清单 latest.json（CI 发布时调用）
// 用法：node scripts/make-latest-json.mjs <产物目录> <版本> <owner/repo> [更新说明文件]
// 产物目录内需有各平台更新包及其 .sig 签名，文件名由 CI 统一命名：
//   XiaoyeHub-<版本>-win-x64-setup.exe(.sig)      → windows-x86_64
//   XiaoyeHub-<版本>-win-arm64-setup.exe(.sig)    → windows-aarch64
//   XiaoyeHub-<版本>-mac-arm64.app.tar.gz(.sig)   → darwin-aarch64
//   XiaoyeHub-<版本>-mac-x64.app.tar.gz(.sig)     → darwin-x86_64
import fs from 'node:fs'
import path from 'node:path'

const [dir, version, repo, notesFile] = process.argv.slice(2)
if (!dir || !version || !repo) throw new Error('用法：make-latest-json.mjs <目录> <版本> <owner/repo> [说明文件]')
const arch = { x64: 'x86_64', arm64: 'aarch64' }
const platforms = {}
for (const sig of fs.readdirSync(dir).filter(f => f.endsWith('.sig')).sort()) {
  const asset = sig.slice(0, -4)
  const m = asset.match(/-(win|mac)-(x64|arm64)(-setup\.exe|\.app\.tar\.gz)$/)
  if (!m || !asset.includes(`-${version}-`)) continue
  const key = (m[1] === 'win' ? 'windows-' : 'darwin-') + arch[m[2]]
  platforms[key] = {
    signature: fs.readFileSync(path.join(dir, sig), 'utf8').trim(),
    url: `https://github.com/${repo}/releases/download/v${version}/${encodeURIComponent(asset)}`
  }
}
const expected = ['windows-x86_64', 'windows-aarch64', 'darwin-aarch64', 'darwin-x86_64']
const missing = expected.filter(k => !platforms[k])
if (missing.length) throw new Error('缺少更新包签名：' + missing.join('、'))
const notes = notesFile && fs.existsSync(notesFile) ? fs.readFileSync(notesFile, 'utf8').trim() : ''
const manifest = { version, notes: notes || `小野和子 v${version}`, pub_date: new Date().toISOString(), platforms }
fs.writeFileSync(path.join(dir, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n')
console.log(JSON.stringify(manifest, null, 2))
