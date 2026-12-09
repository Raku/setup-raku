import * as core from "@actions/core";
import * as http from "@actions/http-client";
import * as toolCache from "@actions/tool-cache";
import { existsSync, promises as fs } from "node:fs";
import * as path from "node:path";
import { parseChecksum, sha256File } from "./checksum.js";
import { mutsu, rakupp } from "./github.js";
import type {
  Implementation,
  ImplementationName,
  Platform,
  VersionSpec,
} from "./types.js";

export interface Release {
  arch: string;
  backend: string;
  build_rev: number | null;
  type: string;
  platform: string;
  latest: number | null;
  url: string;
  ver: string;
}

export async function getAllReleases(): Promise<Release[]> {
  const client = new http.HttpClient("setup-raku", [], {
    allowRetries: true,
    maxRetries: 3,
  });
  const url = "https://rakudo.org/dl/rakudo";
  const res = await client.getJson<Release[]>(url);
  return res.result || [];
}

export async function getRelease(
  version: string,
  platform: "win" | "macos" | "linux",
  arch: "x86_64" | "arm64",
): Promise<Release | null> {
  const releases = (await getAllReleases())
    .filter(
      (r) =>
        r.arch === arch &&
        r.type === "archive" &&
        r.backend === "moar" &&
        r.platform === platform &&
        (version === "latest" ? true : r.ver === version),
    )
    .sort((r1, r2) => {
      if (r1.ver !== r2.ver) {
        return r1.ver < r2.ver ? 1 : -1;
      } else if (r2.build_rev === null && r1.build_rev === null) {
        return 0;
      } else if (r1.build_rev === null) {
        return 1;
      } else if (r2.build_rev === null) {
        return -1;
      } else {
        return r1.build_rev < r2.build_rev ? 1 : -1;
      }
    });
  return releases[0] ?? null;
}

const rakudo: Implementation = {
  async resolve(spec, { os, arch }) {
    const release = await getRelease(
      spec.kind === "latest" ? "latest" : spec.version,
      os === "windows" ? "win" : os,
      arch,
    );
    if (release === null) {
      return null;
    }
    const { ver, url } = release;
    return {
      version: ver,
      url,
      cacheVersion: `${ver}-0${release.build_rev}`,
      // Archives up to 2020.10 unpack into a directory named after the archive.
      roots: [
        path.basename(url).replace(/\.(tar\.gz|zip)$/, ""),
        `rakudo-${ver}`,
      ],
    };
  },
  // The second directory is where zef and scripts installed by zef live.
  pathDirs: ["bin", "share/perl6/site/bin"],
  versionArgs: ["-V"],
};

/** Adding an ImplementationName without an entry here fails to compile. */
export const implementations: Record<ImplementationName, Implementation> = {
  rakudo,
  rakupp,
  mutsu,
};

async function verifyChecksum(file: string, url: string, asset: string) {
  const res = await new http.HttpClient("setup-raku").get(url);
  const text = await res.readBody();
  if (res.message.statusCode === 404) {
    core.warning(`No checksum published at ${url}; skipping verification`);
    return;
  }
  const expected = parseChecksum(text, asset);
  const actual = await sha256File(file);
  if (res.message.statusCode !== 200 || expected !== actual) {
    throw new Error(
      `SHA-256 of the download is ${actual}, but ${url} says ${expected}`,
    );
  }
  core.info(`Verified SHA-256 ${actual}`);
}

export async function install(
  name: ImplementationName,
  spec: VersionSpec,
  platform: Platform,
): Promise<{ version: string; toolPath: string }> {
  const implementation = implementations[name];
  const wanted = spec.kind === "latest" ? "latest" : spec.version;
  const notFound = new Error(
    `Failed to find ${name} for version "${wanted}" and platform "${platform.os}" (${platform.arch})`,
  );
  const release = await implementation.resolve(spec, platform);
  if (release === null) {
    throw notFound;
  }
  const { version, url } = release;

  core.info(`Downloading ${name} ${version} from ${url}`);
  const downloadPath = await toolCache
    .downloadTool(url)
    .catch((error: unknown) => {
      const missing =
        error instanceof toolCache.HTTPError && error.httpStatusCode === 404;
      throw missing ? notFound : error;
    });
  if (release.checksumUrl !== undefined) {
    await verifyChecksum(downloadPath, release.checksumUrl, path.basename(url));
  }

  core.info("Extracting archive");
  const extPath = url.endsWith(".zip")
    ? await toolCache.extractZip(downloadPath)
    : await toolCache.extractTar(downloadPath);
  const root = (release.roots ?? [])
    .map((dir) => path.join(extPath, dir))
    .find((dir) => existsSync(dir));
  const toolPath = await toolCache.cacheDir(
    root ?? extPath,
    name,
    release.cacheVersion ?? version,
    platform.arch,
  );

  const alias = implementation.rakuAliasTarget;
  const exe = platform.os === "windows" ? ".exe" : "";
  const raku = path.join(toolPath, "bin", `raku${exe}`);
  if (alias !== undefined && !existsSync(raku)) {
    await (exe === ""
      ? fs.symlink(alias, raku)
      : fs.copyFile(path.join(toolPath, "bin", alias + exe), raku));
  }
  core.info(`Successfully installed ${name} into ${toolPath}`);

  for (const dir of implementation.pathDirs) {
    core.addPath(path.join(toolPath, dir));
  }
  return { version, toolPath };
}
