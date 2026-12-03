// Catalog of browser-compatible models (WebLLM / MLC format). Sizes are approximate
// download sizes of the weight shards; the lab measures real storage after download.
export type Quant = "q0f16" | "q0f32" | "q4f16_1" | "q4f32_1" | "q3f16_1" | "custom";

export type ModelEntry = {
  id: string;
  family: string;
  params: number; // billions
  quant: Quant;
  bits: number; // weight bits
  approxGB: number;
  thinking?: boolean;
  custom?: { modelUrl: string; libUrl: string };
};

export const BUILTIN_MODELS: ModelEntry[] = [
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", family: "Qwen2.5 0.5B", params: 0.5, quant: "q4f16_1", bits: 4, approxGB: 0.28 },
  { id: "Qwen2.5-0.5B-Instruct-q0f16-MLC", family: "Qwen2.5 0.5B", params: 0.5, quant: "q0f16", bits: 16, approxGB: 1.0 },
  { id: "Qwen3-0.6B-q4f16_1-MLC", family: "Qwen3 0.6B", params: 0.6, quant: "q4f16_1", bits: 4, approxGB: 0.34, thinking: true },
  { id: "Llama-3.2-1B-Instruct-q4f16_1-MLC", family: "Llama 3.2 1B", params: 1.2, quant: "q4f16_1", bits: 4, approxGB: 0.7 },
  { id: "Llama-3.2-1B-Instruct-q0f16-MLC", family: "Llama 3.2 1B", params: 1.2, quant: "q0f16", bits: 16, approxGB: 2.5 },
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", family: "Qwen2.5 1.5B", params: 1.5, quant: "q4f16_1", bits: 4, approxGB: 0.87 },
  { id: "Qwen3-1.7B-q4f16_1-MLC", family: "Qwen3 1.7B", params: 1.7, quant: "q4f16_1", bits: 4, approxGB: 0.98, thinking: true },
  { id: "SmolLM2-1.7B-Instruct-q4f16_1-MLC", family: "SmolLM2 1.7B", params: 1.7, quant: "q4f16_1", bits: 4, approxGB: 0.95 },
  { id: "gemma-2-2b-it-q4f16_1-MLC", family: "Gemma 2 2B", params: 2.6, quant: "q4f16_1", bits: 4, approxGB: 1.45 },
  { id: "Qwen2.5-3B-Instruct-q4f16_1-MLC", family: "Qwen2.5 3B", params: 3.1, quant: "q4f16_1", bits: 4, approxGB: 1.75 },
  { id: "Llama-3.2-3B-Instruct-q4f16_1-MLC", family: "Llama 3.2 3B", params: 3.2, quant: "q4f16_1", bits: 4, approxGB: 1.8 },
  { id: "Qwen3-4B-q4f16_1-MLC", family: "Qwen3 4B", params: 4.0, quant: "q4f16_1", bits: 4, approxGB: 2.3, thinking: true },
];

export const DEFAULT_MODEL = "Qwen3-1.7B-q4f16_1-MLC";
const LS_CUSTOM = "synaps.customModels";

export function loadCustomModels(): ModelEntry[] {
  try { return JSON.parse(localStorage.getItem(LS_CUSTOM) ?? "[]") as ModelEntry[]; } catch { return []; }
}
export function saveCustomModels(list: ModelEntry[]) { localStorage.setItem(LS_CUSTOM, JSON.stringify(list)); }
export function allModels(): ModelEntry[] { return [...BUILTIN_MODELS, ...loadCustomModels()]; }
export function findModel(id: string): ModelEntry | undefined { return allModels().find((m) => m.id === id); }
