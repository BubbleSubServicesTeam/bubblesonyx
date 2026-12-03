import { describe, expect, it } from "vitest";
import { directMath, evaluate, resolveCalcTags } from "@/lib/local-math";
import { TASKS, intelligencePerGB, score, type TaskResult } from "@/lib/benchmarks";

describe("local maths", () => {
  it("respects precedence and powers", () => { expect(evaluate("2+3*4^2")).toBe(50); expect(evaluate("-(3-5)*sqrt(16)")).toBe(8); });
  it("answers pure arithmetic exactly", () => { expect(directMath("what is 347*29?")).toBe("10063"); expect(directMath("tell me a joke")).toBeNull(); });
  it("replaces calc tags", () => { expect(resolveCalcTags("so [[calc: 12*12]]").text).toContain("**144**"); });
});

describe("benchmark grading", () => {
  const t = (id: string) => TASKS.find((x) => x.id === id)!;
  it("grades numbers, words and executed code", () => {
    expect(t("m1").check("The answer is\n10063")).toBe(true);
    expect(t("m1").check("10064")).toBe(false);
    expect(t("k3").check("Canberra")).toBe(true);
    expect(t("c1").check("```js\nfunction add(a,b){return a+b}\n```")).toBe(true);
    expect(t("c1").check("function add(a,b){return a-b}")).toBe(false);
  });
  it("scores categories equally and divides by GB", () => {
    const r: TaskResult[] = [
      { id: "a", category: "math", pass: true, ms: 0, tokens: 0, answer: "" },
      { id: "b", category: "math", pass: true, ms: 0, tokens: 0, answer: "" },
      { id: "c", category: "logic", pass: false, ms: 0, tokens: 0, answer: "" },
    ];
    expect(score(r)).toBe(0.5);
    expect(intelligencePerGB(r, 2)).toBe(25);
  });
});
