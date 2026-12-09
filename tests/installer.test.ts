import * as fs from "node:fs";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const toolDir = path.join(
  __dirname,
  "runner",
  path.join(Math.random().toString(36).substring(7)),
  "tools",
);

const tempDir = path.join(
  __dirname,
  "runner",
  path.join(Math.random().toString(36).substring(7)),
  "temp",
);

process.env["RUNNER_TOOL_CACHE"] = toolDir;
process.env["RUNNER_TEMP"] = tempDir;

import * as installer from "../src/installer";
import type { Arch, Os, Platform, VersionSpec } from "../src/types";

const linux: Platform = { os: "linux", arch: "x86_64" };
const exact = (version: string): VersionSpec => ({ kind: "exact", version });

describe("installer", () => {
  it(
    "gets latest",
    async () => {
      const macos = await installer.getRelease("latest", "macos", "x86_64");
      const macos2 = await installer.getRelease("latest", "macos", "arm64");
      const linux = await installer.getRelease("latest", "linux", "x86_64");
      const win = await installer.getRelease("latest", "win", "x86_64");
      expect(macos).toBeDefined();
      expect(macos2).toBeDefined();
      expect(linux).toBeDefined();
      expect(win).toBeDefined();
    },
    30 * 1000,
  );
  it(
    "gets 2020.02.1 build rev 2 for win release",
    async () => {
      const win = await installer.getRelease("2020.02.1", "win", "x86_64");
      expect(win?.url).toBe(
        "https://rakudo.org/dl/rakudo/rakudo-moar-2020.02.1-02-win-x86_64.zip",
      );
    },
    30 * 1000,
  );
  it(
    "installs 2020.06 rakudo",
    async () => {
      await installer.install("rakudo", exact("2020.06"), linux);
      const raku = path.join(
        toolDir,
        "rakudo",
        "2020.06-01",
        "x86_64",
        "bin",
        "raku",
      );
      expect(() => fs.statSync(raku)).not.toThrow();
    },
    30 * 1000,
  );
  it(
    "installs 2020.11 rakudo",
    async () => {
      await installer.install("rakudo", exact("2020.11"), linux);
      const raku = path.join(
        toolDir,
        "rakudo",
        "2020.11-01",
        "x86_64",
        "bin",
        "raku",
      );
      expect(() => fs.statSync(raku)).not.toThrow();
    },
    30 * 1000,
  );
});

describe.each([
  {
    name: "rakupp",
    version: "5.11.0",
    base: "https://github.com/ash/rakupp/releases/download/v5.11.0",
    assets: [
      ["linux", "x86_64", "rakupp-linux-x86_64.tar.gz"],
      ["linux", "arm64", "rakupp-linux-aarch64.tar.gz"],
      ["macos", "arm64", "rakupp-macos-universal.tar.gz"],
      ["windows", "x86_64", "rakupp-windows-x64.zip"],
    ],
    checksum: "rakupp-windows-x64.zip.sha256",
    unsupported: { os: "windows", arch: "arm64" },
  },
  {
    name: "mutsu",
    version: "1.0.0",
    base: "https://github.com/tokuhirom/mutsu/releases/download/v1.0.0",
    assets: [
      ["linux", "x86_64", "mutsu-v1.0.0-linux-x64.tar.gz"],
      ["linux", "arm64", "mutsu-v1.0.0-linux-arm64.tar.gz"],
      ["macos", "x86_64", "mutsu-v1.0.0-macos-x64.tar.gz"],
      ["macos", "arm64", "mutsu-v1.0.0-macos-arm64.tar.gz"],
    ],
    checksum: "mutsu-v1.0.0-SHA256SUMS.txt",
    unsupported: { os: "windows", arch: "x86_64" },
  },
] as const)(
  "$name",
  ({ name, version, base, assets, checksum, unsupported }) => {
    const implementation = installer.implementations[name];

    it("resolves a pinned version for each platform", async () => {
      const resolved = await Promise.all(
        assets.map(([os, arch]: readonly [Os, Arch, string]) =>
          implementation.resolve(exact(version), { os, arch }),
        ),
      );
      expect(resolved.map((r) => r?.url)).toEqual(
        assets.map(([, , asset]) => `${base}/${asset}`),
      );
      expect(resolved.at(-1)?.checksumUrl).toBe(`${base}/${checksum}`);
    });

    it("rejects an unsupported platform", async () => {
      await expect(
        implementation.resolve(exact(version), unsupported),
      ).rejects.toThrow(/has no build for windows/);
    });

    it(
      "resolves latest to a concrete version",
      async () => {
        const release = await implementation.resolve({ kind: "latest" }, linux);
        expect(release?.version).toMatch(/^\d+\.\d+\.\d+$/);
        expect(release?.url).toContain(`/download/v${release?.version}/`);
      },
      30 * 1000,
    );

    it(
      "installs with a raku alias",
      async () => {
        const installed = await installer.install(name, exact(version), linux);
        const bin = path.join(toolDir, name, version, "x86_64", "bin");
        expect(installed).toEqual({ version, toolPath: path.dirname(bin) });
        expect(fs.statSync(path.join(bin, name)).isFile()).toBe(true);
        expect(fs.readlinkSync(path.join(bin, "raku"))).toBe(name);
      },
      120 * 1000,
    );

    it(
      "reports a version that does not exist",
      async () => {
        await expect(
          installer.install(name, exact("0.0.999"), linux),
        ).rejects.toThrow(`Failed to find ${name} for version "0.0.999"`);
      },
      30 * 1000,
    );
  },
);
