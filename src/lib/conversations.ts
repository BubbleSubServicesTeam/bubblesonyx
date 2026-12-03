export type ChatMsg = {
  role: "user" | "assistant";
  content: string;
  meta?: { model?: string; ttftMs?: number; tokPerSec?: number; local?: boolean; calcs?: number; verify?: string };
};
export type Conversation = { id: string; title: string; updatedAt: number; messages: ChatMsg[] };
const KEY = "synaps.conversations";

export function loadConversations(): Conversation[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Conversation[]).sort((a, b) => b.updatedAt - a.updatedAt); } catch { return []; }
}
export function saveConversations(list: Conversation[]) { localStorage.setItem(KEY, JSON.stringify(list)); }
export function newConversation(): Conversation { return { id: crypto.randomUUID(), title: "New chat", updatedAt: Date.now(), messages: [] }; }
export function titleFrom(text: string) { const t = text.trim().replace(/\s+/g, " "); return t.length > 40 ? t.slice(0, 40) + "…" : t || "New chat"; }
