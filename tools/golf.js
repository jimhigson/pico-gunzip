// Searches for the smallest Brotli'd form of the decoder.
//
//   node tools/golf.js [seconds=60]
//
// template.txt is the decoder with two kinds of freedom:
//   @x       an identifier that may be renamed
//   «a|b|c»  interchangeable pieces of syntax (a literal || is not a separator)
// Simulated annealing picks names and syntax, scored by real Brotli size.
// dist/index.js is only overwritten by something smaller that still decodes correctly.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { brotliSize } from './size.js'

const target = new URL('../dist/index.js', import.meta.url)
const template = readFileSync(new URL('template.txt', import.meta.url), 'utf8').trim()
const seconds = Number(process.argv[2] ?? 60)
const STEPS = 20000

const splitAlternatives = s => {
  const alternatives = ['']
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '|' && s[i + 1] === '|') { alternatives[alternatives.length - 1] += '||'; i++ }
    else if (s[i] === '|') alternatives.push('')
    else alternatives[alternatives.length - 1] += s[i]
  }
  return alternatives
}
const parts = template.split(/(«[^»]*»)/).map(p => p[0] === '«' ? splitAlternatives(p.slice(1, -1)) : p)
const arities = parts.filter(Array.isArray).map(p => p.length)
const ids = [...new Set(template.match(/@\w/g))]

// Parameters of the inner arrow functions only clash with names visible in their own body,
// so they may shadow anything else. Every other name must be unique.
const inner = {
  '@1': ['@b', '@p', '@B', '@S', '@n'],
  '@2': ['@3', '@S', '@B'], '@3': ['@2', '@S', '@B'],
  '@c': ['@d', '@B'], '@d': ['@c', '@B'],
}
const builder = ['@4', '@5', '@6', '@7', '@8', '@9']
for (const id of builder) inner[id] = ['@D', ...builder.filter(other => other !== id)]
const outer = ids.filter(id => !inner[id])
const clashes = Object.fromEntries(ids.map(id => [id, new Set(inner[id] ?? outer.filter(o => o !== id))]))
for (const id in inner) for (const other of inner[id]) clashes[other].add(id)

const render = (names, choices) => {
  let i = 0
  return parts.map(p => Array.isArray(p) ? p[choices[i++]] : p).join('').replace(/@\w/g, id => names[id])
}

const samples = [
  Buffer.from(template), Buffer.from('hello hello hello'), Buffer.alloc(0),
  Buffer.from(Array.from({ length: 3000 }, (_, i) => i * i % 251)),
].flatMap(data => [{ level: 0 }, { level: 9 }, { strategy: 4 }].map(o => [data, new Uint8Array(gzipSync(data, o))]))
const isValid = code => {
  try {
    const gunzip = (0, eval)(`(${code.replace('export default ', '')})`)
    return samples.every(([data, gz]) => data.equals(gunzip(gz)))
  } catch { return false }
}

const random = n => Math.random() * n | 0
const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_$'
const hasClash = names => ids.some(id => [...clashes[id]].some(other => names[id] === names[other]))

let best = Infinity
try { best = brotliSize(readFileSync(target)) } catch {}
console.log(`starting from ${best} B`)
const deadline = Date.now() + seconds * 1000

while (Date.now() < deadline) {
  let names = {}
  for (const id of ids) do names[id] = alphabet[random(alphabet.length)]
    while ([...clashes[id]].some(other => names[other] === names[id]))
  let choices = arities.map(random)
  let current = brotliSize(render(names, choices))

  for (let step = 0; step < STEPS && Date.now() < deadline; step++) {
    const nextNames = { ...names }, nextChoices = [...choices]
    if (Math.random() < 0.2) {
      const i = random(arities.length)
      nextChoices[i] = random(arities[i])
    } else {
      const id = ids[random(ids.length)], old = names[id]
      const name = Math.random() < 0.6 ? names[ids[random(ids.length)]] : alphabet[random(alphabet.length)]
      nextNames[id] = name
      for (const other of clashes[id]) if (nextNames[other] === name) nextNames[other] = old
      if (hasClash(nextNames)) continue
    }
    const code = render(nextNames, nextChoices), size = brotliSize(code)
    if (size < best && !isValid(code)) continue
    const temperature = 3 * (1 - step / STEPS) + 0.05
    if (size <= current || Math.random() < Math.exp((current - size) / temperature)) {
      names = nextNames; choices = nextChoices; current = size
    }
    if (size < best) {
      best = size
      writeFileSync(target, code)
      console.log(`${best} B`)
    }
  }
}
console.log(`best: ${best} B`)
