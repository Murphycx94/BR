# 小野和子｜AI 内容研发中枢

羊毛蚕丝袜试点 V1.0 的操作手册和 Excel 空白工作簿。覆盖小红书、快手、视频号的研究、选题、制作、实验和知识登记。

## 使用

下载项目后，用浏览器打开 `offline.html`。页面内含工作簿，也可以单独复制 `preview/pilot.xlsx` 使用。选择平台和当前任务后，复制指令并附上已授权的材料，在团队认可的 AI 工具中运行。每一步由 PM 核实后再登记。

实际项目请另存副本。不要将生产数据、客户信息、账号密钥或未授权素材写入仓库。模板中的数量是计划值。

## 本地运行

使用 Python 3 在项目根目录运行以下命令。

```sh
python3 serve.py
```

访问 http://127.0.0.1:3000/ 。服务从 `manual.html` 和 `preview/pilot.xlsx` 生成页面，无需安装前端依赖。调整模板后，点击“保存离线手册”更新离线版。

## 维护

- `build.mjs` 用于在已提供 Node.js 和 `@oai/artifact-tool` 的环境中重建空白工作簿。运行 `node build.mjs` 会覆盖模板，使用现有模板无需运行。
- `test.py` 在本地服务启动后用 Python Playwright 和 Chromium 检查指令切换、离线文件和工作簿下载。运行 `python3 test.py` 将刷新 `offline.html` 并生成本地检查截图。
