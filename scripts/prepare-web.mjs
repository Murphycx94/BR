// 生成桌面版页面：与 serve.py 相同，把工作簿以 base64 注入 manual.html，输出到 web/index.html
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const html = fs.readFileSync(path.join(root, 'manual.html'), 'utf8')
const xlsx = fs.readFileSync(path.join(root, 'preview', 'pilot.xlsx')).toString('base64')
if (!html.includes('EXCELTOKEN')) throw new Error('manual.html 缺少 EXCELTOKEN 占位符')
fs.mkdirSync(path.join(root, 'web'), { recursive: true })
fs.writeFileSync(path.join(root, 'web', 'index.html'), html.replace('EXCELTOKEN', xlsx))
console.log('web/index.html 已生成')
