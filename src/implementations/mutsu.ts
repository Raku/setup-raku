import { type GithubRepo, assetUrl, latestTag } from "../github-releases.js";
import {
  type Implementation,
  type Platform,
  type PlatformTable,
  type ResolvedRelease,
  type VersionSpec,
  UnsupportedPlatformError,
} from "../types.js";

const REPO: GithubRepo = { owner: "tokuhirom", name: "mutsu" };

/** The `<os>-<arch>` part of mutsu-v<version>-<os>-<arch>.tar.gz */
const TARGETS: PlatformTable<string> = {
  linux: { x86_64: "linux-x64", arm64: "linux-arm64" },
  macos: { x86_64: "macos-x64", arm64: "macos-arm64" },
  windows: { x86_64: null, arm64: null },
};

export const mutsu: Implementation<"mutsu"> = {
  name: "mutsu",

  async resolve(
    spec: VersionSpec,
    platform: Platform,
  ): Promise<ResolvedRelease<"mutsu">> {
    const target = TARGETS[platform.os][platform.arch];
    if (target === null) {
      throw new UnsupportedPlatformError(
        "mutsu",
        platform,
        platform.os === "windows"
          ? "mutsu does not publish Windows builds"
          : undefined,
      );
    }
    const tag =
      spec.kind === "latest" ? await latestTag(REPO) : `v${spec.version}`;
    const version = tag.replace(/^v/, "");
    const asset = `mutsu-${tag}-${target}.tar.gz`;
    return {
      implementation: "mutsu",
      version,
      cacheVersion: version,
      url: assetUrl(REPO, tag, asset),
      archive: "tar.gz",
      checksum: {
        kind: "sums-file",
        url: assetUrl(REPO, tag, `mutsu-${tag}-SHA256SUMS.txt`),
        asset,
      },
    };
  },

  // The archive is flat: bin/ and share/ must stay side by side.
  async locateRoot(extractedDir: string): Promise<string> {
    return extractedDir;
  },

  pathDirs: [["bin"]],
  rakuAliasTarget: "mutsu",
  versionArgs: ["--version"],
};
