import * as core from "@actions/core";
import * as exec from "@actions/exec";
import * as os from "node:os";
import { parseInputs } from "./inputs.js";
import { implementations, install } from "./installer.js";
import type { Platform } from "./types.js";

export async function run(): Promise<void> {
  try {
    const inputs = parseInputs({
      implementation: core.getInput("implementation"),
      version: core.getInput("version"),
      rakuVersion: core.getInput("raku-version"),
    });
    const platform: Platform = {
      os:
        os.platform() === "darwin"
          ? "macos"
          : os.platform() === "win32"
            ? "windows"
            : "linux",
      arch: os.arch() === "arm64" ? "arm64" : "x86_64",
    };
    const name = inputs.implementation;
    const { version, toolPath } = await install(name, inputs.version, platform);
    core.setOutput("implementation", name);
    core.setOutput("version", version);
    core.setOutput("path", toolPath);

    const args = [...implementations[name].versionArgs];
    core.startGroup(`raku ${args.join(" ")}`);
    await exec.exec("raku", args);
    core.endGroup();
  } catch (error: unknown) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}
