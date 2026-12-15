// Host half of dsh-paragraph-translate (文段翻译).
//
// Owns the model catalog and the streaming translation call. Every model
// request runs here through `ctx.llm`, so the browser half never sees adapter
// configuration or credentials; it only talks to the three routes below.

import { Buffer } from 'node:buffer'

export const name = 'dsh-paragraph-translate'

const PREFIX = '/plugins/dsh-paragraph-translate'
const MAX_BODY_BYTES = 256 * 1024
const MAX_TEXT_CHARS = 40000
const MAX_OUTPUT_TOKENS = 8192
const CATALOG_TTL_MS = 5 * 60 * 1000

const NDJSON_HEADERS = {
  'content-type': 'application/x-ndjson; charset=utf-8',
  'cache-control': 'no-store, no-transform',
  'x-content-type-options': 'nosniff',
  'x-accel-buffering': 'no',
}

const SYSTEM_RULES = [
  'You are a professional translation engine.',
  'Translate the text the user sends into the requested target language.',
  '',
  'Rules:',
  '1. Output only the translation: no preface, no explanation, no quotes, and no restating of the source.',
  '2. Preserve the source structure exactly: line breaks, blank lines, paragraphs, Markdown, list bullets, numbering, tables, code, URLs, numbers and version strings.',
  '3. Keep proper nouns, product names, file paths, identifiers, variables and placeholders unchanged unless the target language has a standard localized form.',
  '4. Match the source register and domain terminology; render software, game and changelog wording the way native players and developers write it.',
  '5. Never add information that is not in the source, never merge or split units the source keeps separate, and never translate example commands.',
  '6. If the source is already in the target language, or holds nothing translatable, return it unchanged.',
]

let catalogCache = { at: 0, value: null }

function writeJson(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'referrer-policy': 'no-referrer',
    'x-content-type-options': 'nosniff',
  })
  res.end(payload)
}

function fail(code, message) {
  return { error: { code, message: message === undefined ? code : message } }
}

/** Same-origin only: the panel page is served by this same Host. */
function sameOrigin(req) {
  const origin = req.headers === undefined ? undefined : req.headers.origin
  if (typeof origin !== 'string' || origin === '') return true
  try {
    return new URL(origin).host === req.headers.host
  } catch {
    return false
  }
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) return undefined
    chunks.push(chunk)
  }
  if (size === 0) return {}
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return undefined
  }
}

/** One human-readable line for a provider failure or thrown value. */
function reasonOf(value) {
  if (value === undefined || value === null) return 'unknown failure'
  if (typeof value === 'string') return value
  const failure = value.failure === undefined ? value : value.failure
  const parts = []
  if (typeof failure.code === 'string') parts.push(failure.code)
  if (typeof failure.message === 'string' && failure.message !== '') parts.push(failure.message)
  if (parts.length > 0) return parts.join(': ')
  if (typeof value.message === 'string' && value.message !== '') return value.message
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

function cleanName(value) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 80)
}

function buildSystem(sourceName, targetName) {
  const language = targetName === '' ? 'the language named in the request' : targetName
  const head = [`Target language: ${language}.`]
  head.push(sourceName === '' ? 'Detect the source language yourself.' : `Source language: ${sourceName}.`)
  return `${head.join(' ')}\n\n${SYSTEM_RULES.join('\n')}`
}

async function loadCatalog(llm) {
  const now = Date.now()
  if (catalogCache.value !== null && now - catalogCache.at < CATALOG_TTL_MS) return catalogCache.value
  const providers = []
  for (const info of llm.listProviders()) {
    let models = []
    try {
      models = await llm.listModels(info.id)
    } catch {
      models = []
    }
    providers.push({
      id: info.id,
      name: typeof info.name === 'string' && info.name !== '' ? info.name : info.id,
      models: (Array.isArray(models) ? models : []).map(model => ({
        id: model.id,
        name: typeof model.name === 'string' && model.name !== '' ? model.name : model.id,
        description: typeof model.description === 'string' ? model.description : '',
      })),
    })
  }
  const value = { providers, fetchedAt: now }
  catalogCache = { at: now, value }
  return value
}

