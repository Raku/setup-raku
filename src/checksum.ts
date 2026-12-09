import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

/** Lowercase hex SHA-256 of a file. */
export async function sha256File(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

const SHA256_HEX = /[0-9A-Fa-f]{64}/;

/**
 * Checksum from a file that describes a single asset. Accepts both
 * `<hex>  <filename>` and a bare `<HEX>` with CRLF, as published by rakupp.
 */
export function parseSingleChecksum(text: string): string | null {
  return SHA256_HEX.exec(text)?.[0]?.toLowerCase() ?? null;
}

/** Checksum of `asset` from a `sha256sum`-style file with one line per file. */
export function parseSumsFile(text: string, asset: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const match = /^([0-9A-Fa-f]{64})\s+\*?(.+)$/.exec(line.trim());
    if (match !== null && match[2] === asset) {
      return match[1]?.toLowerCase() ?? null;
    }
  }
  return null;
}
