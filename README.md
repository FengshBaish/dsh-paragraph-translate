# 文段翻译 · dsh-paragraph-translate

DeepSeek Harness（DSH）插件：带左侧栏入口的两栏文段翻译面板。

- 左栏输入/粘贴原文，右栏流式显示译文
- 上方：源语言 / 目标语言选择（20 种语言 + 自动检测），二者可一键对调；语言前带国旗/区旗
- 模型下拉来自 DSH 当前可用的模型，按提供方分组；按模型提供「思考强度」选择
- 工具栏与下拉菜单均为自绘圆角弹层，跟随 DSH 明暗主题
- `Ctrl+Enter` 翻译，翻译中可停止；译文可复制，原文可清空
- 界面文案与模型/思考强度描述随界面语言切换（中文界面显示中文描述）

## 安装

通过 npm（发布后）：

```sh
dsh plugin --profile <你的 profile> add dsh-paragraph-translate
```

或使用 tarball：

```sh
dsh plugin --profile <你的 profile> add ./dsh-paragraph-translate-1.0.0.tgz
```

桌面端也可以在 **插件 → 添加插件** 中安装本地目录或包名，然后重启／刷新页面。

本地开发（直接链接本目录）：

```sh
dsh plugin --profile desktop add ./plugins/dsh-translate
```

安装后侧栏出现「文段翻译」入口（翻译图标）；点击即打开面板。首次打开需要选择翻译模型——默认使用 `dsh` 当前已配置的模型（provider + model + reasoningEffort），模型列表由宿主 `llm` 服务提供。

## 使用

1. 左侧输入或粘贴原文。
2. 顶部选择源语言（可自动检测）和目标语言，需要时用 `⇄` 对调。
3. 选择模型和思考强度（若该模型声明了 reasoning efforts）。
4. 点击「翻译」或按 `Ctrl+Enter`；译文逐字流式出现，可随时停止。

面板状态（原文、译文、语言、模型选择）保存在浏览器 `localStorage` 中。

## 工作原理

插件由两半组成：

- **Host 半**（`lib/index.js`）：注册三条同源 HTTP 路由，持有 `ctx.llm`，通过 `ctx.llm.stream()` 调用所选模型，返回 NDJSON 流。模型目录与思考强度通过 `ctx.llm.listProviders()` / `listModels()` / `resolveModelInfo()` 读取。
- **Client 半**（`lib/client.js`）：手写的 module-loader bundle，不依赖其他 DSH Client 包；通过 `ctx.slots.inject/register` 注册 `sidebar.panellist` 侧栏入口与 `main` 主面板。

完整接口、限制与文案对照表见 [docs/DETAIL.md](docs/DETAIL.md)。

## 隐私与限制

- 原文只发往你在面板中选择的模型所对应的提供方（DSH 内已配置的适配器），插件本身不经过第三方翻译接口，不上传、不记录、不落盘原文与译文；唯一持久化的是浏览器 `localStorage` 的界面状态。
- 单次翻译上限 40000 字符；输出上限 8192 token；翻译能力依赖 DSH 已配置的模型提供方。
- 需要 DSH `>=0.3.0-rc.1 <0.4.0`（`engines.dsh`）。

## 开发

```sh
node --check lib/client.js
node --check lib/index.js
node scripts/route-test.mjs       # Host 路由离线契约测试
node scripts/client-smoke.mjs     # Client 模块加载/注册/渲染冒烟测试
node scripts/bake-flags.mjs       # 重新内联 assets/flags 到 lib/client.js
```

`assets/flags/` 的旗帜素材来自 [flag-icons](https://github.com/lipis/flag-icons)（MIT，见 [assets/flags/LICENSE.flag-icons](assets/flags/LICENSE.flag-icons)）。

## 许可证

[MIT](LICENSE)
