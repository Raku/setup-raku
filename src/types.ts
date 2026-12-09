export const IMPLEMENTATION_NAMES = ["rakudo", "rakupp", "mutsu"] as const;
export type ImplementationName = (typeof IMPLEMENTATION_NAMES)[number];

export type Os = "linux" | "macos" | "windows";
export type Arch = "x86_64" | "arm64";

export interface Platform {
  readonly os: Os;
  readonly arch: Arch;
}

/** Every OS/arch pair must be listed; `null` marks an unsupported pair. */
export type PlatformTable<T> = Readonly<
  Record<Os, Readonly<Record<Arch, T | null>>>
>;

export type VersionSpec =
  | { readonly kind: "latest" }
  | { readonly kind: "exact"; readonly version: string };

export type ArchiveFormat = "tar.gz" | "zip";

export type ChecksumSource =
  /** No checksum is published. */
  | { readonly kind: "none" }
  /** A file holding the SHA-256 of one asset, e.g. `<asset>.sha256`. */
  | { readonly kind: "single-file"; readonly url: string }
  /** A `sha256sum`-style file with one line per asset. */
  | {
      readonly kind: "sums-file";
      readonly url: string;
      readonly asset: string;
    };

export interface ResolvedRelease<
  N extends ImplementationName = ImplementationName,
> {
  readonly implementation: N;
  /** Concrete version, reported in the `version` output. */
  readonly version: string;
  /** Version key used in the tool cache. */
  readonly cacheVersion: string;
  readonly url: string;
  readonly archive: ArchiveFormat;
  readonly checksum: ChecksumSource;
}

export interface Implementation<
  N extends ImplementationName = ImplementationName,
> {
  readonly name: N;
  /**
   * Find the release to download.
   * Throws UnsupportedPlatformError or VersionNotFoundError.
   */
  resolve(spec: VersionSpec, platform: Platform): Promise<ResolvedRelease<N>>;
  /** The directory inside the extracted archive that is the install root. */
  locateRoot(
    extractedDir: string,
    release: ResolvedRelease<N>,
  ): Promise<string>;
  /** Directories to add to PATH, as path segments below the install root. */
  readonly pathDirs: readonly [
    readonly string[],
    ...(readonly (readonly string[])[]),
  ];
  /**
   * Name of the native executable, in the first PATH directory, that gets a
   * `raku` alias. `null` when the implementation already ships `raku`.
   */
  readonly rakuAliasTarget: string | null;
  /** Arguments passed to `raku` to print the version after installing. */
  readonly versionArgs: readonly string[];
}

export class UnsupportedPlatformError extends Error {
  constructor(
    readonly implementation: ImplementationName,
    readonly platform: Platform,
    detail?: string,
  ) {
    super(
      `${implementation} is not available for ${platform.os} ${platform.arch}` +
        (detail === undefined ? "" : `: ${detail}`),
    );
    this.name = "UnsupportedPlatformError";
  }
}

export class VersionNotFoundError extends Error {
  constructor(
    readonly implementation: ImplementationName,
    readonly spec: VersionSpec,
    readonly platform: Platform,
  ) {
    super(
      `Failed to find ${implementation} for version "${describeVersionSpec(spec)}" ` +
        `and platform "${platform.os}" (${platform.arch})`,
    );
    this.name = "VersionNotFoundError";
  }
}

export function describeVersionSpec(spec: VersionSpec): string {
  return spec.kind === "latest" ? "latest" : spec.version;
}
