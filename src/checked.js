import gunzip from './index.js'

export default function (input) {
  const { length } = input
  if (length < 18 || input[0] !== 31 || input[1] !== 139 || input[2] !== 8) throw Error('not gzip')
  const output = gunzip(input)
  let crc = -1
  for (const byte of output) {
    crc ^= byte
    for (let i = 8; i--;) crc = crc >>> 1 ^ (crc & 1 && 0xedb88320)
  }
  const trailer = new DataView(input.buffer, input.byteOffset + length - 8)
  if (trailer.getInt32(0, true) !== ~crc || trailer.getUint32(4, true) !== output.length) throw Error('corrupt gzip')
  return output
}
