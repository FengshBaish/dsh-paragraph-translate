// Client half of dsh-paragraph-translate (文段翻译).
//
// Registers the sidebar row (`sidebar.panellist`) and the main panel (`main`,
// same id as the key) that the row selects. Model calls live in the Host half;
// this file only renders the two-pane UI and consumes the NDJSON stream.

window.__ModuleLoader__.load({
  id: 'dsh-paragraph-translate',
  factory: function (require) {
    var React = require('react')
    var h = React.createElement
    var useState = React.useState
    var useEffect = React.useEffect
    var useMemo = React.useMemo
    var useRef = React.useRef

    var PREFIX = '/plugins/dsh-paragraph-translate'
    var PANEL_ID = 'dsh-paragraph-translate'
    var STORAGE_KEY = 'dsh-paragraph-translate:panel-state'
    var STYLE_ID = 'dsh-paragraph-translate-panel-style'

    // `native` is always shown on the left; `zh`/`en` are the trailing locale
    // descriptions (`en` also feeds the prompt, which must stay language-neutral).
    var AUTO = { id: 'auto', native: '自动检测', zh: '', en: '' }
    var LANGUAGES = [
      { id: 'zh-CN', native: '简体中文', zh: '中文（简体）', en: 'Simplified Chinese' },
      { id: 'zh-TW', native: '繁體中文', zh: '中文（繁体）', en: 'Traditional Chinese' },
      { id: 'en', native: 'English', zh: '英语', en: 'English' },
      { id: 'ja', native: '日本語', zh: '日语', en: 'Japanese' },
      { id: 'ko', native: '한국어', zh: '韩语', en: 'Korean' },
      { id: 'fr', native: 'Français', zh: '法语', en: 'French' },
      { id: 'de', native: 'Deutsch', zh: '德语', en: 'German' },
      { id: 'es', native: 'Español', zh: '西班牙语', en: 'Spanish' },
      { id: 'ru', native: 'Русский', zh: '俄语', en: 'Russian' },
      { id: 'pt', native: 'Português', zh: '葡萄牙语', en: 'Portuguese' },
      { id: 'it', native: 'Italiano', zh: '意大利语', en: 'Italian' },
      { id: 'ar', native: 'العربية', zh: '阿拉伯语', en: 'Arabic' },
      { id: 'hi', native: 'हिन्दी', zh: '印地语', en: 'Hindi' },
      { id: 'th', native: 'ไทย', zh: '泰语', en: 'Thai' },
      { id: 'vi', native: 'Tiếng Việt', zh: '越南语', en: 'Vietnamese' },
      { id: 'tr', native: 'Türkçe', zh: '土耳其语', en: 'Turkish' },
      { id: 'nl', native: 'Nederlands', zh: '荷兰语', en: 'Dutch' },
      { id: 'pl', native: 'Polski', zh: '波兰语', en: 'Polish' },
      { id: 'id', native: 'Bahasa Indonesia', zh: '印尼语', en: 'Indonesian' },
      { id: 'uk', native: 'Українська', zh: '乌克兰语', en: 'Ukrainian' },
    ]

    // The Host describes models and reasoning efforts in English. A Chinese
    // interface shows a curated Chinese line; an entry without one stays bare
    // instead of mixing languages inside the same menu.
    var MODEL_DESC_ZH = {
      'deepseek-flash': '支持文本与图片输入，上下文窗口 1,048,576 token。',
      'deepseek-v4-pro': '更强的智能体编程、知识与困难推理；适合复杂或质量优先的任务，成本更高。',
    }
    var MODEL_DESC_ZH_BY_EN = {
      'Stronger agentic coding, knowledge, and difficult reasoning; suited to complex or quality-critical tasks at higher cost.':
        MODEL_DESC_ZH['deepseek-v4-pro'],
    }
    var EFFORT_ZH = {
      off: { name: '关闭', description: '用于不需要推理的简单任务。' },
      low: { name: '低', description: '适合日常任务或对延迟敏感的场景。' },
      high: { name: '高', description: '适合大多数任务的默认平衡档。' },
      max: { name: '最大', description: '留给最困难、以质量为先的任务。' },
    }
    var EFFORT_ZH_BY_EN = {
      Off: EFFORT_ZH.off,
      Low: EFFORT_ZH.low,
      High: EFFORT_ZH.high,
      Max: EFFORT_ZH.max,
    }
    var PROVIDER_ZH = {
      'deepseek-official': 'DeepSeek API',
      'deepseek-account': 'DeepSeek 账户',
    }

/* @flags:start */
    // Rectangular flag artwork (flag-icons, MIT), minified into inline data URIs so
    // the panel renders the same flags offline and on every DSH theme.
    var FLAG_DATA = {
      "ar": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 viewBox%3D%220 0 60 45%22%3E%3Crect width%3D%2260%22 height%3D%2245%22 fill%3D%22%23006c35%22/%3E%3Crect x%3D%2211%22 y%3D%2214%22 width%3D%2238%22 height%3D%223.2%22 rx%3D%221.6%22 fill%3D%22%23fff%22/%3E%3Crect x%3D%2213%22 y%3D%2222%22 width%3D%2234%22 height%3D%222.6%22 rx%3D%221.3%22 fill%3D%22%23fff%22/%3E%3Crect x%3D%2220%22 y%3D%2228.5%22 width%3D%2221%22 height%3D%222.2%22 rx%3D%221.1%22 fill%3D%22%23fff%22/%3E%3C/svg%3E",
      "de": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-de%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23ffce00%22 d%3D%22M0 320h640v160H0z%22/%3E%3Cpath fill%3D%22%23000001%22 d%3D%22M0 0h640v160H0z%22/%3E%3Cpath fill%3D%22%23dd0000%22 d%3D%22M0 160h640v160H0z%22/%3E%3C/svg%3E",
      "en": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-gb%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23012169%22 d%3D%22M0 0h640v480H0z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 0h80l560 420v60h-80L0 60Zm560 0h80v60L80 480H0v-60Z%22/%3E%3Cpath fill%3D%22%23c8102e%22 d%3D%22M373.3 240 640 440v40L320 240ZM320 280 53.3 480H0l320-240ZM0 0l320 240h-53.3L0 40Zm586.7 0H640L320 240v-40Z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M240 0v480h160V0zM0 160v160h640V160z%22/%3E%3Cpath fill%3D%22%23c8102e%22 d%3D%22M272 0v480h96V0zM0 192v96h640v-96z%22/%3E%3C/svg%3E",
      "es": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 viewBox%3D%220 0 60 45%22%3E%3Crect width%3D%2260%22 height%3D%2245%22 fill%3D%22%23aa151b%22/%3E%3Crect y%3D%2211.25%22 width%3D%2260%22 height%3D%2222.5%22 fill%3D%22%23f1bf00%22/%3E%3C/svg%3E",
      "fr": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-fr%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23002654%22 d%3D%22M0 0h213.3v480H0z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M213.3 0h213.4v480H213.3z%22/%3E%3Cpath fill%3D%22%23ce1126%22 d%3D%22M426.7 0H640v480H426.7z%22/%3E%3C/svg%3E",
      "hi": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 xmlns:xlink%3D%22http://www.w3.org/1999/xlink%22 id%3D%22flag-icons-in%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23f93%22 d%3D%22M0 0h640v160H0z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 160h640v160H0z%22/%3E%3Cpath fill%3D%22%23128807%22 d%3D%22M0 320h640v160H0z%22/%3E%3Cg transform%3D%22matrix(3.2 0 0 3.2 320 240)%22%3E%3Ccircle r%3D%2220%22 fill%3D%22%23008%22/%3E%3Ccircle r%3D%2217.5%22 fill%3D%22%23fff%22/%3E%3Ccircle r%3D%223.5%22 fill%3D%22%23008%22/%3E%3Cg id%3D%22in-d%22%3E%3Cg id%3D%22in-c%22%3E%3Cg id%3D%22in-b%22%3E%3Cg id%3D%22in-a%22 fill%3D%22%23008%22%3E%3Ccircle r%3D%22.9%22 transform%3D%22rotate(7.5 -8.8 133.5)%22/%3E%3Cpath d%3D%22M0 17.5.6 7 0 2l-.6 5z%22/%3E%3C/g%3E%3Cuse xlink:href%3D%22%23in-a%22 width%3D%22100%25%22 height%3D%22100%25%22 transform%3D%22rotate(15)%22/%3E%3C/g%3E%3Cuse xlink:href%3D%22%23in-b%22 width%3D%22100%25%22 height%3D%22100%25%22 transform%3D%22rotate(30)%22/%3E%3C/g%3E%3Cuse xlink:href%3D%22%23in-c%22 width%3D%22100%25%22 height%3D%22100%25%22 transform%3D%22rotate(60)%22/%3E%3C/g%3E%3Cuse xlink:href%3D%22%23in-d%22 width%3D%22100%25%22 height%3D%22100%25%22 transform%3D%22rotate(120)%22/%3E%3Cuse xlink:href%3D%22%23in-d%22 width%3D%22100%25%22 height%3D%22100%25%22 transform%3D%22rotate(-120)%22/%3E%3C/g%3E%3C/svg%3E",
      "id": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-id%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23e70011%22 d%3D%22M0 0h640v240H0Z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 240h640v240H0Z%22/%3E%3C/svg%3E",
      "it": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-it%22 viewBox%3D%220 0 640 480%22%3E%3Cg fill-rule%3D%22evenodd%22 stroke-width%3D%221pt%22%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 0h640v480H0z%22/%3E%3Cpath fill%3D%22%23009246%22 d%3D%22M0 0h213.3v480H0z%22/%3E%3Cpath fill%3D%22%23ce2b37%22 d%3D%22M426.7 0H640v480H426.7z%22/%3E%3C/g%3E%3C/svg%3E",
      "ja": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-jp%22 viewBox%3D%220 0 640 480%22%3E%3Cdefs%3E%3CclipPath id%3D%22jp-a%22%3E%3Cpath fill-opacity%3D%22.7%22 d%3D%22M-88 32h640v480H-88z%22/%3E%3C/clipPath%3E%3C/defs%3E%3Cg fill-rule%3D%22evenodd%22 stroke-width%3D%221pt%22 clip-path%3D%22url(%23jp-a)%22 transform%3D%22translate(88 -32)%22%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M-128 32h720v480h-720z%22/%3E%3Ccircle cx%3D%22523.1%22 cy%3D%22344.1%22 r%3D%22194.9%22 fill%3D%22%23bc002d%22 transform%3D%22translate(-168.4 8.6)scale(.76554)%22/%3E%3C/g%3E%3C/svg%3E",
      "ko": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 xmlns:xlink%3D%22http://www.w3.org/1999/xlink%22 id%3D%22flag-icons-kr%22 viewBox%3D%220 0 640 480%22%3E%3Cdefs%3E%3CclipPath id%3D%22kr-a%22%3E%3Cpath fill-opacity%3D%22.7%22 d%3D%22M-95.8-.4h682.7v512H-95.8z%22/%3E%3C/clipPath%3E%3C/defs%3E%3Cg fill-rule%3D%22evenodd%22 clip-path%3D%22url(%23kr-a)%22 transform%3D%22translate(89.8 .4)scale(.9375)%22%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M-95.8-.4H587v512H-95.8Z%22/%3E%3Cg transform%3D%22rotate(-56.3 361.6 -101.3)scale(10.67)%22%3E%3Cg id%3D%22kr-c%22%3E%3Cpath id%3D%22kr-b%22 fill%3D%22%23000001%22 d%3D%22M-6-26H6v2H-6Zm0 3H6v2H-6Zm0 3H6v2H-6Z%22/%3E%3Cuse xlink:href%3D%22%23kr-b%22 width%3D%22100%25%22 height%3D%22100%25%22 y%3D%2244%22/%3E%3C/g%3E%3Cpath stroke%3D%22%23fff%22 d%3D%22M0 17v10%22/%3E%3Cpath fill%3D%22%23cd2e3a%22 d%3D%22M0-12a12 12 0 0 1 0 24Z%22/%3E%3Cpath fill%3D%22%230047a0%22 d%3D%22M0-12a12 12 0 0 0 0 24A6 6 0 0 0 0 0Z%22/%3E%3Ccircle cy%3D%22-6%22 r%3D%226%22 fill%3D%22%23cd2e3a%22/%3E%3C/g%3E%3Cg transform%3D%22rotate(236.3 191.2 62.2)scale(10.67)%22%3E%3Cuse xlink:href%3D%22%23kr-c%22 width%3D%22100%25%22 height%3D%22100%25%22/%3E%3Cpath stroke%3D%22%23fff%22 d%3D%22M0-23.5v3M0 17v3.5m0 3v3%22/%3E%3C/g%3E%3C/g%3E%3C/svg%3E",
      "nl": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-nl%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23ae1c28%22 d%3D%22M0 0h640v160H0z%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 160h640v160H0z%22/%3E%3Cpath fill%3D%22%2321468b%22 d%3D%22M0 320h640v160H0z%22/%3E%3C/svg%3E",
      "pl": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-pl%22 viewBox%3D%220 0 640 480%22%3E%3Cg fill-rule%3D%22evenodd%22%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 0h640v240H0z%22/%3E%3Cpath fill%3D%22%23dc143c%22 d%3D%22M0 240h640v240H0z%22/%3E%3C/g%3E%3C/svg%3E",
      "pt": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 viewBox%3D%220 0 60 45%22%3E%3Crect width%3D%2224%22 height%3D%2245%22 fill%3D%22%23046a38%22/%3E%3Crect x%3D%2224%22 width%3D%2236%22 height%3D%2245%22 fill%3D%22%23da291c%22/%3E%3Ccircle cx%3D%2224%22 cy%3D%2222.5%22 r%3D%227.5%22 fill%3D%22%23ffe000%22/%3E%3Ccircle cx%3D%2224%22 cy%3D%2222.5%22 r%3D%223.4%22 fill%3D%22%23da291c%22/%3E%3C/svg%3E",
      "ru": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-ru%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23fff%22 d%3D%22M0 0h640v160H0z%22/%3E%3Cpath fill%3D%22%230039a6%22 d%3D%22M0 160h640v160H0z%22/%3E%3Cpath fill%3D%22%23d52b1e%22 d%3D%22M0 320h640v160H0z%22/%3E%3C/svg%3E",
      "th": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-th%22 viewBox%3D%220 0 640 480%22%3E%3Cg fill-rule%3D%22evenodd%22%3E%3Cpath fill%3D%22%23f4f5f8%22 d%3D%22M0 0h640v480H0z%22/%3E%3Cpath fill%3D%22%232d2a4a%22 d%3D%22M0 162.5h640v160H0z%22/%3E%3Cpath fill%3D%22%23a51931%22 d%3D%22M0 0h640v82.5H0zm0 400h640v80H0z%22/%3E%3C/g%3E%3C/svg%3E",
      "tr": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-tr%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23e30a17%22 d%3D%22M0 0h640v480H0z%22/%3E%3Ccircle cx%3D%22256%22 cy%3D%22240%22 r%3D%22120%22 fill%3D%22%23fff%22/%3E%3Ccircle cx%3D%22286%22 cy%3D%22240%22 r%3D%2296%22 fill%3D%22%23e30a17%22/%3E%3Cpath fill%3D%22%23fff%22 d%3D%22m350 240 108.5-35.3-67 92.4V182.9l67 92.4z%22/%3E%3C/svg%3E",
      "uk": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-ua%22 viewBox%3D%220 0 640 480%22%3E%3Cg fill-rule%3D%22evenodd%22 stroke-width%3D%221pt%22%3E%3Cpath fill%3D%22%230057b8%22 d%3D%22M0 0h640v240H0z%22/%3E%3Cpath fill%3D%22gold%22 d%3D%22M0 240h640v240H0z%22/%3E%3C/g%3E%3C/svg%3E",
      "vi": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 id%3D%22flag-icons-vn%22 viewBox%3D%220 0 640 480%22%3E%3Cdefs%3E%3CclipPath id%3D%22vn-a%22%3E%3Cpath fill-opacity%3D%22.7%22 d%3D%22M-85.3 0h682.6v512H-85.3z%22/%3E%3C/clipPath%3E%3C/defs%3E%3Cg fill-rule%3D%22evenodd%22 clip-path%3D%22url(%23vn-a)%22 transform%3D%22translate(80)scale(.9375)%22%3E%3Cpath fill%3D%22%23da251d%22 d%3D%22M-128 0h768v512h-768z%22/%3E%3Cpath fill%3D%22%23ff0%22 d%3D%22M349.6 381 260 314.3l-89 67.3L204 272l-89-67.7 110.1-1 34.2-109.4L294 203l110.1.1-88.5 68.4 33.9 109.6z%22/%3E%3C/g%3E%3C/svg%3E",
      "zh-CN": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 xmlns:xlink%3D%22http://www.w3.org/1999/xlink%22 id%3D%22flag-icons-cn%22 viewBox%3D%220 0 640 480%22%3E%3Cdefs%3E%3Cpath id%3D%22cn-a%22 fill%3D%22%23ff0%22 d%3D%22M-.6.8 0-1 .6.8-1-.3h2z%22/%3E%3C/defs%3E%3Cpath fill%3D%22%23ee1c25%22 d%3D%22M0 0h640v480H0z%22/%3E%3Cuse xlink:href%3D%22%23cn-a%22 width%3D%2230%22 height%3D%2220%22 transform%3D%22matrix(72 0 0 72 120 120)%22/%3E%3Cuse xlink:href%3D%22%23cn-a%22 width%3D%2230%22 height%3D%2220%22 transform%3D%22rotate(239 133.7 -44)scale(24 24)%22/%3E%3Cuse xlink:href%3D%22%23cn-a%22 width%3D%2230%22 height%3D%2220%22 transform%3D%22rotate(-98.1 185.6 -77)scale(24 24)%22/%3E%3Cuse xlink:href%3D%22%23cn-a%22 width%3D%2230%22 height%3D%2220%22 transform%3D%22rotate(-74 255.4 -107)scale(24 24)%22/%3E%3Cuse xlink:href%3D%22%23cn-a%22 width%3D%2230%22 height%3D%2220%22 transform%3D%22rotate(-51.3 344.8 -141.8)scale(24 24)%22/%3E%3C/svg%3E",
      "zh-TW": "data:image/svg+xml;charset=utf8,%3Csvg xmlns%3D%22http://www.w3.org/2000/svg%22 xmlns:xlink%3D%22http://www.w3.org/1999/xlink%22 id%3D%22flag-icons-hk%22 viewBox%3D%220 0 640 480%22%3E%3Cpath fill%3D%22%23ec1b2e%22 d%3D%22M0 0h640v480H0%22/%3E%3Cpath id%3D%22hk-a%22 fill%3D%22%23fff%22 d%3D%22M346.3 103.1C267 98 230.6 201.9 305.6 240.3c-26-22.4-20.6-55.3-10.1-72.4l1.9 1.1c-13.8 23.5-11.2 52.7 11.1 71-12.7-12.3-9.5-39 12.1-48.9s23.6-39.3 16.4-49.1q-14.7-25.6 9.3-38.9M307.9 164l-4.7 7.4-1.8-8.6-8.6-2.3 7.8-4.3-.6-8.9 6.5 6.1 8.3-3.3-3.7 8.1 5.6 6.8z%22/%3E%3Cuse xlink:href%3D%22%23hk-a%22 transform%3D%22rotate(72 312.5 243.5)%22/%3E%3Cuse xlink:href%3D%22%23hk-a%22 transform%3D%22rotate(144 312.5 243.5)%22/%3E%3Cuse xlink:href%3D%22%23hk-a%22 transform%3D%22rotate(216 312.5 243.5)%22/%3E%3Cuse xlink:href%3D%22%23hk-a%22 transform%3D%22rotate(288 312.5 243.5)%22/%3E%3C/svg%3E",
    }
/* @flags:end */

    var UI = {
      'zh-CN': {
        panelLabel: '文段翻译',
        source: '原文',
        target: '译文',
        translate: '翻译',
        stop: '停止',
        copy: '复制',
        copied: '已复制',
        clear: '清空原文',
        swap: '对调源语言与目标语言',
        model: '模型',
        effort: '思考强度',
        sourcePlaceholder: '在此输入或粘贴原文，Ctrl+Enter 开始翻译',
        emptyTarget: '译文会实时显示在这里',
        loadingModels: '正在读取可用模型…',
        modelsFailed: '模型列表读取失败',
        noModels: '没有可用模型',
        manualModel: '模型 ID',
        emptyText: '先输入要翻译的文本',
        chars: '字符',
        usage: 'token',
        auto: '自动检测',
        error: '翻译失败',
        dismiss: '关闭',
        translateHint: 'Ctrl+Enter',
      },
      en: {
        panelLabel: 'Paragraph Translate',
        source: 'Source',
        target: 'Translation',
        translate: 'Translate',
        stop: 'Stop',
        copy: 'Copy',
        copied: 'Copied',
        clear: 'Clear source',
        swap: 'Swap source and target',
        model: 'Model',
        effort: 'Reasoning effort',
        sourcePlaceholder: 'Type or paste the source text, then press Ctrl+Enter',
        emptyTarget: 'The translation appears here as it streams',
        loadingModels: 'Reading available models…',
        modelsFailed: 'Could not read the model list',
        noModels: 'No model available',
        manualModel: 'Model id',
        emptyText: 'Enter text to translate first',
        chars: 'chars',
        usage: 'tokens',
        auto: 'Auto-detect',
        error: 'Translation failed',
        dismiss: 'Dismiss',
        translateHint: 'Ctrl+Enter',
      },
    }

    var CSS = `
.dsh-tp-root {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  gap: 12px;
  padding: 14px 18px 18px;
  color: var(--dsw-alias-label-primary, #e8e8e8);
  background: var(--dsw-alias-bg-base, #1b1b1b);
  font-family: inherit;
}
.dsh-tp-toolbar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 34px; }
.dsh-tp-group { display: inline-flex; align-items: center; gap: 6px; }
.dsh-tp-sep { width: 1px; height: 20px; background: var(--dsw-alias-border-l2, rgba(255,255,255,.08)); margin: 0 2px; }
.dsh-tp-spacer { flex: 1 1 auto; }
.dsh-tp-select, .dsh-tp-input-small {
  box-sizing: border-box;
  height: 34px;
  padding: 0 28px 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(255,255,255,.14));
  border-radius: var(--dsw-radius-md, 10px);
  background-color: var(--dsw-alias-bg-layer-3, #262626);
  color: inherit;
  font: inherit;
  font-size: 13px;
  appearance: none;
  cursor: pointer;
  max-width: 240px;
  text-overflow: ellipsis;
  background-image: url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23999999' stroke-width='1.4' stroke-linecap='round'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 9px center;
}
.dsh-tp-input-small { padding-right: 10px; background-image: none; cursor: text; width: 180px; }
.dsh-tp-select:focus-visible, .dsh-tp-input-small:focus-visible { outline: none; border-color: var(--dsw-alias-state-business-primary, #5b78ff); }
.dsh-tp-btn {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 12px;
  border: 0.5px solid transparent;
  border-radius: var(--dsw-radius-md, 10px);
  background: transparent;
  color: var(--dsw-alias-label-secondary, #bbbbbb);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
}
.dsh-tp-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,.06)); color: var(--dsw-alias-label-primary, #eeeeee); }
.dsh-tp-btn:disabled { opacity: .4; cursor: not-allowed; }
.dsh-tp-btn-icon { width: 30px; padding: 0; color: var(--dsw-alias-label-tertiary, #8a8a8a); }
.dsh-tp-btn-primary {
  padding: 0 16px;
  font-weight: 500;
  background: var(--dsw-alias-button-primary-fill, #4d6bfe);
  color: var(--dsw-alias-label-primary-foreground, #ffffff);
}
.dsh-tp-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, #5b78ff); color: var(--dsw-alias-label-primary-foreground, #ffffff); }
.dsh-tp-btn-stop { background: var(--dsw-alias-bg-layer-3, #333333); border-color: var(--dsw-alias-border-l4, rgba(255,255,255,.2)); color: var(--dsw-alias-label-primary, #ffffff); padding: 0 16px; }
.dsh-tp-panes { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 880px) { .dsh-tp-panes { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; } }
.dsh-tp-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 0.5px solid var(--dsw-alias-border-l2, rgba(255,255,255,.09));
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1, #212121);
  overflow: hidden;
}
.dsh-tp-head { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 6px 8px 6px 14px; border-bottom: 0.5px solid var(--dsw-alias-border-l2, rgba(255,255,255,.06)); }
.dsh-tp-title { font-size: 12px; letter-spacing: .02em; color: var(--dsw-alias-label-tertiary, #8b8b8b); }
.dsh-tp-pill { margin-left: auto; max-width: 46%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; padding: 2px 9px; border-radius: 999px; color: var(--dsw-alias-label-secondary, #c9c9c9); background: var(--dsw-alias-bg-layer-3, #2b2b2b); }
.dsh-tp-actions { margin-left: auto; display: inline-flex; align-items: center; gap: 2px; }
.dsh-tp-pill + .dsh-tp-actions { margin-left: 6px; }
.dsh-tp-input { flex: 1 1 auto; min-height: 0; width: 100%; box-sizing: border-box; padding: 14px; border: none; outline: none; resize: none; background: transparent; color: inherit; font: inherit; font-size: 15px; line-height: 1.7; }
.dsh-tp-input::placeholder { color: var(--dsw-alias-label-tertiary, #6f6f6f); }
.dsh-tp-output { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 14px; font-size: 15px; line-height: 1.7; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; }
.dsh-tp-empty { color: var(--dsw-alias-label-tertiary, #6f6f6f); }
.dsh-tp-foot { display: flex; align-items: center; justify-content: flex-end; gap: 10px; min-height: 26px; padding: 4px 14px; font-size: 11px; color: var(--dsw-alias-label-tertiary, #777777); border-top: 0.5px solid var(--dsw-alias-border-l2, rgba(255,255,255,.05)); }
.dsh-tp-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--dsw-alias-state-business-primary, #5b78ff); animation: dsh-tp-pulse 1.2s ease-in-out infinite; }
@keyframes dsh-tp-pulse { 0%, 100% { opacity: .25; } 50% { opacity: 1; } }
.dsh-tp-error { display: flex; align-items: flex-start; gap: 8px; padding: 8px 8px 8px 12px; border-radius: 8px; font-size: 12.5px; line-height: 1.5; color: #ffb4a8; background: rgba(255,90,70,.10); border: 0.5px solid rgba(255,90,70,.3); }
.dsh-tp-error-text { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.dsh-tp-scroll::-webkit-scrollbar { width: 8px; height: 8px; }
.dsh-tp-scroll::-webkit-scrollbar-thumb { background: rgba(128,128,128,.28); border-radius: 4px; }
.dsh-tp-scroll::-webkit-scrollbar-track { background: transparent; }
.dsh-tp-menu { position: relative; display: inline-flex; min-width: 0; }
.dsh-tp-trigger {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 34px;
  max-width: 260px;
  padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(255,255,255,.14));
  border-radius: var(--dsw-radius-md, 10px);
  background-color: var(--dsw-alias-bg-layer-3, #262626);
  color: inherit;
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color .15s ease, background-color .15s ease;
}
.dsh-tp-trigger:hover:not(:disabled) { border-color: var(--dsw-alias-border-l6, rgba(255,255,255,.26)); }
.dsh-tp-trigger[data-open='true'], .dsh-tp-trigger:focus-visible { outline: none; border-color: var(--dsw-alias-state-business-primary, #5b78ff); }
.dsh-tp-trigger:disabled { opacity: .45; cursor: not-allowed; }
.dsh-tp-trigger-label { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tp-trigger-spacer { flex: 1 1 auto; }
.dsh-tp-caret { flex: 0 0 auto; opacity: .5; transition: transform .16s ease; }
.dsh-tp-trigger[data-open='true'] .dsh-tp-caret { transform: rotate(180deg); }
.dsh-tp-flag {
  flex: 0 0 auto;
  width: 18px;
  height: 13.5px;
  border-radius: 2.5px;
  background-size: cover;
  background-position: center;
  box-shadow: inset 0 0 0 0.5px rgba(0,0,0,.22);
}
.dsh-tp-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  box-sizing: border-box;
  min-width: 100%;
  max-height: min(340px, 62vh);
  overflow-y: auto;
  overflow-x: hidden;
  padding: 5px;
  border: 0.5px solid var(--dsw-alias-border-l4, rgba(255,255,255,.14));
  border-radius: 14px;
  background: var(--dsw-alias-bg-layer-2, #262626);
  box-shadow: 0 14px 34px rgba(0,0,0,.34), 0 2px 8px rgba(0,0,0,.22);
  animation: dsh-tp-pop-in .13s ease-out;
}
.dsh-tp-pop[data-align='right'] { left: auto; right: 0; }
@keyframes dsh-tp-pop-in { from { opacity: 0; transform: translateY(-4px) scale(.985); } to { opacity: 1; transform: none; } }
.dsh-tp-pop-group { padding: 7px 9px 3px; font-size: 11px; letter-spacing: .02em; color: var(--dsw-alias-label-tertiary, #8a8a8a); }
.dsh-tp-pop-item {
  display: flex;
  align-items: center;
  gap: 9px;
  box-sizing: border-box;
  width: 100%;
  min-height: 30px;
  padding: 6px 9px;
  border: 0;
  border-radius: 9px;
  background: transparent;
  color: var(--dsw-alias-label-primary, #e8e8e8);
  font: inherit;
  font-size: 13px;
  line-height: 1.35;
  text-align: left;
  cursor: pointer;
}
.dsh-tp-pop-item:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(255,255,255,.07)); }
.dsh-tp-pop-item[data-selected='true'] { background: rgba(91,120,255,.16); }
.dsh-tp-pop-item[data-selected='true']:hover { background: rgba(91,120,255,.22); }
.dsh-tp-pop-text { display: flex; flex-direction: column; gap: 1px; flex: 1 1 auto; min-width: 0; }
.dsh-tp-pop-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-tp-pop-hint {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #8a8a8a);
  white-space: normal;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.dsh-tp-pop-check { flex: 0 0 auto; color: var(--dsw-alias-state-business-primary, #5b78ff); }
.dsh-tp-pop-empty { padding: 8px 9px; font-size: 12px; color: var(--dsw-alias-label-tertiary, #8a8a8a); }
`

    function ensureStyles() {
      if (typeof document === 'undefined') return
      if (document.getElementById(STYLE_ID) !== null) return
      var el = document.createElement('style')
      el.id = STYLE_ID
      el.textContent = CSS
      document.head.appendChild(el)
    }

    function dict(locale) {
      var key = String(locale || '').toLowerCase()
      return key.indexOf('zh') === 0 ? UI['zh-CN'] : UI.en
    }

    function resolveLocale(ctx) {
      try {
        var api = ctx && ctx.locale
        var value = api && typeof api.getLocale === 'function' ? api.getLocale() : ''
        if (typeof value === 'string' && value !== '') return value
      } catch {
        /* fall through to the browser locale */
      }
      try {
        return navigator.language || 'zh-CN'
      } catch {
        return 'zh-CN'
      }
    }

    function useLocale(ctx) {
      var read = function () {
        return resolveLocale(ctx)
      }
      var pair = useState(read)
      var locale = pair[0]
      var setLocale = pair[1]
      useEffect(function () {
        var dispose
        try {
          var api = ctx && ctx.locale
          if (api && typeof api.subscribe === 'function') {
            dispose = api.subscribe(function () {
              setLocale(read())
            })
          }
        } catch {
          /* a host without a locale subscription keeps the initial value */
        }
        return function () {
          if (typeof dispose === 'function') dispose()
        }
      }, [])
      return locale
    }

    function languageById(id) {
      if (id === AUTO.id) return AUTO
      for (var i = 0; i < LANGUAGES.length; i += 1) if (LANGUAGES[i].id === id) return LANGUAGES[i]
      return undefined
    }

    function languageHint(entry, zhUi) {
      var text = zhUi ? entry.zh : entry.en
      if (typeof text !== 'string' || text === '' || text === entry.native) return ''
      return text
    }

    function modelHint(entry, item, zhUi) {
      var text = typeof item.description === 'string' && item.description !== 'default' ? item.description : ''
      if (text === '') return ''
      if (!zhUi) return text
      if (typeof item.id === 'string' && MODEL_DESC_ZH[item.id] !== undefined) return MODEL_DESC_ZH[item.id]
      if (MODEL_DESC_ZH_BY_EN[text] !== undefined) return MODEL_DESC_ZH_BY_EN[text]
      return ''
    }

    function providerLabel(entry, zhUi) {
      var name = typeof entry.name === 'string' && entry.name !== '' ? entry.name : String(entry.id)
      if (!zhUi) return name
      return PROVIDER_ZH[String(entry.id)] !== undefined ? PROVIDER_ZH[String(entry.id)] : name
    }

    function effortText(item, zhUi) {
      var name = typeof item.name === 'string' && item.name !== '' ? item.name : String(item.id)
      var description = typeof item.description === 'string' ? item.description : ''
      if (!zhUi) return { name: name, description: description }
      if (EFFORT_ZH[String(item.id)] !== undefined) return EFFORT_ZH[String(item.id)]
      if (EFFORT_ZH_BY_EN[name] !== undefined) return EFFORT_ZH_BY_EN[name]
      return { name: name, description: '' }
    }

    function readSaved() {
      try {
        var raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw === null || raw === '') return {}
        var value = JSON.parse(raw)
        return value !== null && typeof value === 'object' ? value : {}
      } catch {
        return {}
      }
    }

    function icon(size, children) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, children)
    }

    function IconPlay() {
      return icon(14, h('path', { d: 'M4.5 2.6l8 5.4-8 5.4V2.6z', fill: 'currentColor', stroke: 'none' }))
    }

    function IconStop() {
      return icon(14, h('rect', { x: 3.5, y: 3.5, width: 9, height: 9, rx: 1.6, fill: 'currentColor', stroke: 'none' }))
    }

    function IconSwap() {
      return icon(15, [h('path', { key: 'a', d: 'M3 5.5h8.5M9 3l2.5 2.5L9 8' }), h('path', { key: 'b', d: 'M13 10.5H4.5M7 8L4.5 10.5 7 13' })])
    }

    function IconCopy() {
      return icon(14, [h('rect', { key: 'a', x: 5.5, y: 5.5, width: 7.5, height: 7.5, rx: 1.6 }), h('path', { key: 'b', d: 'M10.5 5.5V4a1.5 1.5 0 0 0-1.5-1.5H4A1.5 1.5 0 0 0 2.5 4v5A1.5 1.5 0 0 0 4 10.5h1.5' })])
    }

    function IconCheck() {
      return icon(14, h('path', { d: 'M3 8.5l3.2 3.2L13 4.8' }))
    }

    function IconClear() {
      return icon(14, [h('path', { key: 'a', d: 'M4 4l8 8' }), h('path', { key: 'b', d: 'M12 4l-8 8' })])
    }

    function fetchJson(url, init) {
      return fetch(url, init).then(function (res) {
        return res.text().then(function (text) {
          var data = null
          try {
            data = text === '' ? null : JSON.parse(text)
          } catch {
            data = null
          }
          if (!res.ok) {
            var detail = data && data.error ? data.error.message || data.error.code : ''
            throw new Error(detail === '' || detail === undefined ? 'HTTP ' + res.status : detail)
          }
          return data
        })
      })
    }

    function IconGlobe(props) {
      var size = props !== null && props !== undefined && typeof props.size === 'number' ? props.size : 15
      return icon(size, [
        h('circle', { key: 'c', cx: 8, cy: 8, r: 5.7 }),
        h('path', { key: 'm', d: 'M2.3 8h11.4M8 2.3c2.3 2.4 2.3 9 0 11.4M8 2.3c-2.3 2.4-2.3 9 0 11.4' }),
      ])
    }

    function IconCaret() {
      return h('svg', {
        className: 'dsh-tp-caret',
        width: 10,
        height: 10,
        viewBox: '0 0 10 10',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, h('path', { d: 'M2 3.9L5 6.9l3-3' }))
    }

    // Row glyph: a rectangular flag from the baked data table, the auto-detect
    // globe, or nothing at all for entries that carry no flag (models).
    function RowGlyph(props) {
      if (props !== null && props !== undefined && props.glyph === 'auto') return h(IconGlobe, { size: 15 })
      var uri = props !== null && props !== undefined && props.code ? FLAG_DATA[props.code] : ''
      if (uri === undefined || uri === '') return null
      return h('span', {
        className: 'dsh-tp-flag',
        style: { backgroundImage: 'url("' + uri + '")' },
        'aria-hidden': true,
      })
    }

    // Rounded popover picker. `sections` is `[{ label, items }]`; an item is
    // `{ value, label, hint?, flag?, glyph? }` and `hint` renders as trailing
    // muted text (the model description, the English language name).
    function Menu(props) {
      var openPair = useState(false)
      var open = openPair[0]
      var setOpen = openPair[1]
      var rootRef = useRef(null)

      useEffect(function () {
        if (!open) return undefined
        var onPointerDown = function (event) {
          var node = rootRef === null || rootRef === undefined ? null : rootRef.current
          if (node !== null && node !== undefined && typeof node.contains === 'function' && node.contains(event.target)) return
          setOpen(false)
        }
        var onKeyDown = function (event) {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('pointerdown', onPointerDown)
        document.addEventListener('keydown', onKeyDown)
        return function () {
          document.removeEventListener('pointerdown', onPointerDown)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open])

      var sections = Array.isArray(props.sections) ? props.sections : []
      var selected = null
      for (var s = 0; s < sections.length; s += 1) {
        var probe = Array.isArray(sections[s].items) ? sections[s].items : []
        for (var i = 0; i < probe.length; i += 1) {
          if (probe[i].value === props.value) {
            selected = probe[i]
            break
          }
        }
        if (selected !== null) break
      }

      var body = []
      for (var g = 0; g < sections.length; g += 1) {
        var section = sections[g]
        var sectionItems = Array.isArray(section.items) ? section.items : []
        if (section.label !== undefined && section.label !== '') {
          body.push(h('div', { key: 'g' + g, className: 'dsh-tp-pop-group' }, section.label))
        }
        for (var j = 0; j < sectionItems.length; j += 1) {
          var item = sectionItems[j]
          var isSelected = item.value === props.value
          body.push(h('button', {
            key: 'i' + g + '_' + j,
            type: 'button',
            role: 'option',
            className: 'dsh-tp-pop-item',
            'data-selected': isSelected ? 'true' : 'false',
            'aria-selected': isSelected ? 'true' : 'false',
            title: item.hint ? item.label + ' · ' + item.hint : item.label,
            onClick: (function (value) {
              return function () {
                setOpen(false)
                props.onChange(value)
              }
            })(item.value),
          }, [
            h(RowGlyph, { key: 'glyph', code: item.flag, glyph: item.glyph }),
            h('span', { key: 'text', className: 'dsh-tp-pop-text' }, [
              h('span', { key: 'label', className: 'dsh-tp-pop-label' }, item.label),
              item.hint ? h('span', { key: 'hint', className: 'dsh-tp-pop-hint' }, item.hint) : null,
            ]),
            isSelected ? h('span', { key: 'check', className: 'dsh-tp-pop-check' }, h(IconCheck)) : null,
          ]))
        }
      }
      if (body.length === 0) body.push(h('div', { key: 'empty', className: 'dsh-tp-pop-empty' }, props.emptyText === undefined ? '' : props.emptyText))

      var triggerStyle = props.width ? { width: props.width + 'px', justifyContent: 'space-between' } : undefined
      return h('div', { ref: rootRef, className: 'dsh-tp-menu' }, [
        h('button', {
          key: 'trigger',
          type: 'button',
          className: 'dsh-tp-trigger',
          'data-open': open ? 'true' : 'false',
          'aria-haspopup': 'listbox',
          'aria-expanded': open ? 'true' : 'false',
          title: props.title,
          'aria-label': props.title,
          style: triggerStyle,
          onClick: function () {
            setOpen(!open)
          },
        }, [
          selected !== null ? h(RowGlyph, { key: 'glyph', code: selected.flag, glyph: selected.glyph }) : null,
          h('span', { key: 'label', className: 'dsh-tp-trigger-label' }, selected !== null ? selected.label : (props.placeholder === undefined ? '' : props.placeholder)),
          h('span', { key: 'spacer', className: 'dsh-tp-trigger-spacer' }),
          h(IconCaret, { key: 'caret' }),
        ]),
        open
          ? h('div', {
              key: 'pop',
              className: 'dsh-tp-pop',
              'data-align': props.align === 'right' ? 'right' : 'left',
              role: 'listbox',
              style: props.popWidth ? { width: props.popWidth + 'px' } : undefined,
            }, body)
          : null,
      ])
    }

    function TranslatePanel(props) {
      var ctx = props.ctx
      var locale = useLocale(ctx)
      var t = useMemo(function () {
        return dict(locale)
      }, [locale])
      var zhUi = String(locale === undefined || locale === null ? '' : locale).toLowerCase().indexOf('zh') === 0

      var initial = useRef(null)
      if (initial.current === null) initial.current = readSaved()
      var saved = initial.current

      var srcPair = useState(typeof saved.src === 'string' ? saved.src : '')
      var src = srcPair[0]
      var setSrc = srcPair[1]
      var outPair = useState(typeof saved.out === 'string' ? saved.out : '')
      var out = outPair[0]
      var setOut = outPair[1]

      var srcLangPair = useState(typeof saved.srcLang === 'string' && languageById(saved.srcLang) !== undefined ? saved.srcLang : AUTO.id)
      var srcLang = srcLangPair[0]
      var setSrcLang = srcLangPair[1]
      var tgtLangPair = useState(typeof saved.tgtLang === 'string' && languageById(saved.tgtLang) !== undefined && saved.tgtLang !== AUTO.id
        ? saved.tgtLang
        : (String(locale).toLowerCase().indexOf('zh') === 0 ? 'en' : 'zh-CN'))
      var tgtLang = tgtLangPair[0]
      var setTgtLang = tgtLangPair[1]

      var providerPair = useState(typeof saved.provider === 'string' ? saved.provider : '')
      var provider = providerPair[0]
      var setProvider = providerPair[1]
      var modelPair = useState(typeof saved.model === 'string' ? saved.model : '')
      var model = modelPair[0]
      var setModel = modelPair[1]
      var effortPair = useState(typeof saved.effort === 'string' ? saved.effort : '')
      var effort = effortPair[0]
      var setEffort = effortPair[1]

      var catalogPair = useState({ loading: true, error: '', providers: [] })
      var catalog = catalogPair[0]
      var setCatalog = catalogPair[1]
      var effortsPair = useState({ list: [], defaultEffort: '' })
      var efforts = effortsPair[0]
      var setEfforts = effortsPair[1]

      var statusPair = useState('idle')
      var status = statusPair[0]
      var setStatus = statusPair[1]
      var errorPair = useState('')
      var error = errorPair[0]
      var setError = errorPair[1]
      var usagePair = useState(null)
      var usage = usagePair[0]
      var setUsage = usagePair[1]
      var copiedPair = useState(false)
      var copied = copiedPair[0]
      var setCopied = copiedPair[1]

      var abortRef = useRef(null)
      var outputRef = useRef(null)
      var saveTimer = useRef(null)

      useEffect(function () {
        var alive = true
        fetchJson(PREFIX + '/models').then(function (data) {
          if (!alive) return
          var providers = data !== null && Array.isArray(data.providers) ? data.providers : []
          setCatalog({ loading: false, error: '', providers: providers })
        }).catch(function (cause) {
          if (!alive) return
          setCatalog({ loading: false, error: String(cause && cause.message ? cause.message : cause), providers: [] })
        })
        return function () {
          alive = false
        }
      }, [])

      var providerEntry = null
      for (var pi = 0; pi < catalog.providers.length; pi += 1) {
        if (catalog.providers[pi].id === provider) providerEntry = catalog.providers[pi]
      }
      if (providerEntry === null && catalog.providers.length > 0) providerEntry = catalog.providers[0]
      var effectiveProvider = providerEntry === null ? '' : providerEntry.id
      var modelEntry = null
      if (providerEntry !== null) {
        for (var mi = 0; mi < providerEntry.models.length; mi += 1) {
          if (providerEntry.models[mi].id === model) modelEntry = providerEntry.models[mi]
        }
        if (modelEntry === null) modelEntry = providerEntry.models.length > 0 ? providerEntry.models[0] : null
      }
      var effectiveModel = modelEntry !== null ? modelEntry.id : model

      useEffect(function () {
        if (effectiveProvider === '' || effectiveModel === '') {
          setEfforts({ list: [], defaultEffort: '' })
          return undefined
        }
        var alive = true
        var query = '?provider=' + encodeURIComponent(effectiveProvider) + '&model=' + encodeURIComponent(effectiveModel)
        fetchJson(PREFIX + '/efforts' + query).then(function (data) {
          if (!alive) return
          setEfforts({
            list: data !== null && Array.isArray(data.efforts) ? data.efforts : [],
            defaultEffort: data !== null && typeof data.defaultEffort === 'string' ? data.defaultEffort : '',
          })
        }).catch(function () {
          if (alive) setEfforts({ list: [], defaultEffort: '' })
        })
        return function () {
          alive = false
        }
      }, [effectiveProvider, effectiveModel])

      var effectiveEffort = ''
      for (var ei = 0; ei < efforts.list.length; ei += 1) {
        if (efforts.list[ei].id === effort) effectiveEffort = effort
      }
      if (effectiveEffort === '') {
        effectiveEffort = efforts.defaultEffort !== '' ? efforts.defaultEffort : (efforts.list.length > 0 ? efforts.list[0].id : '')
      }

      useEffect(function () {
        if (saveTimer.current !== null) return undefined
        return undefined
      }, [])

      useEffect(function () {
        if (saveTimer.current !== null) window.clearTimeout(saveTimer.current)
        saveTimer.current = window.setTimeout(function () {
          saveTimer.current = null
          try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
              src: src,
              out: out,
              srcLang: srcLang,
              tgtLang: tgtLang,
              provider: effectiveProvider,
              model: effectiveModel,
              effort: effectiveEffort,
            }))
          } catch {
            /* a full or disabled localStorage never breaks the panel */
          }
        }, 400)
        return undefined
      }, [src, out, srcLang, tgtLang, effectiveProvider, effectiveModel, effectiveEffort])

      useEffect(function () {
        return function () {
          if (abortRef.current !== null) abortRef.current.abort()
        }
      }, [])

      useEffect(function () {
        var node = outputRef.current
        if (node === null || node === undefined) return
        if (status === 'streaming') node.scrollTop = node.scrollHeight
      }, [out, status])

      var canTranslate = status !== 'streaming' && src.trim() !== '' && effectiveProvider !== '' && effectiveModel !== ''
      var sourceLanguage = languageById(srcLang)
      var targetLanguage = languageById(tgtLang)

      function stop() {
        if (abortRef.current !== null) abortRef.current.abort()
      }

      function translate() {
        if (!canTranslate) return
        var controller = new AbortController()
        abortRef.current = controller
        setStatus('streaming')
        setOut('')
        setError('')
        setUsage(null)
        var payload = {
          text: src,
          sourceLanguage: srcLang,
          targetLanguage: tgtLang,
          sourceName: sourceLanguage === undefined ? '' : sourceLanguage.en,
          targetName: targetLanguage === undefined ? '' : targetLanguage.en,
          provider: effectiveProvider,
          model: effectiveModel,
        }
        if (effectiveEffort !== '') payload.reasoningEffort = effectiveEffort

        fetch(PREFIX + '/translate', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        }).then(function (res) {
          if (!res.ok) {
            return res.text().then(function (text) {
              var message = ''
              try {
                var data = JSON.parse(text)
                message = data && data.error ? String(data.error.message || data.error.code) : ''
              } catch {
                message = ''
              }
              throw new Error(message === '' ? 'HTTP ' + res.status : message)
            })
          }
          if (res.body === null) throw new Error('the Host returned no response body')
          var reader = res.body.getReader()
          var decoder = new TextDecoder()
          var buffer = ''
          var acc = ''
          var pump = function () {
            return reader.read().then(function (step) {
              if (step.done === true) {
                setStatus('idle')
                return undefined
              }
              buffer += decoder.decode(step.value, { stream: true })
              var index = buffer.indexOf('\n')
              while (index >= 0) {
                var line = buffer.slice(0, index).trim()
                buffer = buffer.slice(index + 1)
                if (line !== '') {
                  var event = null
                  try {
                    event = JSON.parse(line)
                  } catch {
                    event = null
                  }
                  if (event !== null && event.type === 'delta' && typeof event.text === 'string') {
                    acc += event.text
                    setOut(acc)
                  } else if (event !== null && event.type === 'usage') {
                    setUsage(event.usage)
                  } else if (event !== null && event.type === 'error') {
                    throw new Error(String(event.message || event.code || 'translation failed'))
                  }
                }
                index = buffer.indexOf('\n')
              }
              return pump()
            })
          }
          return pump()
        }).catch(function (cause) {
          if (cause !== null && cause !== undefined && cause.name === 'AbortError') {
            setStatus('idle')
            return
          }
          setError(String(cause !== null && cause !== undefined && cause.message !== undefined ? cause.message : cause))
          setStatus('idle')
        }).then(function () {
          abortRef.current = null
        })
      }

      function clearSource() {
        setSrc('')
        setOut('')
        setError('')
        setUsage(null)
      }

      function swapLanguages() {
        var nextSource = tgtLang
        var nextTarget = srcLang === AUTO.id ? tgtLang : srcLang
        setSrcLang(nextSource)
        setTgtLang(nextTarget)
        if (src.trim() !== '' && out.trim() !== '' && status !== 'streaming') {
          var previousSource = src
          setSrc(out)
          setOut(previousSource)
        }
      }

      function copyOutput() {
        if (out === '') return
        var mark = function () {
          setCopied(true)
          window.setTimeout(function () {
            setCopied(false)
          }, 1500)
        }
        try {
          Promise.resolve(navigator.clipboard.writeText(out)).then(mark).catch(mark)
        } catch {
          mark()
        }
      }

      var languageItems = [{ value: AUTO.id, label: AUTO.native, glyph: 'auto' }]
        .concat(LANGUAGES.map(function (language) {
          return {
            value: language.id,
            label: language.native,
            hint: languageHint(language, zhUi),
            flag: language.id,
          }
        }))
      var targetItems = LANGUAGES.map(function (language) {
        return {
          value: language.id,
          label: language.native,
          hint: languageHint(language, zhUi),
          flag: language.id,
        }
      })
      var modelSections = catalog.providers.map(function (entry) {
        return {
          label: providerLabel(entry, zhUi),
          items: entry.models.map(function (item) {
            return { value: entry.id + '::' + item.id, label: item.name, hint: modelHint(entry, item, zhUi) }
          }),
        }
      })
      var effortItems = efforts.list.map(function (item) {
        var text = effortText(item, zhUi)
        return { value: item.id, label: text.name, hint: text.description }
      })

      var toolbar = h('div', { className: 'dsh-tp-toolbar' }, [
        h('div', { key: 'langs', className: 'dsh-tp-group' }, [
          h(Menu, {
            key: 'src',
            value: srcLang,
            sections: [{ label: '', items: languageItems }],
            onChange: setSrcLang,
            title: t.source,
            width: 168,
            popWidth: 258,
          }),
          h('button', {
            key: 'swap',
            type: 'button',
            className: 'dsh-tp-btn dsh-tp-btn-icon',
            title: t.swap,
            'aria-label': t.swap,
            onClick: swapLanguages,
          }, h(IconSwap)),
          h(Menu, {
            key: 'tgt',
            value: tgtLang,
            sections: [{ label: '', items: targetItems }],
            onChange: setTgtLang,
            title: t.target,
            width: 168,
            popWidth: 258,
          }),
        ]),
        h('div', { key: 'sep', className: 'dsh-tp-sep' }),
        h('div', { key: 'models', className: 'dsh-tp-group' }, [
          catalog.loading
            ? h('span', { key: 'loading', className: 'dsh-tp-title' }, t.loadingModels)
            : (providerEntry !== null && providerEntry.models.length > 0
                ? h(Menu, {
                    key: 'model',
                    value: effectiveProvider + '::' + effectiveModel,
                    sections: modelSections,
                    onChange: function (value) {
                      var parts = String(value).split('::')
                      setProvider(parts[0])
                      setModel(parts[1])
                      setEffort('')
                    },
                    title: t.model,
                    width: 210,
                    popWidth: 320,
                  })
                : h('input', {
                    key: 'manual',
                    className: 'dsh-tp-input-small',
                    value: model,
                    placeholder: t.manualModel,
                    title: t.model,
                    'aria-label': t.model,
                    onChange: function (event) {
                      setModel(event.target.value)
                    },
                  })),
          catalog.error !== '' ? h('span', { key: 'err', className: 'dsh-tp-title', title: catalog.error }, t.modelsFailed) : null,
        ]),
        efforts.list.length > 0
          ? h('div', { key: 'efforts', className: 'dsh-tp-group' }, h(Menu, {
              value: effectiveEffort,
              sections: [{ label: '', items: effortItems }],
              onChange: setEffort,
              title: t.effort,
              width: 178,
              popWidth: 340,
              align: 'right',
            }))
          : null,
        h('div', { key: 'spacer', className: 'dsh-tp-spacer' }),
        status === 'streaming'
          ? h('button', { key: 'go', type: 'button', className: 'dsh-tp-btn dsh-tp-btn-stop', onClick: stop }, [h(IconStop, { key: 'i' }), h('span', { key: 't' }, t.stop)])
          : h('button', {
              key: 'go',
              type: 'button',
              className: 'dsh-tp-btn dsh-tp-btn-primary',
              title: t.translate + ' (' + t.translateHint + ')',
              disabled: !canTranslate,
              onClick: translate,
            }, [h(IconPlay, { key: 'i' }), h('span', { key: 't' }, t.translate)]),
      ])

      var sourcePane = h('section', { className: 'dsh-tp-pane', key: 'source' }, [
        h('header', { key: 'head', className: 'dsh-tp-head' }, [
          h('span', { key: 'title', className: 'dsh-tp-title' }, t.source),
          h('div', { key: 'actions', className: 'dsh-tp-actions' }, h('button', {
            type: 'button',
            className: 'dsh-tp-btn dsh-tp-btn-icon',
            title: t.clear,
            'aria-label': t.clear,
            disabled: src === '',
            onClick: clearSource,
          }, h(IconClear))),
        ]),
        h('textarea', {
          key: 'input',
          className: 'dsh-tp-input dsh-tp-scroll',
          value: src,
          placeholder: t.sourcePlaceholder,
          spellCheck: false,
          onChange: function (event) {
            setSrc(event.target.value)
          },
          onKeyDown: function (event) {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
              event.preventDefault()
              translate()
            }
          },
        }),
        h('footer', { key: 'foot', className: 'dsh-tp-foot' }, h('span', null, src.length + ' ' + t.chars)),
      ])

      var targetPane = h('section', { className: 'dsh-tp-pane', key: 'target' }, [
        h('header', { key: 'head', className: 'dsh-tp-head' }, [
          h('span', { key: 'title', className: 'dsh-tp-title' }, t.target),
          status === 'streaming' ? h('span', { key: 'dot', className: 'dsh-tp-dot', title: t.translate }) : null,
          providerEntry !== null
            ? h('span', { key: 'pill', className: 'dsh-tp-pill', title: effectiveProvider + ' / ' + effectiveModel }, (modelEntry !== null ? modelEntry.name : effectiveModel))
            : null,
          h('div', { key: 'actions', className: 'dsh-tp-actions' }, h('button', {
            type: 'button',
            className: 'dsh-tp-btn dsh-tp-btn-icon',
            title: copied ? t.copied : t.copy,
            'aria-label': copied ? t.copied : t.copy,
            disabled: out === '',
            onClick: copyOutput,
          }, copied ? h(IconCheck) : h(IconCopy))),
        ]),
        h('div', {
          key: 'output',
          ref: outputRef,
          className: 'dsh-tp-output dsh-tp-scroll',
          role: 'status',
          'aria-live': 'polite',
        }, out === ''
          ? h('span', { className: 'dsh-tp-empty' }, status === 'streaming' ? '…' : t.emptyTarget)
          : out),
        h('footer', { key: 'foot', className: 'dsh-tp-foot' }, [
          usage !== null && typeof usage.outputTokens === 'number'
            ? h('span', { key: 'usage' }, (usage.inputTokens || 0) + ' · ' + usage.outputTokens + ' ' + t.usage)
            : null,
          h('span', { key: 'count' }, out.length + ' ' + t.chars),
        ]),
      ])

      return h('div', { className: 'dsh-tp-root' }, [
        toolbar,
        error === ''
          ? null
          : h('div', { key: 'error', className: 'dsh-tp-error', role: 'alert' }, [
              h('span', { key: 'text', className: 'dsh-tp-error-text' }, t.error + '：' + error),
              h('button', {
                key: 'close',
                type: 'button',
                className: 'dsh-tp-btn dsh-tp-btn-icon',
                title: t.dismiss,
                'aria-label': t.dismiss,
                onClick: function () {
                  setError('')
                },
              }, h(IconClear)),
            ]),
        h('div', { key: 'panes', className: 'dsh-tp-panes' }, [sourcePane, targetPane]),
      ])
    }

    function TranslateGlyph(props) {
      var size = props !== null && props !== undefined && typeof props.size === 'number' ? props.size : 16
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'currentColor',
        'aria-hidden': true,
      }, h('path', {
        d: 'M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z',
      }))
    }

    function apply(ctx) {
      ensureStyles()
      var slots = null
      try {
        slots = ctx && ctx.slots ? ctx.slots : (typeof ctx.get === 'function' ? ctx.get('slots') : null)
      } catch {
        slots = null
      }
      if (slots === null || typeof slots.inject !== 'function') return

      var label = function () {
        return dict(resolveLocale(ctx)).panelLabel
      }

      // `inject` owns the contribution for as long as the slot is declared, so
      // the callback runs again whenever the layout remounts its declaration.
      var contribute = function (key, factory) {
        var run = function () {
          return slots.inject(key, factory)
        }
        if (typeof ctx.effect === 'function') {
          ctx.effect(run, 'dsh-paragraph-translate: ' + key)
          return
        }
        run()
      }

      contribute('sidebar.panellist', function () {
        return slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 55,
          label: label,
        }, function (props) {
          var size = props !== null && props !== undefined && typeof props.size === 'number' ? props.size : 16
          return h(TranslateGlyph, { size: size })
        })
      })

      contribute('main', function () {
        return slots.register({ name: 'main', key: PANEL_ID }, function (props) {
          return h(TranslatePanel, { ctx: ctx, ...props })
        })
      })
    }

    return {
      inject: ['slots'],
      apply: apply,
    }
  },
})
