import * as core from "@actions/core";
import * as exec from "@actions/exec";
import { getImplementation } from "./implementations/index.js";
import { parseInputs } from "./inputs.js";
import { install } from "./installer.js";
import { detectPlatform } from "./platform.js";

export async function run(): Promise<void> {
  try {
    const inputs = parseInputs({
      implementation: core.getInput("implementation"),
      version: core.getInput("version"),
      rakuVersion: core.getInput("raku-version"),
    });
    const implementation = getImplementation(inputs.implementation);
    const { release, toolPath } = await install(
      implementation,
      inputs.version,
      detectPlatform(),
    );

    core.setOutput("implementation", release.implementation);
    core.setOutput("version", release.version);
    core.setOutput("path", toolPath);

    const banner = ["raku", ...implementation.versionArgs].join(" ");
    core.startGroup(banner);
    await exec.exec("raku", [...implementation.versionArgs]);
    core.endGroup();
  } catch (error: unknown) {
    core.setFailed(error instanceof Error ? error.message : String(error));
  }
}
