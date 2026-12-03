export type AvatarState =
  | "booting"
  | "materializing"
  | "idle"
  | "listening"
  | "processing"
  | "speaking"
  | "error"
  | "shutdown";

export type Quality = "high" | "lite";
