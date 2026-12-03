// Browser-only wrapper around WebLLM. Import this module only from client code paths.
import type { ChatCompletionMessageParam, MLCEngineInterface, AppConfig } from "@mlc-ai/web-llm";
import { allModels, type ModelEntry } from "./models";

type WebLLM = typeof import("@mlc-ai/web-llm");
let lib: WebLLM | null = null;
let engine: MLCEngineInterface | null = null;
let loadedId: string | null = null;
const getLib = async () => (lib ??= await import("@mlc-ai/web-llm"));

export type Hardware = { webgpu: boolean; adapter: string; f16: boolean; maxBufferMB: number | null; deviceMemoryGB: number | null; cores: number | null };

export async function detectHardware(): Promise<Hardware> {
  const nav = navigator as Navigator & { gpu?: { requestAdapter(): Promise<null | { features: Set<string>; limits: { maxBufferSize: number }; info?: { vendor?: string; architecture?: string; description?: string } }> }; deviceMemory?: number };
  const hw: Hardware = { webgpu: false, adapter: "none", f16: false, maxBufferMB: null, deviceMemoryGB: nav.deviceMemory ?? null, cores: nav.hardwareConcurrency ?? null };
  if (!nav.gpu) return hw;
  try {
    const a = await nav.gpu.requestAdapter();
    if (!a) return hw;
    hw.webgpu = true;
    hw.f16 = a.features.has("shader-f16");
    hw.maxBufferMB = Math.round(a.limits.maxBufferSize / 1048576);
    hw.adapter = [a.info?.vendor, a.info?.architecture, a.info?.description].filter(Boolean).join(" ") || "WebGPU adapter";
  } catch { /* no adapter */ }
  return hw;
}

async function appConfig(): Promise<AppConfig> {
  const w = await getLib();
  const custom = allModels().filter((m): m is ModelEntry & { custom: NonNullable<ModelEntry["custom"]> } => !!m.custom);
  return { ...w.prebuiltAppConfig, model_list: [...w.prebuiltAppConfig.model_list, ...custom.map((m) => ({ model: m.custom.modelUrl, model_id: m.id, model_lib: m.custom.libUrl }))] };
}

export async function storageUsageBytes(): Promise<number | null> {
  try { return (await navigator.storage.estimate()).usage ?? null; } catch { return null; }
}

export async function isCached(id: string): Promise<boolean> {
  const w = await getLib();
  try { return await w.hasModelInCache(id, await appConfig()); } catch { return false; }
}
export async function deleteModel(id: string) {
  const w = await getLib();
  if (loadedId === id) { await engine?.unload(); loadedId = null; }
  await w.deleteModelAllInfoInCache(id, await appConfig());
}

export function currentModel() { return loadedId; }

export async function loadModel(id: string, onProgress: (p: { progress: number; text: string }) => void) {
  const w = await getLib();
  if (loadedId === id && engine) return;
  try { await navigator.storage.persist(); } catch { /* optional */ }
  const cfg = { appConfig: await appConfig(), initProgressCallback: onProgress };
  if (!engine) {
    engine = await w.CreateWebWorkerMLCEngine(new Worker(new URL("./llm.worker.ts", import.meta.url), { type: "module" }), id, cfg);
  } else {
    engine.setAppConfig(cfg.appConfig);
    engine.setInitProgressCallback(onProgress);
    await engine.reload(id);
  }
  loadedId = id;
}

export type GenStats = { ttftMs: number; tokens: number; tokPerSec: number; ms: number };

export async function generate(
  messages: ChatCompletionMessageParam[],
  opts: { maxTokens: number; temperature: number; onDelta?: (full: string) => void; signal?: AbortSignal },
): Promise<{ text: string; stats: GenStats }> {
  if (!engine) throw new Error("No model loaded");
  const t0 = performance.now();
  let first = 0; let text = ""; let tokens = 0;
  const stream = await engine.chat.completions.create({ messages, stream: true, max_tokens: opts.maxTokens, temperature: opts.temperature, stream_options: { include_usage: true } });
  for await (const chunk of stream) {
    if (opts.signal?.aborted) { engine.interruptGenerate(); break; }
    const d = chunk.choices[0]?.delta?.content ?? "";
    if (d) { if (!first) first = performance.now() - t0; text += d; opts.onDelta?.(text); }
    if (chunk.usage) tokens = chunk.usage.completion_tokens;
  }
  const ms = performance.now() - t0;
  const decodeMs = Math.max(1, ms - first);
  return { text, stats: { ttftMs: Math.round(first), tokens, tokPerSec: tokens ? +(tokens / (decodeMs / 1000)).toFixed(1) : 0, ms: Math.round(ms) } };
}

export function heapMB(): number | null {
  const m = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return m ? Math.round(m.usedJSHeapSize / 1048576) : null;
}
