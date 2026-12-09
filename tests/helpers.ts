import * as path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

function scratch(kind: string): string {
  return path.join(
    here,
    "runner",
    Math.random().toString(36).substring(7),
    kind,
  );
}

/**
 * Point the Actions toolkit at throwaway directories. Call before importing
 * anything that loads @actions/tool-cache. Returns the tool cache directory.
 */
export function useScratchRunnerDirs(): string {
  const toolDir = scratch("tools");
  process.env["RUNNER_TOOL_CACHE"] = toolDir;
  process.env["RUNNER_TEMP"] = scratch("temp");
  return toolDir;
}
