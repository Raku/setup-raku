import type { Implementation, ImplementationName } from "../types.js";
import { mutsu } from "./mutsu.js";
import { rakudo } from "./rakudo.js";
import { rakupp } from "./rakupp.js";

/** Adding a name to IMPLEMENTATION_NAMES without an entry here fails to compile. */
export const implementations: {
  readonly [N in ImplementationName]: Implementation<N>;
} = { rakudo, rakupp, mutsu };

export function getImplementation(name: ImplementationName): Implementation {
  return implementations[name];
}
