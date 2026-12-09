import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { parseChecksum, sha256File } from "../src/checksum";

const A = "a".repeat(64);
const B = "0123456789abcdef".repeat(4);

describe("checksum", () => {
  it("hashes a file", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "setup-raku-"));
    const file = path.join(dir, "abc");
    fs.writeFileSync(file, "abc");
    expect(await sha256File(file)).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
    fs.rmSync(dir, { recursive: true });
  });

  it("reads a shasum-style single checksum", () => {
    const asset = "rakupp-linux-x86_64.tar.gz";
    expect(parseChecksum(`${B}  ${asset}\n`, asset)).toBe(B);
  });

  it("reads a bare uppercase checksum with CRLF", () => {
    expect(parseChecksum(`${B.toUpperCase()}\r\n`, "any.zip")).toBe(B);
  });

  it("picks the right line of a sums file", () => {
    const sums = `${A}  mutsu-linux-arm64.tar.gz\n${B}  mutsu-linux-x64.tar.gz\n`;
    expect(parseChecksum(sums, "mutsu-linux-x64.tar.gz")).toBe(B);
    expect(parseChecksum(sums, "mutsu-linux-arm64.tar.gz")).toBe(A);
  });

  it("finds nothing for another asset or for other text", () => {
    expect(parseChecksum(`${A}  other.tar.gz\n`, "mutsu.tar.gz")).toBeNull();
    expect(parseChecksum("Not Found", "mutsu.tar.gz")).toBeNull();
  });
});
