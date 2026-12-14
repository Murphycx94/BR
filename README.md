# 小野和子｜AI 内容研发中枢

羊毛蚕丝袜试点 V1.0 的操作手册和 Excel 空白工作簿。覆盖小红书、快手、视频号的研究、选题、制作、实验和知识登记。

## 使用

下载项目后，用浏览器打开 `offline.html`。页面内含工作簿，也可以单独复制 `preview/pilot.xlsx` 使用。选择平台和当前任务后，复制指令并附上已授权的材料，在团队认可的 AI 工具中运行。每一步由 PM 核实后再登记。

实际项目请另存副本。不要将生产数据、客户信息、账号密钥或未授权素材写入仓库。模板中的数量是计划值。

## 桌面版（Windows / macOS）

桌面版基于 Electron，直接加载 `manual.html` 并注入 `preview/pilot.xlsx`，内容与网页版一致，无需联网。

安装包由 GitHub Actions 在 Windows 和 macOS 上分别构建：推送到 main 后可在 Actions 页面的 Artifacts 下载；推送 `v*` 标签（如 `v1.0.0`）会自动发布到 Releases。

| 系统 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `XiaoyeHub-版本-win-x64-setup.exe` / `-arm64-setup.exe` | 安装版，可选安装目录 |
| Windows | `XiaoyeHub-版本-portable.exe` | 免安装，双击运行 |
| macOS | `XiaoyeHub-版本-mac-arm64.dmg` / `-x64.dmg` | Apple 芯片选 arm64，Intel 选 x64 |

安装包未做商业签名。Windows 首次运行若出现 SmartScreen，点“更多信息 → 仍要运行”。macOS 若提示“已损坏”或“无法验证开发者”，在“系统设置 → 隐私与安全性”中点“仍要打开”，或在终端执行 `xattr -cr /Applications/小野和子.app`。

桌面版菜单另提供：导出 Excel 工作簿（Ctrl/⌘+E）、保存离线手册（Ctrl/⌘+S）、导出 PDF（Ctrl/⌘+Shift+P）、打印、复制当前 AI 指令（Ctrl/⌘+Shift+C）。所有保存均弹出系统对话框，外部链接用系统浏览器打开，窗口大小和位置会被记住。

### 开发与打包

需要 Node.js 22。

```sh
npm install
npm start          # 启动桌面版
npm test           # 端到端检查：指令切换、下载、菜单导出、PDF、窄窗口布局
npm run dist:win   # 在 Windows 上打包
npm run dist:mac   # 在 macOS 上打包
```

macOS 安装包只能在 macOS 上构建。修改 `manual.html` 或工作簿后无需改动桌面代码，重新打包即可。正式分发前如需消除系统安全提示，需配置 Apple Developer ID 与 Windows 代码签名证书（electron-builder 的 `CSC_LINK` / `CSC_KEY_PASSWORD` 等环境变量）。

## 网页版本地运行

使用 Python 3 在项目根目录运行以下命令。

```sh
python3 serve.py
```

访问 http://127.0.0.1:3000/ 。服务从 `manual.html` 和 `preview/pilot.xlsx` 生成页面，无需安装前端依赖。调整模板后，点击“保存离线手册”更新离线版。

## 维护

- `build.mjs` 用于在已提供 Node.js 和 `@oai/artifact-tool` 的环境中重建空白工作簿。运行 `node build.mjs` 会覆盖模板，使用现有模板无需运行。
- `electron/main.js` 为桌面版主进程，`build/icon.png` 为应用图标（打包时自动生成 .ico / .icns），`.github/workflows/build.yml` 为双平台构建流程。
- `test.py` 在本地服务启动后用 Python Playwright 和 Chromium 检查指令切换、离线文件和工作簿下载。运行 `python3 test.py` 将刷新 `offline.html` 并生成本地检查截图。
