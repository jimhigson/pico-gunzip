import test from 'node:test'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { constants, deflateRawSync, gzipSync } from 'node:zlib'
import published from '@blockstacking/pico-gunzip'
import readable from '../src/index.js'
import { brotliSize } from '../tools/size.js'

const versions = { published, readable }
const text = readFileSync(new URL('../tools/golf.js', import.meta.url))
const gzip = (data, options) => new Uint8Array(gzipSync(data, options))
const same = (actual, expected) => assert.ok(Buffer.from(actual).equals(expected), 'output differs')

const inputs = {
  empty: Buffer.alloc(0),
  'one byte': Buffer.from('x'),
  text,
  'long run': Buffer.alloc(300_000, 'a'),
  incompressible: randomBytes(70_000),
  // Repeats 32 KB apart, the furthest a match can reach
  'far matches': (block => Buffer.concat([block, block, block]))(randomBytes(32_768)),
  ...Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`skewed ${i}`,
    Buffer.from(Array.from({ length: i * 117 }, () => Math.random() * Math.random() * (i + 1) * 6))])),
}
const encodings = {
  stored: { level: 0 }, fast: { level: 1 }, best: { level: 9 },
  'fixed codes': { strategy: constants.Z_FIXED }, 'huffman only': { strategy: constants.Z_HUFFMAN_ONLY },
}

for (const [name, gunzip] of Object.entries(versions)) {
  test(`${name}: round trips`, () => {
    for (const data of Object.values(inputs))
      for (const options of Object.values(encodings)) same(gunzip(gzip(data, options)), data)
  })

  test(`${name}: every combination of optional header fields`, () => {
    const body = deflateRawSync(text), trailer = gzipSync(text).subarray(-8)
    for (let flags = 0; flags < 32; flags++) {
      const header = [31, 139, 8, flags, 0, 0, 0, 0, 0, 255]
      if (flags & 4) header.push(6, 0, 66, 67, 2, 0, 1, 2)
      if (flags & 8) header.push(...Buffer.from('name.txt\0'))
      if (flags & 16) header.push(...Buffer.from('a comment\0'))
      if (flags & 2) header.push(12, 34)
      same(gunzip(new Uint8Array([...header, ...body, ...trailer])), text)
    }
  })

  test(`${name}: accepts a view into a larger buffer`, () => {
    const gz = gzip(text), larger = new Uint8Array(gz.length + 20).fill(255)
    larger.set(gz, 7)
    same(gunzip(larger.subarray(7, 7 + gz.length)), text)
  })

  test(`${name}: throws, rather than hangs, when compressed data is cut short`, () => {
    for (const options of Object.values(encodings)) {
      const gz = gzip(text.subarray(0, 2000), options)
      for (let length = 0; length < gz.length - 8; length += 3)
        assert.throws(() => gunzip(gz.subarray(0, length)))
    }
  })
}

test('stays small', () => {
  const size = brotliSize(readFileSync(new URL('../dist/index.js', import.meta.url)))
  assert.ok(size <= 496, `${size} B`)
})
