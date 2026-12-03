import type { ChatCompletionMessageParam } from "@mlc-ai/web-llm";

export type Effort = "low" | "medium" | "high";
export const EFFORT: Record<Effort, { label: string; maxTokens: number; hint: string }> = {
  low: { label: "Fast", maxTokens: 512, hint: "Short direct answers" },
  medium: { label: "Balanced", maxTokens: 1200, hint: "Brief step-by-step reasoning" },
  high: { label: "Deep", maxTokens: 2500, hint: "Structured solving + exact local maths" },
};

const BASE = "You are ONYX, a private AI assistant running entirely on the user's device. Be accurate, clear and honest; say when you are unsure. Use Markdown and fenced code blocks when useful.";

export function systemPrompt(effort: Effort, thinkingModel: boolean): string {
  let s = BASE;
  if (effort === "low") s += " Answer concisely and directly.";
  if (effort === "medium") s += " For non-trivial questions, reason briefly step by step before the final answer.";
  if (effort === "high") s += " For problems, work in sections: **Understand**, **Plan**, **Solve**, **Check**, then **Answer**. For any arithmetic write it as [[calc: expression]] (e.g. [[calc: 347*29]]) — the app replaces it with the exact result computed locally.";
  if (thinkingModel && effort === "low") s += " /no_think";
  return s;
}

export function verifyMessages(question: string, answer: string): ChatCompletionMessageParam[] {
  return [
    { role: "system", content: "You are a careful reviewer. Check the answer for factual, logical or arithmetic mistakes. If it is correct reply exactly 'VERIFIED' and one short sentence why. Otherwise reply 'ISSUE:' followed by the correction. /no_think" },
    { role: "user", content: `Question:\n${question}\n\nAnswer:\n${answer}` },
  ];
}

export const stripThink = (t: string) => t.replace(/<think>[\s\S]*?(<\/think>|$)/g, "").trim();
export const thinkText = (t: string) => /<think>([\s\S]*?)(<\/think>|$)/.exec(t)?.[1]?.trim() ?? "";
