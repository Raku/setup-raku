import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import {
  parseSingleChecksum,
  parseSumsFile,
  sha256File,
} from "../src/checksum";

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
    expect(parseSingleChecksum(`${B}  rakupp-linux-x86_64.tar.gz\n`)).toBe(B);
  });

  it("reads a bare uppercase checksum with CRLF", () => {
    expect(parseSingleChecksum(`${B.toUpperCase()}\r\n`)).toBe(B);
  });

  it("rejects text without a checksum", () => {
    expect(parseSingleChecksum("Not Found")).toBeNull();
  });

  it("picks the right line of a sums file", () => {
    const sums = [
      `${A}  mutsu-v1.0.0-linux-arm64.tar.gz`,
      `${B}  mutsu-v1.0.0-linux-x64.tar.gz`,
      "",
    ].join("\n");
    expect(parseSumsFile(sums, "mutsu-v1.0.0-linux-x64.tar.gz")).toBe(B);
    expect(parseSumsFile(sums, "mutsu-v1.0.0-linux-arm64.tar.gz")).toBe(A);
  });

  it("returns null when the asset is not in the sums file", () => {
    expect(
      parseSumsFile(`${A}  other.tar.gz\n`, "mutsu-v1.0.0-linux-x64.tar.gz"),
    ).toBeNull();
  });
});
