// Offline contract test for the dsh-paragraph-translate Host half.
// Boots the exported apply() against a fake Cordis context and exercises the
// three registered routes with fake IncomingMessage / ServerResponse objects.

import { EventEmitter } from 'node:events'

const mod = await import('../lib/index.js')

const routes = []
const llm = {
  listProviders() {
    // The real service is synchronous (LlmProviderInfo[]), per dsh-llm types.ts.
    return [
      { id: 'deepseek-official', name: 'DeepSeek' },
      { id: 'broken', name: 'Broken provider' },
    ]
  },
  async listModels(provider) {
    if (provider === 'broken') throw new Error('credential missing')
    return [
      { provider, id: 'deepseek-v4', name: 'DeepSeek V4', description: 'default' },
      { provider, id: 'deepseek-v4-flash', name: 'DeepSeek V4 Flash' },
    ]
  },
  async resolveModelInfo(provider, model) {
    if (model === 'deepseek-v4') {
      return { reasoning: { efforts: [{ id: 'high', name: 'High' }, { id: 'low', name: 'Low' }], defaultEffort: 'high' } }
    }
    return {}
  },
  async *stream(options) {
    if (options.model === 'broken-model') {
      yield { type: 'finish', kind: 'error', failure: { code: 'AUTH', message: 'bad key' } }
      return
    }
    yield { type: 'text-delta', index: 0, text: '你好' }
    yield { type: 'text-delta', index: 0, text: '，世界' }
    yield { type: 'usage', usage: { inputTokens: 12, outputTokens: 4 } }
    yield { type: 'finish', kind: 'stop' }
  },
}

const ctx = {
  inject(deps, callback) {
    const scope = {
      get(key) {
        if (key === 'llm') return llm
        if (key === 'webServer') {
          return {
            register(route) {
              routes.push(route)
              return () => {}
            },
          }
        }
        throw new Error('unknown service ' + key)
      },
      effect(fn) {
        fn()
      },
    }
    callback(scope)
  },
}

await mod.apply(ctx)

console.log('routes:', routes.map((route) => route.kind + ' ' + route.path).join(', '))

function fakeRequest({ path = '/', method = 'GET', headers = {}, body = '' }) {
  const emitter = new EventEmitter()
  emitter.method = method
  emitter.url = path
  emitter.headers = headers
  emitter[Symbol.asyncIterator] = async function* iterate() {
    if (body !== '') yield Buffer.from(body, 'utf8')
  }
  return emitter
}

function fakeResponse() {
  const emitter = new EventEmitter()
  const state = { status: 0, headers: null, chunks: [] }
  emitter.writeHead = (status, headers) => {
    state.status = status
    state.headers = headers
  }
  emitter.write = (chunk) => {
    state.chunks.push(String(chunk))
    return true
  }
  emitter.end = (chunk) => {
    if (chunk !== undefined) state.chunks.push(String(chunk))
    emitter.finished = true
  }
  emitter.state = state
  return emitter
}

async function call(route, options) {
  const res = fakeResponse()
  await route.handler(fakeRequest(options), res)
  return { status: res.state.status, headers: res.state.headers, body: res.state.chunks.join('') }
}

const byPath = (path) => routes.find((route) => route.path === path)

const models = await call(byPath('/plugins/dsh-paragraph-translate/models'), {})

console.log('\n[models]', models.status, models.body)

const efforts = await call(byPath('/plugins/dsh-paragraph-translate/efforts'), {
  path: '/plugins/dsh-paragraph-translate/efforts?provider=deepseek-official&model=deepseek-v4',
})

console.log('\n[efforts]', efforts.status, efforts.body)

const plain = await call(byPath('/plugins/dsh-paragraph-translate/efforts'), {
  path: '/plugins/dsh-paragraph-translate/efforts?provider=deepseek-official&model=deepseek-v4-flash',
})

console.log('\n[efforts:no-reasoning]', plain.status, plain.body)

const translated = await call(byPath('/plugins/dsh-paragraph-translate/translate'), {
  method: 'POST',
  path: '/plugins/dsh-paragraph-translate/translate',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    text: 'Hello world',
    sourceLanguage: 'en',
    targetLanguage: 'zh-CN',
    provider: 'deepseek-official',
    model: 'deepseek-v4',
    reasoningEffort: 'high',
  }),
})

console.log('\n[translate]', translated.status, translated.headers)
console.log(translated.body.trimEnd())

const rejected = await call(byPath('/plugins/dsh-paragraph-translate/translate'), {
  method: 'POST',
  path: '/plugins/dsh-paragraph-translate/translate',
  headers: { 'content-type': 'application/json', origin: 'http://evil.example' },
  body: JSON.stringify({ text: 'Hello', targetLanguage: 'zh-CN', provider: 'p', model: 'm' }),
})

console.log('\n[cross-origin]', rejected.status, rejected.body)

const empty = await call(byPath('/plugins/dsh-paragraph-translate/translate'), {
  method: 'POST',
  path: '/plugins/dsh-paragraph-translate/translate',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ text: '   ', targetLanguage: 'zh-CN', provider: 'p', model: 'm' }),
})

console.log('\n[empty-text]', empty.status, empty.body)

const bad = await call(byPath('/plugins/dsh-paragraph-translate/translate'), {
  method: 'POST',
  path: '/plugins/dsh-paragraph-translate/translate',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ text: 'x', targetLanguage: 'zh-CN', provider: 'deepseek-official', model: 'broken-model' }),
})

console.log('\n[stream-error]', bad.status, bad.body)
