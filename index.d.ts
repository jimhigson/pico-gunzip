/**
 * Synchronously decompress a single-member gzip file.
 *
 * Throws if the compressed data is cut short. Does not verify the CRC, so corrupted input
 * can return wrong bytes: use `pico-gunzip/checked` if that matters.
 */
export default function gunzip(input: Uint8Array): Uint8Array
