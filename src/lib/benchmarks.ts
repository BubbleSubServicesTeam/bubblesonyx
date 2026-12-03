// Fixed evaluation suite. Every model is run on identical tasks with temperature 0.
export type Category = "math" | "logic" | "coding" | "instructions" | "knowledge";
export type Task = { id: string; category: Category; prompt: string; check: (answer: string) => boolean };

const finalLine = (a: string) => a.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
const lastNumber = (a: string): number | null => {
  const m = finalLine(a).replace(/,(?=\d{3})/g, "").match(/-?\d+(\.\d+)?/g);
  return m && m.length ? parseFloat(m[m.length - 1]!) : null;
};
const num = (n: number) => (a: string) => { const v = lastNumber(a); return v !== null && Math.abs(v - n) < 1e-6; };
const has = (...words: string[]) => (a: string) => { const t = finalLine(a).toLowerCase(); return words.some((w) => t.includes(w.toLowerCase())); };

export function runJs(code: string, call: string): unknown {
  const body = code.replace(/```(?:js|javascript|ts|typescript)?/gi, "").replace(/```/g, "");
  // Executes model-written code in an isolated Function scope for scoring only.
  return new Function(`${body}\n;return (${call});`)();
}
const codeCheck = (call: string, expected: unknown) => (a: string) => {
  try { return JSON.stringify(runJs(finalLine(a), call)) === JSON.stringify(expected); } catch { return false; }
};

const SUFFIX = " Give only the final answer on the last line.";
export const TASKS: Task[] = [
  { id: "m1", category: "math", prompt: "What is 347 * 29?" + SUFFIX, check: num(10063) },
  { id: "m2", category: "math", prompt: "A shirt costs $40 and is discounted 15%, then taxed 10%. Final price in dollars?" + SUFFIX, check: num(37.4) },
  { id: "m3", category: "math", prompt: "Solve for x: 3x + 7 = 31." + SUFFIX, check: num(8) },
  { id: "m4", category: "math", prompt: "What is the sum of the integers from 1 to 100?" + SUFFIX, check: num(5050) },
  { id: "m5", category: "math", prompt: "A train travels 180 km in 2.5 hours. Average speed in km/h?" + SUFFIX, check: num(72) },
  { id: "l1", category: "logic", prompt: "All bloops are razzies. All razzies are lazzies. Are all bloops lazzies? Answer yes or no." + SUFFIX, check: (a) => /\byes\b/i.test(finalLine(a)) && !/\bno\b/i.test(finalLine(a).split("\n").pop() ?? "") },
  { id: "l2", category: "logic", prompt: "Tom is taller than Ann. Ann is taller than Bo. Who is the shortest?" + SUFFIX, check: has("bo") },
  { id: "l3", category: "logic", prompt: "If it is Wednesday today, what day will it be in 10 days?" + SUFFIX, check: has("saturday") },
  { id: "l4", category: "logic", prompt: "A bat and a ball cost $1.10 in total. The bat costs $1.00 more than the ball. How many cents does the ball cost?" + SUFFIX, check: num(5) },
  { id: "c1", category: "coding", prompt: "Write a JavaScript function named add(a, b) that returns a + b. Reply with only the code.", check: codeCheck("add(2, 3)", 5) },
  { id: "c2", category: "coding", prompt: "Write a JavaScript function named reverse(s) that returns the string reversed. Reply with only the code.", check: codeCheck('reverse("abc")', "cba") },
  { id: "c3", category: "coding", prompt: "Write a JavaScript function named isPrime(n) returning true if n is prime. Reply with only the code.", check: codeCheck("[2,9,17,1].map(isPrime)", [true, false, true, false]) },
  { id: "c4", category: "coding", prompt: "Write a JavaScript function named fib(n) returning the nth Fibonacci number with fib(0)=0, fib(1)=1. Reply with only the code.", check: codeCheck("fib(10)", 55) },
  { id: "i1", category: "instructions", prompt: "Reply with exactly the word BANANA in capital letters and nothing else.", check: (a) => finalLine(a).replace(/[.\s"']/g, "") === "BANANA" },
  { id: "i2", category: "instructions", prompt: "List three colors, separated by commas, all lowercase, no other text.", check: (a) => { const t = finalLine(a); return t.split(",").length === 3 && t === t.toLowerCase() && !t.includes("\n"); } },
  { id: "i3", category: "instructions", prompt: 'Respond with a JSON object with a single key "ok" set to true. No other text.', check: (a) => { try { return JSON.parse(finalLine(a).replace(/```(json)?/g, "").trim()).ok === true; } catch { return false; } } },
  { id: "k1", category: "knowledge", prompt: "What is the chemical symbol for gold?" + SUFFIX, check: (a) => /\bAu\b/.test(finalLine(a)) },
  { id: "k2", category: "knowledge", prompt: "Who wrote 'Pride and Prejudice'?" + SUFFIX, check: has("austen") },
  { id: "k3", category: "knowledge", prompt: "What is the capital of Australia?" + SUFFIX, check: has("canberra") },
  { id: "k4", category: "knowledge", prompt: "How many bones are in the adult human body?" + SUFFIX, check: num(206) },
];

export type TaskResult = { id: string; category: Category; pass: boolean; ms: number; tokens: number; answer: string };
export type BenchRun = {
  modelId: string; at: number; downloadGB: number; storageGB: number | null;
  loadMs: number; ttftMs: number; tokPerSec: number; heapMB: number | null; results: TaskResult[];
};

export const CATEGORIES: Category[] = ["math", "logic", "coding", "instructions", "knowledge"];

/** Mean of per-category accuracy (0..1), so each category weighs the same. */
export function score(results: TaskResult[]): number {
  const per = CATEGORIES.map((c) => { const r = results.filter((x) => x.category === c); return r.length ? r.filter((x) => x.pass).length / r.length : null; })
    .filter((v): v is number => v !== null);
  return per.length ? per.reduce((a, b) => a + b, 0) / per.length : 0;
}
export function categoryAccuracy(results: TaskResult[], c: Category): number | null {
  const r = results.filter((x) => x.category === c);
  return r.length ? r.filter((x) => x.pass).length / r.length : null;
}
/** Intelligence per gigabyte: benchmark score in percentage points per GB of weights. */
export function intelligencePerGB(results: TaskResult[], gb: number): number {
  return gb > 0 ? (score(results) * 100) / gb : 0;
}
