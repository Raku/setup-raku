import { promises as fs } from "node:fs";
import * as path from "node:path";
import { newClient } from "../http.js";
import {
  type Arch,
  type Implementation,
  type Os,
  type Platform,
  type ResolvedRelease,
  type VersionSpec,
  VersionNotFoundError,
  describeVersionSpec,
} from "../types.js";

/** Platform names used by the rakudo.org release index. */
export type RakudoPlatform = "win" | "macos" | "linux";

const RAKUDO_PLATFORMS: Readonly<Record<Os, RakudoPlatform>> = {
  linux: "linux",
  macos: "macos",
  windows: "win",
};

/** An entry of https://rakudo.org/dl/rakudo */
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
  const url = "https://rakudo.org/dl/rakudo";
  const res = await newClient().getJson<Release[]>(url);
  return res.result || [];
}

export async function getRelease(
  version: string,
  platform: RakudoPlatform,
  arch: Arch,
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

export const rakudo: Implementation<"rakudo"> = {
  name: "rakudo",

  async resolve(
    spec: VersionSpec,
    platform: Platform,
  ): Promise<ResolvedRelease<"rakudo">> {
    const release = await getRelease(
      describeVersionSpec(spec),
      RAKUDO_PLATFORMS[platform.os],
      platform.arch,
    );
    if (release === null) {
      throw new VersionNotFoundError("rakudo", spec, platform);
    }
    return {
      implementation: "rakudo",
      version: release.ver,
      cacheVersion: `${release.ver}-0${release.build_rev}`,
      url: release.url,
      archive: release.url.endsWith(".zip") ? "zip" : "tar.gz",
      checksum: { kind: "none" },
    };
  },

  async locateRoot(
    extractedDir: string,
    release: ResolvedRelease<"rakudo">,
  ): Promise<string> {
    // Archives up to 2020.10 unpack into a directory named after the archive;
    // later ones unpack into rakudo-<version>.
    const basename = (release.url.split("/").pop() || "").replace(
      /\.(tar\.gz|zip)$/,
      "",
    );
    const named = path.join(extractedDir, basename);
    return fs.access(named).then(
      () => named,
      () => path.join(extractedDir, `rakudo-${release.version}`),
    );
  },

  // The second directory is where zef and scripts installed by zef live.
  pathDirs: [["bin"], ["share", "perl6", "site", "bin"]],
  rakuAliasTarget: null,
  versionArgs: ["-V"],
};
