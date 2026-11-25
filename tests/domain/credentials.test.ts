import { describe, expect, it } from "vitest";
import { MIN_PASSWORD_LENGTH, looksLikeEmail, passwordProblem } from "../../src/domain/credentials";

describe("passwordProblem", () => {
  const ok = "x".repeat(MIN_PASSWORD_LENGTH);

  it.each([
    ["too short", "short", "short", "too-short"],
    ["confirmation differs", ok, `${ok}!`, "mismatch"],
    ["long enough and confirmed", ok, ok, null],
  ])("%s", (_name, password, confirmation, expected) => {
    expect(passwordProblem(password, confirmation)).toBe(expected);
  });
});

describe("looksLikeEmail", () => {
  it.each([
    ["me@gmail.com", true],
    [" me@gmail.com ", true],
    ["https://github.com/openstf/stf", false],
    ["me@gmail", false],
    ["", false],
  ])("%j is %s", (input, expected) => {
    expect(looksLikeEmail(input)).toBe(expected);
  });
});
