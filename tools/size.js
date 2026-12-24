import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

export const brotliSize = code =>
  brotliCompressSync(code, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  for (const file of ['index', 'checked']) {
    const code = readFileSync(new URL(`../dist/${file}.js`, import.meta.url))
    console.log(`${file}: ${code.length} B minified, ${gzipSync(code, { level: 9 }).length} B gzip, ${brotliSize(code)} B brotli`)
  }
