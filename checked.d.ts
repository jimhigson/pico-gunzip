/**
 * Synchronously decompress a single-member gzip file, verifying its header, CRC-32 and length.
 *
 * Throws if any of them is wrong.
 */
export default function gunzip(input: Uint8Array): Uint8Array
