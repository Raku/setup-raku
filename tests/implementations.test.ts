import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { useScratchRunnerDirs } from "./helpers";

const toolDir = useScratchRunnerDirs();

import { implementations } from "../src/implementations/index";
import { install } from "../src/installer";
import {
  type Platform,
  type VersionSpec,
  UnsupportedPlatformError,
  VersionNotFoundError,
} from "../src/types";

const TIMEOUT = 120 * 1000;
const LATEST: VersionSpec = { kind: "latest" };
const exact = (version: string): VersionSpec => ({ kind: "exact", version });
const platform = (os: Platform["os"], arch: Platform["arch"]): Platform => ({
  os,
  arch,
});

describe("rakupp", () => {
  const { rakupp } = implementations;
  const base = "https://github.com/ash/rakupp/releases/download/v5.11.0";

  it("resolves a pinned version for each platform", async () => {
    const cases: [Platform, string][] = [
      [platform("linux", "x86_64"), "rakupp-linux-x86_64.tar.gz"],
      [platform("linux", "arm64"), "rakupp-linux-aarch64.tar.gz"],
      [platform("macos", "x86_64"), "rakupp-macos-universal.tar.gz"],
      [platform("macos", "arm64"), "rakupp-macos-universal.tar.gz"],
      [platform("windows", "x86_64"), "rakupp-windows-x64.zip"],
    ];
    for (const [p, asset] of cases) {
      const release = await rakupp.resolve(exact("5.11.0"), p);
      expect(release).toEqual({
        implementation: "rakupp",
        version: "5.11.0",
        cacheVersion: "5.11.0",
        url: `${base}/${asset}`,
        archive: asset.endsWith(".zip") ? "zip" : "tar.gz",
        checksum: { kind: "single-file", url: `${base}/${asset}.sha256` },
      });
    }
  });

  it("rejects windows arm64", async () => {
    await expect(
      rakupp.resolve(exact("5.11.0"), platform("windows", "arm64")),
    ).rejects.toBeInstanceOf(UnsupportedPlatformError);
  });

  it(
    "resolves latest to a concrete version",
    async () => {
      const release = await rakupp.resolve(LATEST, platform("linux", "x86_64"));
      expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(release.url).toContain(`/download/v${release.version}/`);
    },
    TIMEOUT,
  );

  it(
    "installs with a raku alias",
    async () => {
      const { toolPath } = await install(
        rakupp,
        exact("5.11.0"),
        platform("linux", "x86_64"),
      );
      expect(toolPath).toBe(path.join(toolDir, "rakupp", "5.11.0", "x86_64"));
      const bin = path.join(toolPath, "bin");
      expect(fs.statSync(path.join(bin, "rakupp")).isFile()).toBe(true);
      expect(fs.readlinkSync(path.join(bin, "raku"))).toBe("rakupp");
    },
    TIMEOUT,
  );

  it(
    "reports a version that does not exist",
    async () => {
      await expect(
        install(rakupp, exact("0.0.999"), platform("linux", "x86_64")),
      ).rejects.toBeInstanceOf(VersionNotFoundError);
    },
    TIMEOUT,
  );
});

describe("mutsu", () => {
  const { mutsu } = implementations;
  const base = "https://github.com/tokuhirom/mutsu/releases/download/v1.0.0";

  it("resolves a pinned version for each platform", async () => {
    const cases: [Platform, string][] = [
      [platform("linux", "x86_64"), "mutsu-v1.0.0-linux-x64.tar.gz"],
      [platform("linux", "arm64"), "mutsu-v1.0.0-linux-arm64.tar.gz"],
      [platform("macos", "x86_64"), "mutsu-v1.0.0-macos-x64.tar.gz"],
      [platform("macos", "arm64"), "mutsu-v1.0.0-macos-arm64.tar.gz"],
    ];
    for (const [p, asset] of cases) {
      const release = await mutsu.resolve(exact("1.0.0"), p);
      expect(release).toEqual({
        implementation: "mutsu",
        version: "1.0.0",
        cacheVersion: "1.0.0",
        url: `${base}/${asset}`,
        archive: "tar.gz",
        checksum: {
          kind: "sums-file",
          url: `${base}/mutsu-v1.0.0-SHA256SUMS.txt`,
          asset,
        },
      });
    }
  });

  it("rejects windows", async () => {
    await expect(
      mutsu.resolve(LATEST, platform("windows", "x86_64")),
    ).rejects.toThrow(/does not publish Windows builds/);
  });

  it(
    "resolves latest to a concrete version",
    async () => {
      const release = await mutsu.resolve(LATEST, platform("macos", "arm64"));
      expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(release.url).toContain(
        `mutsu-v${release.version}-macos-arm64.tar.gz`,
      );
    },
    TIMEOUT,
  );

  it(
    "installs with a raku alias",
    async () => {
      const { toolPath } = await install(
        mutsu,
        exact("1.0.0"),
        platform("linux", "x86_64"),
      );
      expect(toolPath).toBe(path.join(toolDir, "mutsu", "1.0.0", "x86_64"));
      const bin = path.join(toolPath, "bin");
      expect(fs.statSync(path.join(bin, "mutsu")).isFile()).toBe(true);
      expect(fs.readlinkSync(path.join(bin, "raku"))).toBe("mutsu");
      expect(
        fs.statSync(path.join(toolPath, "share", "mutsu")).isDirectory(),
      ).toBe(true);
    },
    TIMEOUT,
  );
});
