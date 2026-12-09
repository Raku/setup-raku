import { promises as fs } from "node:fs";
import * as path from "node:path";
import { type GithubRepo, assetUrl, latestTag } from "../github-releases.js";
import {
  type Implementation,
  type Platform,
  type PlatformTable,
  type ResolvedRelease,
  type VersionSpec,
  UnsupportedPlatformError,
} from "../types.js";

const REPO: GithubRepo = { owner: "ash", name: "rakupp" };

/** Release asset names. They carry no version; the tag selects the release. */
const ASSETS: PlatformTable<string> = {
  linux: {
    x86_64: "rakupp-linux-x86_64.tar.gz",
    arm64: "rakupp-linux-aarch64.tar.gz",
  },
  macos: {
    x86_64: "rakupp-macos-universal.tar.gz",
    arm64: "rakupp-macos-universal.tar.gz",
  },
  windows: {
    x86_64: "rakupp-windows-x64.zip",
    arm64: null,
  },
};

export const rakupp: Implementation<"rakupp"> = {
  name: "rakupp",

  async resolve(
    spec: VersionSpec,
    platform: Platform,
  ): Promise<ResolvedRelease<"rakupp">> {
    const asset = ASSETS[platform.os][platform.arch];
    if (asset === null) {
      throw new UnsupportedPlatformError("rakupp", platform);
    }
    const tag =
      spec.kind === "latest" ? await latestTag(REPO) : `v${spec.version}`;
    const version = tag.replace(/^v/, "");
    const url = assetUrl(REPO, tag, asset);
    return {
      implementation: "rakupp",
      version,
      cacheVersion: version,
      url,
      archive: asset.endsWith(".zip") ? "zip" : "tar.gz",
      checksum: { kind: "single-file", url: `${url}.sha256` },
    };
  },

  async locateRoot(extractedDir: string): Promise<string> {
    // The tarballs wrap everything in rakupp/; the Windows zip is flat.
    const wrapped = path.join(extractedDir, "rakupp");
    return fs.access(path.join(wrapped, "bin")).then(
      () => wrapped,
      () => extractedDir,
    );
  },

  pathDirs: [["bin"]],
  rakuAliasTarget: "rakupp",
  versionArgs: ["--version"],
};
