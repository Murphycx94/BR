// 修改版本号：npm run bump -- patch | minor | major | 1.2.3
// 同步更新 package.json、package-lock.json、src-tauri/Cargo.toml、src-tauri/Cargo.lock。
// 推送到 main 后，CI 发现该版本尚未发布，就会自动打包并发布，客户端随即可收到更新。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const file = p => path.join(root, p)
const pkg = JSON.parse(fs.readFileSync(file('package.json'), 'utf8'))
const arg = process.argv[2] || 'patch'
const [ma, mi, pa] = pkg.version.split('.').map(Number)
const next = { major: `${ma + 1}.0.0`, minor: `${ma}.${mi + 1}.0`, patch: `${ma}.${mi}.${pa + 1}` }[arg] ?? arg
if (!/^\d+\.\d+\.\d+$/.test(next)) throw new Error('版本号格式应为 x.y.z：' + next)
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2] }
if (cmp(next, pkg.version) <= 0) throw new Error(`新版本 ${next} 必须大于当前版本 ${pkg.version}，否则客户端不会更新`)

const edit = (p, fn) => { const s = fs.readFileSync(file(p), 'utf8'), t = fn(s); if (s === t) throw new Error('未能更新 ' + p); fs.writeFileSync(file(p), t) }
edit('package.json', s => s.replace(/("version":\s*")[^"]+/, `$1${next}`))
if (fs.existsSync(file('package-lock.json'))) edit('package-lock.json', s => {
  const lock = JSON.parse(s); lock.version = next; lock.packages[''].version = next
  return JSON.stringify(lock, null, 2) + '\n'
})
edit('src-tauri/Cargo.toml', s => s.replace(/^version = "[^"]+"/m, `version = "${next}"`))
if (fs.existsSync(file('src-tauri/Cargo.lock')))
  edit('src-tauri/Cargo.lock', s => s.replace(/(name = "xiaoye-hub"\nversion = ")[^"]+/, `$1${next}`))
console.log(`${pkg.version} → ${next}。提交并推送到 main 后将自动发布 v${next}`)
