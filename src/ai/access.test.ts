// What the form for an AI access asks (T132): the same as the core decides.
import { expect, test } from "vitest";
import { isOpen, mayRunHere, tidyUrl, usable } from "./access";

const at = (url: string, model = "small") => ({ kind: "openai" as const, url, model });

test("asks whether the model runs here only where it can", () => {
  expect(mayRunHere(at("http://localhost:11434/v1"))).toBe(true);
  expect(mayRunHere(at("http://[::1]:1234/v1"))).toBe(true);
  expect(mayRunHere(at("http://localhost:11434/v1", "gpt-oss:120b-cloud"))).toBe(false);
  for (const url of ["https://ai.example/v1", "https://localhost.example", "https://localhost@ai.example/v1", ""]) expect(mayRunHere(at(url)), url).toBe(false);
  expect(mayRunHere({ kind: "claude", model: "haiku" })).toBe(false);
});

test("addresses as people type them", () => {
  expect(tidyUrl(" localhost:4000 ")).toBe("http://localhost:4000");
  expect(tidyUrl("ai.example/v1")).toBe("https://ai.example/v1");
  expect(tidyUrl("http://192.168.1.5:4000")).toBe("http://192.168.1.5:4000");
  expect(isOpen("http://192.168.1.5:4000")).toBe(true);
  expect(isOpen("http://localhost:4000")).toBe(false);
  expect(isOpen("https://ai.example")).toBe(false);
  expect(usable("file:///etc/passwd")).toBe(false);
  expect(usable("https://ai.example")).toBe(true);
  expect(usable("")).toBe(false);
});
