import * as os from "node:os";
import type { Arch, Os, Platform } from "./types.js";

export function toOs(nodePlatform: NodeJS.Platform): Os {
  switch (nodePlatform) {
    case "darwin":
      return "macos";
    case "win32":
      return "windows";
    default:
      return "linux";
  }
}

export function toArch(nodeArch: string): Arch {
  return nodeArch === "arm64" ? "arm64" : "x86_64";
}

export function detectPlatform(): Platform {
  return { os: toOs(os.platform()), arch: toArch(os.arch()) };
}
