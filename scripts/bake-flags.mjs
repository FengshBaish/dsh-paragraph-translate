// Turn the downloaded flag SVGs into compact data URIs and splice a FLAG_DATA
// table into lib/client.js between the @flags markers.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const here = import.meta.dirname
const flagsDir = join(here, '..', 'assets', 'flags')
const clientFile = join(here, '..', 'lib', 'client.js')

const START = '/* @flags:start */'
const END = '/* @flags:end */'

function minify(svg) {
  return svg
    .replace(/<\?xml[^>]*\?>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/g, '')
    .replace(/<title[\s\S]*?<\/title>/g, '')
    .replace(/<desc[\s\S]*?<\/desc>/g, '')
    // Keep `id` and `xmlns:xlink`: several flag-icons sources paint stars,
    // crescents and the bauhinia through `<use xlink:href="#...">`, which
    // resolves against those ids inside each data-URI document.
    .replace(/\s(?:class|version|baseProfile|data-name)="[^"]*"/g, '')
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .replace(/(\d)\.(\d{3,})/g, (_, a, b) => String(Math.round(Number(`${a}.${b}`) * 100) / 100))
    .replace(/#([0-9a-fA-F]{6})(?![0-9a-fA-F])/g, (m) => m.toLowerCase())
    .trim()
}

function dataUri(svg) {
  const encoded = encodeURIComponent(svg)
    .replace(/%20/g, ' ')
    .replace(/%2F/g, '/')
    .replace(/%3A/g, ':')
    .replace(/%2C/g, ',')
    .replace(/%3B/g, ';')
    .replace(/%2D/g, '-')
    .replace(/%2E/g, '.')
    .replace(/%5B/g, '[')
    .replace(/%5D/g, ']')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')')
  return `data:image/svg+xml;charset=utf8,${encoded}`
}

const table = []
let raw = 0
let baked = 0
for (const file of readdirSync(flagsDir).filter(name => name.endsWith('.svg')).sort()) {
  const lang = file.slice(0, -4)
  const source = readFileSync(join(flagsDir, file), 'utf8')
  const svg = minify(source)
  const uri = dataUri(svg)
  raw += source.length
  baked += uri.length
  table.push(`      ${JSON.stringify(lang)}: ${JSON.stringify(uri)},`)
  console.log(`${lang.padEnd(6)} svg ${String(source.length).padStart(6)} -> uri ${String(uri.length).padStart(6)}`)
}

const block = [
  START,
  '    // Rectangular flag artwork (flag-icons, MIT), minified into inline data URIs so',
  '    // the panel renders the same flags offline and on every DSH theme.',
  '    var FLAG_DATA = {',
  ...table,
  '    }',
  END,
].join('\n')

const client = readFileSync(clientFile, 'utf8')
const startAt = client.indexOf(START)
const endAt = client.indexOf(END)
if (startAt === -1 || endAt === -1) {
  // No markers yet: insert the block right after the LANGUAGES array.
  const anchor = '    var UI = {'
  const at = client.indexOf(anchor)
  if (at === -1) throw new Error('cannot find the insertion anchor')
  writeFileSync(clientFile, client.slice(0, at) + block + '\n\n' + client.slice(at))
} else {
  writeFileSync(clientFile, client.slice(0, startAt) + block + client.slice(endAt + END.length))
}

console.log(`\nraw ${raw} bytes -> embedded ${baked} bytes (${Math.round((baked / raw) * 100)}%)`)
