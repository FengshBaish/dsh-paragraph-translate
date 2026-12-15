// Smoke test for the client half: evaluate the module, register both slots
// against a fake Cordis context, then deep-render the panel with a stub React.
// A second pass forces every Menu open so the popover body is exercised too.
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SOURCE = new URL('../lib/client.js', import.meta.url)
const SOURCE_PATH = fileURLToPath(SOURCE)
const SOURCE_TEXT = readFileSync(SOURCE_PATH, 'utf8')

const appended = []
const document_ = {
  head: { appendChild: node => appended.push(node) },
  body: { appendChild: node => appended.push(node) },
  createElement: tag => ({ tag, setAttribute() {}, appendChild() {}, style: {}, dataset: {} }),
  querySelector: () => null,
  getElementById: () => null,
  addEventListener() {},
  removeEventListener() {},
}
globalThis.document = document_
globalThis.localStorage = {
  store: new Map(),
  getItem(k) {
    return this.store.has(k) ? this.store.get(k) : null
  },
  setItem(k, v) {
    this.store.set(k, String(v))
  },
  removeItem(k) {
    this.store.delete(k)
  },
}
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { language: 'zh-CN', languages: ['zh-CN'] },
})
globalThis.fetch = () => Promise.reject(new Error('network disabled in the smoke test'))

function makeReact({ openMenus }) {
  const React = {
    createElement(type, props, ...children) {
      return { type, props: props ?? {}, children }
    },
    Fragment: 'Fragment',
    useState(initial) {
      // The menu keeps its open flag in the first useState slot; force that one
      // to `true` in the second pass so its popover body renders.
      const value = openMenus && typeof initial === 'boolean' ? true : typeof initial === 'function' ? initial() : initial
      return [value, () => {}]
    },
    useEffect: () => {},
    useMemo: fn => fn(),
    useRef: v => ({ current: v }),
    useCallback: fn => fn,
    useLayoutEffect: () => {},
    createContext: v => ({ Provider: 'Provider', Consumer: 'Consumer', value: v }),
    useContext: c => c?.value,
    memo: x => x,
  }
  return React
}

function deepRender(node, depth, budget, texts) {
  if (budget.left <= 0) throw new Error('render budget exhausted — possible render loop')
  if (depth > 80) throw new Error('component nesting too deep at depth ' + depth)
  if (node === null || node === undefined || typeof node === 'boolean') return 0
  if (typeof node === 'string' || typeof node === 'number') {
    if (texts !== undefined) texts.push(String(node))
    return 1
  }
  if (Array.isArray(node)) {
    let total = 0
    for (const item of node) total += deepRender(item, depth, budget, texts)
    return total
  }
  if (typeof node !== 'object') return 0
  budget.left -= 1
  if (typeof node.type === 'function') return 1 + deepRender(node.type(node.props ?? {}), depth + 1, budget, texts)
  let total = 1
  total += deepRender(node.children, depth + 1, budget, texts)
  if (node.props !== null && typeof node.props === 'object') total += deepRender(node.props.children, depth + 1, budget, texts)
  return total
}

async function runPass(label, { openMenus }) {
  let captured = null
  globalThis.window = { __ModuleLoader__: { load(config) { captured = config } } }
  if (!SOURCE_TEXT.includes('__ModuleLoader__')) throw new Error('module wrapper missing')

  await import(pathToFileURL(SOURCE_PATH).href + '?pass=' + encodeURIComponent(label))

  if (captured === null) throw new Error('the module never called __ModuleLoader__.load')
  const React = makeReact({ openMenus })
  const stubs = {
    react: React,
    'react/jsx-runtime': { jsx: (t, p) => React.createElement(t, p), jsxs: (t, p) => React.createElement(t, p), Fragment: 'Fragment' },
    'react-dom': { createPortal: x => x },
  }

  const registered = []
  const injected = []
  const fakeSlots = {
    inject(key, cb) {
      injected.push(key)
      return cb()
    },
    register(options, component) {
      if (typeof options !== 'object' || options === null) throw new Error('register() wants an options object first')
      if (!options.name) throw new Error('register() options lack name')
      if (typeof component !== 'function') throw new Error('register() wants a component second')
      registered.push({ name: options.name, id: options.id, key: options.key, order: options.order, component })
      return () => {}
    },
  }
  const fakeCtx = {
    get: name => (name === 'slots' ? fakeSlots : undefined),
    slots: fakeSlots,
    effect: fn => fn(),
    inject: (names, fn) => fn(),
    remote: { $mount() {} },
    logger: { info() {}, warn() {}, error() {} },
    on() {},
  }

  const mod = captured.factory(name => {
    if (name in stubs) return stubs[name]
    throw new Error('unexpected require(' + JSON.stringify(name) + ')')
  })
  if (typeof mod.apply !== 'function') throw new Error('module lacks apply()')
  mod.apply(fakeCtx)

  const seats = registered.map(r => r.name)
  for (const want of ['sidebar.panellist', 'main']) {
    if (!seats.includes(want)) throw new Error('missing registration for ' + want)
  }
  const main = registered.find(r => r.name === 'main')
  const rail = registered.find(r => r.name === 'sidebar.panellist')
  if (main.key !== 'dsh-paragraph-translate' || rail.id !== main.key) throw new Error('rail id must equal the main key')

  let nodes = 0
  const texts = []
  for (const entry of registered) nodes += deepRender(entry.component({ size: 16 }), 0, { left: 40000 }, texts)

  console.log(`${label}: slots=${injected.join(',')} registered=${seats.join(',')} renderedNodes=${nodes}`)
  return { nodes, registered, texts }
}

const closed = await runPass('closed', { openMenus: false })
const open = await runPass('open-menus', { openMenus: true })
if (open.nodes <= closed.nodes) throw new Error('forcing the menus open should expand more nodes')
// A Chinese interface must show Chinese language descriptions and keep the
// English ones out of the menus.
for (const want of ['英语', '中文（简体）', '乌克兰语']) {
  if (!open.texts.includes(want)) throw new Error('language menu is missing ' + want)
}
for (const unwanted of ['Simplified Chinese', 'Ukrainian', 'Japanese']) {
  if (open.texts.includes(unwanted)) throw new Error('language menu still shows ' + unwanted)
}
console.log('style nodes appended:', appended.length, '| flags embedded:', (SOURCE_TEXT.match(/data:image\/svg\+xml/g) || []).length)
console.log('OK')
