import { HttpClient } from "@actions/http-client";
import type { Implementation, PlatformTable } from "./types.js";

/**
 * Tag of the latest release of a GitHub repository. Read from the redirect of
 * /releases/latest, so it needs no token and is not API rate limited.
 */
export async function latestTag(repo: string): Promise<string> {
  const client = new HttpClient("setup-raku", [], { allowRedirects: false });
  const res = await client.get(`https://github.com/${repo}/releases/latest`);
  await res.readBody();
  const location = res.message.headers.location ?? "";
  const tag = /\/releases\/tag\/([^/?#]+)/.exec(location)?.[1];
  if (tag === undefined) {
    throw new Error(`Could not determine the latest release of ${repo}`);
  }
  return tag;
}

/** An implementation published as GitHub release assets under tags vX.Y.Z. */
function githubImplementation(options: {
  readonly repo: string;
  readonly binary: string;
  readonly targets: PlatformTable<string>;
  readonly asset: (tag: string, target: string) => string;
  readonly checksum: (tag: string, asset: string) => string;
  readonly roots?: readonly string[];
}): Implementation {
  const { repo, binary, targets, roots } = options;
  return {
    async resolve(spec, { os, arch }) {
      const target = targets[os][arch];
      if (target === null) {
        throw new Error(`${binary} has no build for ${os} ${arch}`);
      }
      const tag =
        spec.kind === "latest" ? await latestTag(repo) : `v${spec.version}`;
      const base = `https://github.com/${repo}/releases/download/${tag}`;
      const asset = options.asset(tag, target);
      return {
        version: tag.replace(/^v/, ""),
        url: `${base}/${asset}`,
        checksumUrl: `${base}/${options.checksum(tag, asset)}`,
        roots,
      };
    },
    pathDirs: ["bin"],
    rakuAliasTarget: binary,
    versionArgs: ["--version"],
  };
}

export const rakupp = githubImplementation({
  repo: "ash/rakupp",
  binary: "rakupp",
  targets: {
    linux: {
      x86_64: "rakupp-linux-x86_64.tar.gz",
      arm64: "rakupp-linux-aarch64.tar.gz",
    },
    macos: {
      x86_64: "rakupp-macos-universal.tar.gz",
      arm64: "rakupp-macos-universal.tar.gz",
    },
    windows: { x86_64: "rakupp-windows-x64.zip", arm64: null },
  },
  asset: (_tag, target) => target,
  checksum: (_tag, asset) => `${asset}.sha256`,
  roots: ["rakupp"], // the tarballs have this wrapper, the zip does not
});

export const mutsu = githubImplementation({
  repo: "tokuhirom/mutsu",
  binary: "mutsu",
  targets: {
    linux: { x86_64: "linux-x64", arm64: "linux-arm64" },
    macos: { x86_64: "macos-x64", arm64: "macos-arm64" },
    windows: { x86_64: null, arm64: null },
  },
  asset: (tag, target) => `mutsu-${tag}-${target}.tar.gz`,
  checksum: (tag) => `mutsu-${tag}-SHA256SUMS.txt`,
});