function buildRoutes(getLlm) {
  return [
    {
      kind: 'exact',
      path: `${PREFIX}/models`,
      handler: async (req, res) => {
        if (!sameOrigin(req)) return writeJson(res, 403, fail('forbidden', 'cross-origin request'))
        if (req.method !== 'GET') return writeJson(res, 405, fail('method-not-allowed'))
        let llm
        try {
          llm = getLlm()
        } catch {
          llm = undefined
        }
        if (llm === undefined || llm === null) {
          return writeJson(res, 503, fail('llm-unavailable', 'the Host LLM service is not mounted'))
        }
        try {
          const catalog = await loadCatalog(llm)
          writeJson(res, 200, catalog)
        } catch (error) {
          writeJson(res, 500, fail('catalog-failed', reasonOf(error)))
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/efforts`,
      handler: async (req, res) => {
        if (!sameOrigin(req)) return writeJson(res, 403, fail('forbidden', 'cross-origin request'))
        if (req.method !== 'GET') return writeJson(res, 405, fail('method-not-allowed'))
        let llm
        try {
          llm = getLlm()
        } catch {
          llm = undefined
        }
        if (llm === undefined || llm === null) {
          return writeJson(res, 503, fail('llm-unavailable', 'the Host LLM service is not mounted'))
        }
        const url = new URL(req.url === undefined ? '/' : req.url, 'http://dsh.local')
        const provider = cleanName(url.searchParams.get('provider') ?? '')
        const model = cleanName(url.searchParams.get('model') ?? '')
        if (provider === '' || model === '') return writeJson(res, 400, fail('missing-route', 'provider and model are required'))
        try {
          const info = await llm.resolveModelInfo(provider, model)
          const reasoning = info === undefined || info === null ? undefined : info.reasoning
          const rawEfforts = reasoning === undefined || reasoning === null ? undefined : reasoning.efforts
          const efforts = Array.isArray(rawEfforts)
            ? rawEfforts.map(effort => ({
                id: effort.id,
                name: typeof effort.name === 'string' && effort.name !== '' ? effort.name : effort.id,
                description: typeof effort.description === 'string' ? effort.description : '',
              }))
            : []
          const defaultEffort = reasoning !== undefined && reasoning !== null && typeof reasoning.defaultEffort === 'string'
            ? reasoning.defaultEffort
            : ''
          writeJson(res, 200, { efforts, defaultEffort })
        } catch (error) {
          // A model without declared reasoning efforts is a normal outcome, not an error page.
          writeJson(res, 200, { efforts: [], defaultEffort: '', warning: reasonOf(error) })
        }
      },
    },
    {
      kind: 'exact',
      path: `${PREFIX}/translate`,
      handler: async (req, res) => {
        if (!sameOrigin(req)) return writeJson(res, 403, fail('forbidden', 'cross-origin request'))
        if (req.method !== 'POST') return writeJson(res, 405, fail('method-not-allowed'))
        let llm
        try {
          llm = getLlm()
        } catch {
          llm = undefined
        }
        if (llm === undefined || llm === null) {
          return writeJson(res, 503, fail('llm-unavailable', 'the Host LLM service is not mounted'))
        }

        const body = await readJsonBody(req)
        if (body === undefined) return writeJson(res, 400, fail('malformed-body', 'request body is not valid JSON'))
        const text = typeof body.text === 'string' ? body.text : ''
        const provider = cleanName(body.provider)
        const model = cleanName(body.model)
        const reasoningEffort = typeof body.reasoningEffort === 'string' ? cleanName(body.reasoningEffort) : ''
        const sourceName = cleanName(body.sourceName)
        const targetName = cleanName(body.targetName)
        if (text.trim() === '') return writeJson(res, 400, fail('empty-text', 'the source text is empty'))
        if (text.length > MAX_TEXT_CHARS) {
          return writeJson(res, 413, fail('text-too-long', `the source text exceeds ${MAX_TEXT_CHARS} characters`))
        }
        if (provider === '' || model === '') return writeJson(res, 400, fail('missing-route', 'provider and model are required'))

        const controller = new AbortController()
        const abort = () => {
          controller.abort()
        }
        req.on('close', abort)
        res.on('close', abort)

        let started = false
        const emit = event => {
          if (res.writableEnded === true) return
          if (!started) {
            res.writeHead(200, NDJSON_HEADERS)
            started = true
          }
          res.write(`${JSON.stringify(event)}\n`)
        }
        const finish = () => {
          if (res.writableEnded === true) return
          try {
            res.end()
          } catch {
            /* the client already hung up */
          }
        }

        const options = {
          provider,
          model,
          messages: [{ role: 'user', content: [{ type: 'text', text }] }],
          system: buildSystem(sourceName, targetName),
          temperature: 0.2,
          maxTokens: MAX_OUTPUT_TOKENS,
          signal: controller.signal,
        }
        if (reasoningEffort !== '') options.reasoningEffort = reasoningEffort

        let failed = false
        try {
          for await (const chunk of llm.stream(options)) {
            if (chunk !== null && chunk !== undefined && chunk.type === 'text-delta') {
              if (typeof chunk.text === 'string' && chunk.text !== '') emit({ type: 'delta', text: chunk.text })
            } else if (chunk !== null && chunk !== undefined && chunk.type === 'usage') {
              emit({ type: 'usage', usage: chunk.usage })
            } else if (chunk !== null && chunk !== undefined && chunk.type === 'finish') {
              if (chunk.kind === 'error') {
                failed = true
                emit({ type: 'error', code: reasonCode(chunk.failure), message: reasonOf(chunk.failure) })
              } else if (chunk.kind === 'aborted') {
                failed = true
                emit({ type: 'error', code: 'aborted', message: 'translation stopped' })
              } else {
                emit({ type: 'done' })
              }
            }
          }
          if (!failed && !started) {
            emit({ type: 'error', code: 'empty-result', message: 'the provider returned no text' })
          }
        } catch (error) {
          if (!controller.signal.aborted) {
            emit({ type: 'error', code: reasonCode(error), message: reasonOf(error) })
          }
        } finally {
          finish()
          req.off('close', abort)
          res.off('close', abort)
        }
      },
    },
  ]
}

function reasonCode(value) {
  if (value !== null && typeof value === 'object' && typeof value.code === 'string' && value.code !== '') return value.code
  return 'llm-failure'
}

/**
 * Register the translation routes. The llm and webServer services are resolved
 * lazily so the Host half mounts on hosts that lack either one.
 * @param ctx - Host plugin context.
 */
export function apply(ctx) {
  ctx.inject(['llm', 'webServer'], sctx => {
    const getLlm = () => sctx.get('llm')
    const getServer = () => sctx.get('webServer')
    for (const route of buildRoutes(getLlm)) {
      sctx.effect(() => {
        catalogCache = { at: 0, value: null }
        return getServer().register(route)
      }, `dsh-paragraph-translate: ${route.path}`)
    }
  })
}
