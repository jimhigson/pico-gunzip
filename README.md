# pico-gunzip

Fills a niche by being the smallest (AFAIK) un-gzipper in pure js, coming in at under half a byte with brotli at maximum compression. Sacrifices speed and completeness for size, but is usually fast enough (for normal sized data) and good enough (if you trust the data you're uncompressing).

```sh
npm install @blockstacking/pico-gunzip
```

```ts
import gunzip from "@blockstacking/pico-gunzip";

const gzipped: Uint8Array = /* your compressed bytes */

const bytes = gunzip(new Uint8Array(gzipped)); // Uint8Array in, Uint8Array out
const text = new TextDecoder().decode(bytes);
```

## When to use it

Use it when you have a small gzipped asset that you trust, need it unpacked synchronously, and care about every byte of your bundle.

Otherwise there is probably something better:

- **You can wait for a promise:** [`DecompressionStream`](https://developer.mozilla.org/en-US/docs/Web/API/DecompressionStream) is built into browsers.
- **You only run in Node:** use `gunzipSync` from `node:zlib`.
- **The input is large or untrusted:** use [`fflate`](https://github.com/101arrowz/fflate), which is about ten times faster.

## Limits

- It does not verify the CRC, so corrupted input can return wrong bytes. Compressed data that is cut short does throw.
- It only decompresses the first member of a multi-member file, and ignores the rest.
- Output size is not limited, so a small malicious file can use up all your memory.
- Output is built in an ordinary array first, which takes several times the memory of the result.

## Size comparison

Each library bundled with esbuild, importing only what is needed to gunzip synchronously, then compressed with Brotli at quality 11:

|                             | Minified  | Brotli    |
| --------------------------- | --------- | --------- |
| **pico-gunzip**             | **832 B** | **496 B** |
| @kuake/tiny-inflate 2.0.1 † | 3,198 B   | 1,256 B   |
| tiny-inflate 1.0.3 †        | 3,752 B   | 1,508 B   |
| @indutny/inflate 1.0.5 †    | 5,681 B   | 1,855 B   |
| fflate 0.8.4                | 4,197 B   | 1,963 B   |
| pako 3.0.3                  | 30,616 B  | 9,230 B   |

† Handles raw deflate only, so this includes a small wrapper to read the gzip header and allocate the output.

## How it is made

`src/index.js` is the (not very) readable source. The published `dist/index.js` is generated from `tools/template.txt`, which marks every identifier that can be renamed and every piece of syntax that has an equivalent. `npm run golf -- 300` searches those combinations for 300 seconds, scoring each by its real Brotli size, and overwrites `dist/index.js` only if it finds something smaller that still works.

The tests run against both versions, so a change to the algorithm has to be made in both `src/index.js` and `tools/template.txt`. To force a new build after changing the template, delete `dist/index.js` first.

## Licence

MIT
