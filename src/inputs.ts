import {
  IMPLEMENTATION_NAMES,
  type ImplementationName,
  type VersionSpec,
} from "./types.js";

/** Raw input strings as GitHub passes them; unset inputs are empty. */
export interface RawInputs {
  readonly implementation: string;
  readonly version: string;
  readonly rakuVersion: string;
}

export interface ActionInputs {
  readonly implementation: ImplementationName;
  readonly version: VersionSpec;
}

const IMPLEMENTATION_SYNONYMS: Readonly<Record<string, ImplementationName>> = {
  "raku++": "rakupp",
};

function isImplementationName(value: string): value is ImplementationName {
  return (IMPLEMENTATION_NAMES as readonly string[]).includes(value);
}

export function parseImplementation(raw: string): ImplementationName {
  const value = raw.trim().toLowerCase();
  if (value === "") {
    return "rakudo";
  }
  if (isImplementationName(value)) {
    return value;
  }
  const synonym = IMPLEMENTATION_SYNONYMS[value];
  if (synonym !== undefined) {
    return synonym;
  }
  throw new Error(
    `Unknown implementation "${raw}". ` +
      `Supported implementations: ${IMPLEMENTATION_NAMES.join(", ")}`,
  );
}

export function parseVersion(
  implementation: ImplementationName,
  raw: string,
): VersionSpec {
  const value = raw.trim();
  if (value === "" || value.toLowerCase() === "latest") {
    return { kind: "latest" };
  }
  // rakupp and mutsu tag releases as vX.Y.Z; accept the version either way.
  const version =
    implementation === "rakudo" ? value : value.replace(/^v(?=\d)/, "");
  return { kind: "exact", version };
}

export function parseInputs(raw: RawInputs): ActionInputs {
  const implementation = parseImplementation(raw.implementation);
  const version = raw.version.trim();
  const rakuVersion = raw.rakuVersion.trim();
  if (version !== "" && rakuVersion !== "" && version !== rakuVersion) {
    throw new Error(
      `Inputs "version" ("${version}") and "raku-version" ("${rakuVersion}") ` +
        `disagree. "raku-version" is an alias for "version"; set only one.`,
    );
  }
  return {
    implementation,
    version: parseVersion(implementation, version || rakuVersion),
  };
}
