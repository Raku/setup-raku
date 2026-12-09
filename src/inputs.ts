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

function isImplementationName(value: string): value is ImplementationName {
  return (IMPLEMENTATION_NAMES as readonly string[]).includes(value);
}

export function parseInputs(raw: RawInputs): ActionInputs {
  const name = raw.implementation.trim().toLowerCase() || "rakudo";
  const implementation = name === "raku++" ? "rakupp" : name;
  if (!isImplementationName(implementation)) {
    throw new Error(
      `Unknown implementation "${raw.implementation}". ` +
        `Supported implementations: ${IMPLEMENTATION_NAMES.join(", ")}`,
    );
  }

  const version = raw.version.trim();
  const alias = raw.rakuVersion.trim();
  if (version !== "" && alias !== "" && version !== alias) {
    throw new Error(
      `Inputs "version" ("${version}") and "raku-version" ("${alias}") ` +
        `disagree. "raku-version" is an alias for "version"; set only one.`,
    );
  }
  const value = version || alias;
  if (value === "" || value === "latest") {
    return { implementation, version: { kind: "latest" } };
  }
  // rakupp and mutsu tag releases as vX.Y.Z; accept the version either way.
  const exact = implementation === "rakudo" ? value : value.replace(/^v/, "");
  return { implementation, version: { kind: "exact", version: exact } };
}
