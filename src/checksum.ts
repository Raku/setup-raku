import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";

/** Lowercase hex SHA-256 of a file. */
export async function sha256File(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

/**
 * SHA-256 of `asset` from a checksum file: either `sha256sum` output with one
 * `<hex>  <filename>` line per file, or a bare `<hex>` for a single file.
 */
export function parseChecksum(text: string, asset: string): string | null {
  for (const line of text.split(/\r?\n/)) {
    const [, hex, file] = /^([0-9A-Fa-f]{64})(?:\s+\*?(.+))?$/.exec(line) ?? [];
    if (hex !== undefined && (file ?? asset) === asset) {
      return hex.toLowerCase();
    }
  }
  return null;
}
