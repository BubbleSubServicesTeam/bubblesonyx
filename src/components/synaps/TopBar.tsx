import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

export function TopBar() {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
      <div className="flex min-w-0 items-baseline gap-3">
        <span className="font-display text-base tracking-[0.4em] holo-text">ONYX</span>
        <span className="hidden truncate text-[10px] uppercase tracking-[0.3em] text-muted-foreground sm:inline">Maximum intelligence · Minimum footprint</span>
      </div>
      <nav className="flex items-center gap-1 text-sm">
        <Link to="/" className="rounded px-3 py-1.5 text-muted-foreground hover:text-foreground" activeProps={{ className: "rounded px-3 py-1.5 bg-accent text-primary" }} activeOptions={{ exact: true }}>Chat</Link>
        <Link to="/lab" className="rounded px-3 py-1.5 text-muted-foreground hover:text-foreground" activeProps={{ className: "rounded px-3 py-1.5 bg-accent text-primary" }}>Lab</Link>
        <span className="ml-2 hidden items-center gap-1 text-[11px] text-muted-foreground md:flex"><ShieldCheck className="h-3.5 w-3.5 text-primary" /> On-device</span>
      </nav>
    </header>
  );
}
