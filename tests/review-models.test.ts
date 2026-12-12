import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const policy = JSON.parse(readFileSync(".github/review-models.json", "utf8"));
const family = (name: string) => Object.hasOwn(policy.models, name) ? policy.models[name] : undefined;

it("maps only the exact current Astra identifier to OpenAI", () => {
  expect(family("gpt-6.3-astra")).toBe("openai");
  for (const name of ["gpt-6.2-astra", "gpt-6.3", "GPT", "gpt-6.3-astra-high"]) {
    expect(family(name)).toBeUndefined();
  }
});

it("retains the other families and keeps all aliases within their own family", () => {
  expect(policy).toEqual({ models: {
    "claude-opus-5-5": "anthropic",
    "gpt-6.3-astra": "openai",
    "gemini-4-neon": "google",
    "gemini-4-neon-high": "google",
    "gemini-4-neon-medium": "google",
  } });
  expect(new Set(["gemini-4-neon", "gemini-4-neon-high"].map(family)).size).toBe(1);
  expect(new Set(["gpt-6.3-astra", "claude-opus-5-5", "gemini-4-neon"].map(family)).size).toBe(3);
});
