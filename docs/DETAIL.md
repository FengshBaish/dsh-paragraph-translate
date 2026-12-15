# 文段翻译 / Paragraph Translate

左侧原文、右侧译文的两栏翻译面板。侧栏入口（`sidebar.panellist`）点击后切到主区面板（`main` 槽位，key 同为 `dsh-paragraph-translate`）。

## 界面

```
┌──────────────────────────────────────────────────────────────────────┐
│ [自动检测 ▾] (⇄) [简体中文 ▾]   [模型 ▾] [思考强度 ▾]        [▶ 翻译] │
├────────────────────────────────┬─────────────────────────────────────┤
│ 原文                 (清空 ✕)  │ 译文            model-pill   (复制) │
│                                │                                     │
│  (可编辑 textarea)             │  (流式输出，只读，可选中复制)        │
│                                │                                     │
│                         454 字 │                          520 字     │
└────────────────────────────────┴─────────────────────────────────────┘
```

- 源语言可选「自动检测」，目标语言 20 种；`⇄` 对调两侧语言（两侧都有内容时连文本一起对调）。
- 四个选择器都是自绘菜单（圆角弹层 + 淡入 + 选中勾选），不用浏览器原生 `<select>`：原生弹层样式无法跟随主题，也放不进国旗。
- 语言行左侧是 18×13.5 的圆角国旗/区旗。港澳台按用户要求取旗帜：繁體中文用香港特别行政区区旗（不用澳门区旗），简体中文用五星红旗，English 用英国国旗。
- 模型下拉按提供方分组，来源是宿主 `llm.listProviders()` + `llm.listModels()`，即 DSH 当前真实可用的模型。
- 思考强度来自 `llm.resolveModelInfo(provider, model).reasoning.efforts`；模型不支持时该下拉自动隐藏，菜单靠右对齐以免溢出面板。
- `Ctrl+Enter` / `Cmd+Enter` 开始翻译；翻译中按钮变为「停止」，可中断。
- 内容、语言、模型选择保存在 `localStorage`（键 `dsh-paragraph-translate:panel-state`），刷新后仍在。

### 旗帜素材

`assets/flags/<语言 id>.svg` 是源素材（flag-icons 矩形版，MIT），运行时并不加载这些文件。构建时 `scripts/bake-flags.mjs` 把它们压成 `data:image/svg+xml` 内联进 `lib/client.js` 的 `FLAG_DATA`（`/* @flags:start */` 与 `/* @flags:end */` 之间），所以插件无资源请求、离线可用、也不受主题影响。压缩时保留 `id` 与 `xmlns:xlink`——中国星、香港紫荆、韩国太极、印度法轮都靠 `<use xlink:href="#…">` 引用同图元素。新增语言时把旗帜丢进 `assets/flags/`，再跑一次脚本即可。

### 文案与本地化

宿主（`ctx.llm`）给出的模型描述、思考强度名称/说明都是英文。面板在中文界面下走三张对照表把文案译成中文，英文界面则原样显示宿主文案：

| 表 | 位置 | 作用 |
| --- | --- | --- |
| `LANGUAGES[].zh` | `lib/client.js` | 语言菜单右侧的中文语言名（`英语`/`日语`…，与左侧母语名重复时留空）；`en` 仍用于拼提示词，不随界面语言变化 |
| `MODEL_DESC_ZH` | `lib/client.js` | 按模型 id 覆盖描述；`deepseek-flash` 写明「支持文本与图片输入，上下文窗口 1,048,576 token」，`deepseek-v4-pro` 译自宿主原文 |
| `MODEL_DESC_ZH_BY_EN` | `lib/client.js` | 按宿主英文原文兜底匹配，模型 id 改名时不至于丢文案 |
| `EFFORT_ZH` / `EFFORT_ZH_BY_EN` | `lib/client.js` | 思考强度：`off`→关闭、`low`→低、`high`→高、`max`→最大，含对应说明 |
| `PROVIDER_ZH` | `lib/client.js` | 提供方分组名（`DeepSeek 账户`） |

中文界面遇到没有对照条目的英文描述时**不显示该行说明**，而不是把英文混进中文菜单；新增型号时把 id 与中文描述补进 `MODEL_DESC_ZH` 即可。

## 架构

| 半边 | 文件 | 职责 |
| --- | --- | --- |
| Host | `lib/index.js` | 注册三条 HTTP 路由，持有 `ctx.llm`，用 `ctx.llm.stream()` 调用模型；浏览器侧永远拿不到密钥 |
| Client | `lib/client.js` | 手写 module-loader bundle：注册侧栏行 + 主区面板，渲染两栏 UI，用 `fetch` 消费流式结果 |

### Host 路由（同源，仅本机 GUI 使用）

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/plugins/dsh-paragraph-translate/models` | `{ providers: [{ id, name, models: [{ id, name, description }] }] }`，目录缓存 5 分钟 |
| GET | `/plugins/dsh-paragraph-translate/efforts?provider=&model=` | `{ efforts: [{ id, name, description }], defaultEffort }` |
| POST | `/plugins/dsh-paragraph-translate/translate` | 请求 `{ text, sourceLanguage, targetLanguage, sourceName, targetName, provider, model, reasoningEffort? }`；响应 `application/x-ndjson`，逐行 `{"type":"delta","text":…}` / `{"type":"usage",…}` / `{"type":"done"}` / `{"type":"error","code","message"}` |

### 翻译请求

```js
ctx.llm.stream({
  provider, model, reasoningEffort,
  system: <翻译引擎提示词：只输出译文、保留换行/Markdown/数字/专有名词>,
  messages: [{ role: 'user', content: [{ type: 'text', text: 原文 }] }],
  temperature: 0.2,
  maxTokens: 8192,
  signal,            // 客户端断开时中止
})
```

`text-delta` 原样转发为 `delta` 事件；`finish.kind === 'error'` 转为 `error` 事件，`aborted` 视为用户停止。

## 限制

- 单次原文上限 40000 字符（超出返回 413，界面提示）。长文档建议分段。
- 输出上限 8192 token；超长译文会被截断，需要调大 `MAX_OUTPUT_TOKENS` 或分段。
- 只有 `llm.stream` 这条路径：模型/提供方由 DSH 已挂载的适配器决定，插件自身不配置密钥。
- 语言列表与提示词内置在 `lib/client.js` / `lib/index.js`，新增语言需要同时改这两处的 `LANGS`/名称映射。

## 隐私

原文只发往你所选模型对应的提供方（DSH 内已配置的适配器），不经过第三方翻译接口；插件不上传、不记录、不落盘原文与译文，唯一持久化的是浏览器 `localStorage` 里的界面状态。

## 卸载

`plugin_manager` → 停用/卸载 `dsh-paragraph-translate`，或从 profile 的 bundle 列表移除；插件不写任何永久配置。
