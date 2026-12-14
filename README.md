# 小野和子｜AI 内容研发中枢

羊毛蚕丝袜试点 V1.0 的操作手册和 Excel 空白工作簿。覆盖小红书、快手、视频号的研究、选题、制作、实验和知识登记。

## 使用

下载项目后，用浏览器打开 `offline.html`。页面内含工作簿，也可以单独复制 `preview/pilot.xlsx` 使用。选择平台和当前任务后，复制指令并附上已授权的材料，在团队认可的 AI 工具中运行。每一步由 PM 核实后再登记。

实际项目请另存副本。不要将生产数据、客户信息、账号密钥或未授权素材写入仓库。模板中的数量是计划值。

## 桌面版（Windows / macOS）

桌面版基于 Tauri 2，使用系统自带的网页引擎（Windows 为 WebView2，macOS 为 WKWebView），安装包只有几 MB。它加载 `manual.html` 并注入 `preview/pilot.xlsx`，内容与网页版一致，无需联网。

安装包由 GitHub Actions 在 Windows 和 macOS 上分别构建：推送到 main 后可在 Actions 页面的 Artifacts 下载；推送 `v*` 标签（如 `v1.0.0`）会自动发布到 Releases。

| 系统 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `XiaoyeHub-版本-win-x64-setup.exe` / `-arm64-setup.exe` | 安装版，装到当前用户，无需管理员权限 |
| Windows | `XiaoyeHub-版本-win-x64-portable.exe` | 免安装，双击运行（需系统已有 WebView2，Win10/11 一般自带） |
| macOS | `XiaoyeHub-版本-mac-arm64.dmg` / `-x64.dmg` | Apple 芯片选 arm64，Intel 选 x64；需 macOS 10.15 及以上 |

安装包未做商业签名。Windows 首次运行若出现 SmartScreen，点“更多信息 → 仍要运行”。macOS 若提示“已损坏”或“无法验证开发者”，在“系统设置 → 隐私与安全性”中点“仍要打开”，或在终端执行 `xattr -cr /Applications/小野和子.app`。

桌面版菜单另提供：导出 Excel 工作簿（Ctrl/⌘+E）、保存离线手册（Ctrl/⌘+S）、打印 / 存为 PDF（Ctrl/⌘+P）、复制当前 AI 指令（Ctrl/⌘+Shift+C）、缩放和全屏。所有保存均弹出系统对话框，保存后可在文件夹中显示；外部链接用系统浏览器打开；窗口大小和位置会被记住，重复打开只保留一个窗口。

### 开发与打包

需要 Node.js 22 和 Rust（stable，经 https://rustup.rs 安装）。Windows 另需 Visual Studio C++ 生成工具，macOS 另需 Xcode 命令行工具。

```sh
npm install
npm run dev        # 启动桌面版（开发模式）
npm run build      # 在当前系统打包，产物在 src-tauri/target/release/bundle/
npm test           # 页面注入脚本检查：指令切换、下载与复制转交原生、外链、窄窗口布局
```

原生部分可用自检模式验证：设置 `XIAOYE_SELFTEST=1` 和 `XIAOYE_DOWNLOAD_DIR=<空目录>` 后运行打包出的程序，它会自动切换全部指令、保存工作簿和离线手册、复制指令，核对后把结果写入该目录的 `selftest.txt` 并退出。CI 在 Windows x64 和 macOS arm64 上都会执行此自检。

macOS 安装包只能在 macOS 上构建，Windows 安装包只能在 Windows 上构建。修改 `manual.html` 或工作簿后无需改动桌面代码，重新打包即可。正式分发前如需消除系统安全提示，需配置 Apple Developer ID 证书与公证，以及 Windows 代码签名证书。

## 网页版本地运行

使用 Python 3 在项目根目录运行以下命令。

```sh
python3 serve.py
```

访问 http://127.0.0.1:3000/ 。服务从 `manual.html` 和 `preview/pilot.xlsx` 生成页面，无需安装前端依赖。调整模板后，点击“保存离线手册”更新离线版。

## 维护

- `build.mjs` 用于在已提供 Node.js 和 `@oai/artifact-tool` 的环境中重建空白工作簿。运行 `node build.mjs` 会覆盖模板，使用现有模板无需运行。
- `src-tauri/` 为桌面版：`src/main.rs` 是主程序（菜单、保存对话框、剪贴板、自检），`desktop.js` 是注入页面的桥接脚本，`tauri.conf.json` 是打包配置。`scripts/prepare-web.mjs` 在打包前生成 `web/index.html`。
- 图标源文件为 `build/icon.png`，修改后运行 `npx tauri icon build/icon.png -o src-tauri/icons` 重新生成，并删除生成的 `android`、`ios` 目录。
- `.github/workflows/build.yml` 为双平台构建流程。
- `test.py` 在本地服务启动后用 Python Playwright 和 Chromium 检查指令切换、离线文件和工作簿下载。运行 `python3 test.py` 将刷新 `offline.html` 并生成本地检查截图。
