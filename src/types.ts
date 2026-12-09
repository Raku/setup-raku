export const IMPLEMENTATION_NAMES = ["rakudo", "rakupp", "mutsu"] as const;
export type ImplementationName = (typeof IMPLEMENTATION_NAMES)[number];

export type Os = "linux" | "macos" | "windows";
export type Arch = "x86_64" | "arm64";

export interface Platform {
  readonly os: Os;
  readonly arch: Arch;
}

/** Every OS/arch pair must be listed; `null` marks an unsupported pair. */
export type PlatformTable<T> = Record<Os, Record<Arch, T | null>>;

export type VersionSpec =
  | { readonly kind: "latest" }
  | { readonly kind: "exact"; readonly version: string };

export interface ResolvedRelease {
  /** Concrete version, e.g. what "latest" resolved to. */
  readonly version: string;
  /** Archive to download: a .zip, or else a .tar.gz. */
  readonly url: string;
  /** Version key in the tool cache. Defaults to `version`. */
  readonly cacheVersion?: string;
  /** Where the SHA-256 of the archive is published, if anywhere. */
  readonly checksumUrl?: string;
  /**
   * Directories in the archive that may hold the installation; the first one
   * that exists is used. Defaults to the top of the archive.
   */
  readonly roots?: readonly string[];
}

export interface Implementation {
  /** Find the release to download; `null` if there is no such version. */
  resolve(
    spec: VersionSpec,
    platform: Platform,
  ): Promise<ResolvedRelease | null>;
  /** Directories to add to PATH, relative to the installation. */
  readonly pathDirs: readonly string[];
  /** Executable in bin/ to alias as `raku`, unless `raku` is already shipped. */
  readonly rakuAliasTarget?: string;
  /** Arguments that make `raku` print its version. */
  readonly versionArgs: readonly string[];
}
