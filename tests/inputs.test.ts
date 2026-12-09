import { describe, expect, it } from "vitest";
import { parseInputs, type RawInputs } from "../src/inputs";

function raw(inputs: Partial<RawInputs>): RawInputs {
  return { implementation: "", version: "", rakuVersion: "", ...inputs };
}

describe("parseInputs", () => {
  it("defaults to the latest rakudo", () => {
    expect(parseInputs(raw({}))).toEqual({
      implementation: "rakudo",
      version: { kind: "latest" },
    });
  });

  it("honours the legacy raku-version input", () => {
    expect(parseInputs(raw({ rakuVersion: "2020.06" }))).toEqual({
      implementation: "rakudo",
      version: { kind: "exact", version: "2020.06" },
    });
    expect(parseInputs(raw({ rakuVersion: "latest" })).version).toEqual({
      kind: "latest",
    });
  });

  it("reads implementation and version", () => {
    expect(
      parseInputs(raw({ implementation: "mutsu", version: "1.0.0" })),
    ).toEqual({
      implementation: "mutsu",
      version: { kind: "exact", version: "1.0.0" },
    });
  });

  it("applies raku-version to other implementations", () => {
    expect(
      parseInputs(raw({ implementation: "rakupp", rakuVersion: "latest" })),
    ).toEqual({ implementation: "rakupp", version: { kind: "latest" } });
  });

  it("normalizes the implementation name", () => {
    expect(
      parseInputs(raw({ implementation: " Rakudo " })).implementation,
    ).toBe("rakudo");
    expect(parseInputs(raw({ implementation: "raku++" })).implementation).toBe(
      "rakupp",
    );
  });

  it("strips a leading v for rakupp and mutsu only", () => {
    expect(
      parseInputs(raw({ implementation: "rakupp", version: "v5.11.0" }))
        .version,
    ).toEqual({ kind: "exact", version: "5.11.0" });
    expect(parseInputs(raw({ version: "v2020.06" })).version).toEqual({
      kind: "exact",
      version: "v2020.06",
    });
  });

  it("accepts version and raku-version when they agree", () => {
    expect(
      parseInputs(raw({ version: "2020.06", rakuVersion: "2020.06" })).version,
    ).toEqual({ kind: "exact", version: "2020.06" });
  });

  it("rejects conflicting version and raku-version", () => {
    expect(() =>
      parseInputs(raw({ version: "2020.06", rakuVersion: "2020.05.1" })),
    ).toThrow(/disagree/);
  });

  it("rejects an unknown implementation", () => {
    expect(() => parseInputs(raw({ implementation: "niecza" }))).toThrow(
      /Unknown implementation "niecza".*rakudo, rakupp, mutsu/,
    );
  });
});
