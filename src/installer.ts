import * as core from "@actions/core";
import * as toolCache from "@actions/tool-cache";
import { promises as fs } from "node:fs";
import * as path from "node:path";
import { parseSingleChecksum, parseSumsFile, sha256File } from "./checksum.js";
import { fetchText } from "./http.js";
import { rakudo, type RakudoPlatform } from "./implementations/rakudo.js";
import {
  type Arch,
  type ChecksumSource,
  type Implementation,
  type ImplementationName,
  type Os,
  type Platform,
  type ResolvedRelease,
  type VersionSpec,
  VersionNotFoundError,
} from "./types.js";

// Kept for compatibility with earlier versions of this module.
export {
  getAllReleases,
  getRelease,
  type Release,
} from "./implementations/rakudo.js";

export interface Installation<
  N extends ImplementationName = ImplementationName,
> {
  readonly release: ResolvedRelease<N>;
  /** Install root inside the tool cache. */
  readonly toolPath: string;
}

async function expectedChecksum(
  source: Exclude<ChecksumSource, { kind: "none" }>,
): Promise<string | null> {
  const text = await fetchText(source.url);
  if (text === null) {
    core.warning(
      `No checksum is published at ${source.url}; skipping verification`,
    );
    return null;
  }
  const expected =
    source.kind === "single-file"
      ? parseSingleChecksum(text)
      : parseSumsFile(text, source.asset);
  if (expected === null) {
    throw new Error(`Could not read a SHA-256 checksum from ${source.url}`);
  }
  return expected;
}

async function verifyChecksum(
  file: string,
  source: ChecksumSource,
): Promise<void> {
  if (source.kind === "none") {
    return;
  }
  const expected = await expectedChecksum(source);
  if (expected === null) {
    return;
  }
  const actual = await sha256File(file);
  if (actual !== expected) {
    throw new Error(
      `SHA-256 mismatch for the downloaded archive: ` +
        `expected ${expected}, got ${actual}`,
    );
  }
  core.info(`Verified SHA-256 ${actual}`);
}

async function download(
  release: ResolvedRelease,
  spec: VersionSpec,
  platform: Platform,
): Promise<string> {
  try {
    return await toolCache.downloadTool(release.url);
  } catch (error: unknown) {
    if (error instanceof toolCache.HTTPError && error.httpStatusCode === 404) {
      throw new VersionNotFoundError(release.implementation, spec, platform);
    }
    throw error;
  }
}

/** Make `raku` run the implementation's native executable. */
async function createRakuAlias(
  binDir: string,
  target: string,
  os: Os,
): Promise<void> {
  const exe = os === "windows" ? ".exe" : "";
  const alias = path.join(binDir, `raku${exe}`);
  const exists = await fs.access(alias).then(
    () => true,
    () => false,
  );
  if (exists) {
    return;
  }
  if (os === "windows") {
    await fs.copyFile(path.join(binDir, `${target}${exe}`), alias);
  } else {
    await fs.symlink(target, alias);
  }
}

export async function install<N extends ImplementationName>(
  implementation: Implementation<N>,
  spec: VersionSpec,
  platform: Platform,
): Promise<Installation<N>> {
  const name = implementation.name;
  const release = await implementation.resolve(spec, platform);

  core.info(`Downloading ${name} ${release.version} from ${release.url}`);
  const downloadPath = await download(release, spec, platform);
  await verifyChecksum(downloadPath, release.checksum);

  core.info("Extracting archive");
  const extPath =
    release.archive === "zip"
      ? await toolCache.extractZip(downloadPath)
      : await toolCache.extractTar(downloadPath);

  const toolPath = await toolCache.cacheDir(
    await implementation.locateRoot(extPath, release),
    name,
    release.cacheVersion,
    platform.arch,
  );

  const [binDir, ...otherDirs] = implementation.pathDirs;
  if (implementation.rakuAliasTarget !== null) {
    await createRakuAlias(
      path.join(toolPath, ...binDir),
      implementation.rakuAliasTarget,
      platform.os,
    );
  }
  core.info(`Successfully installed ${name} into ${toolPath}`);

  for (const dir of [binDir, ...otherDirs]) {
    core.addPath(path.join(toolPath, ...dir));
  }
  return { release, toolPath };
}

/** Install Rakudo. Kept for compatibility with earlier versions. */
export async function getRaku(
  version: string,
  platform: RakudoPlatform,
  arch: Arch,
): Promise<void> {
  await install(
    rakudo,
    version === "latest" ? { kind: "latest" } : { kind: "exact", version },
    { os: platform === "win" ? "windows" : platform, arch },
  );
}
