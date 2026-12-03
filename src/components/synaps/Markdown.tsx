import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";
import { useState, type ReactNode } from "react";

function CodeBlock({ children, lang }: { children: ReactNode; lang: string }) {
  const [done, setDone] = useState(false);
  const text = String(children).replace(/\n$/, "");
  return (
    <div className="my-3 overflow-hidden rounded-md border border-border bg-secondary/60">
      <div className="flex items-center justify-between border-b border-border px-3 py-1 text-[11px] uppercase tracking-widest text-muted-foreground">
        <span>{lang || "code"}</span>
        <button aria-label="Copy code" onClick={() => { void navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200); }} className="hover:text-primary">
          {done ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed"><code>{text}</code></pre>
    </div>
  );
}

export function Markdown({ text }: { text: string }) {
  return (
    <div className="prose-synaps">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children }) {
            const lang = /language-(\w+)/.exec(className ?? "")?.[1];
            const inline = !lang && !String(children).includes("\n");
            return inline ? <code className="rounded bg-secondary px-1 py-0.5 font-mono text-[0.9em] text-primary">{children}</code> : <CodeBlock lang={lang ?? ""}>{children}</CodeBlock>;
          },
          pre({ children }) { return <>{children}</>; },
          a({ href, children }) { return <a href={href} target="_blank" rel="noreferrer" className="text-primary underline">{children}</a>; },
        }}
      >{text}</ReactMarkdown>
    </div>
  );
}
