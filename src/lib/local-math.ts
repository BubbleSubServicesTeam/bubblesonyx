// Safe arithmetic evaluator used for exact local computation (no eval).
// Supports + - * / % ^, parentheses, decimals, unary minus, sqrt/abs/ln/log/sin/cos/tan, pi, e.
type Tok = { t: "n"; v: number } | { t: "o"; v: string } | { t: "f"; v: string };
const FNS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, log: Math.log10, sin: Math.sin, cos: Math.cos, tan: Math.tan,
  floor: Math.floor, ceil: Math.ceil, round: Math.round,
};

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  const s = src.replace(/×/g, "*").replace(/÷/g, "/").replace(/,(?=\d{3})/g, "");
  let i = 0;
  while (i < s.length) {
    const c = s[i]!;
    if (/\s/.test(c)) { i++; continue; }
    const num = /^\d*\.?\d+(e[+-]?\d+)?/i.exec(s.slice(i));
    if (num) { out.push({ t: "n", v: parseFloat(num[0]) }); i += num[0].length; continue; }
    const id = /^[a-z]+/i.exec(s.slice(i));
    if (id) {
      const w = id[0].toLowerCase();
      if (w === "pi") out.push({ t: "n", v: Math.PI });
      else if (w === "e") out.push({ t: "n", v: Math.E });
      else if (FNS[w]) out.push({ t: "f", v: w });
      else throw new Error(`Unknown name ${w}`);
      i += id[0].length; continue;
    }
    if ("+-*/%^()".includes(c)) { out.push({ t: "o", v: c }); i++; continue; }
    throw new Error(`Unexpected ${c}`);
  }
  return out;
}

export function evaluate(expr: string): number {
  const toks = tokenize(expr);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => { const k = peek(); return k?.t === "o" && k.v === v; };
  const primary = (): number => {
    const k = toks[p++];
    if (!k) throw new Error("Unexpected end");
    if (k.t === "n") return k.v;
    if (k.t === "f") { const fn = FNS[k.v]!; return fn(primary()); }
    if (k.v === "(") { const v = add(); if (!isOp(")")) throw new Error("Missing )"); p++; return v; }
    if (k.v === "-") return -unary();
    if (k.v === "+") return unary();
    throw new Error(`Unexpected ${k.v}`);
  };
  const unary = (): number => primary();
  const pow = (): number => { const b = unary(); if (isOp("^")) { p++; return Math.pow(b, pow()); } return b; };
  const mul = (): number => {
    let v = pow();
    while (isOp("*") || isOp("/") || isOp("%")) { const o = (toks[p++] as { v: string }).v; const r = pow(); v = o === "*" ? v * r : o === "/" ? v / r : v % r; }
    return v;
  };
  const add = (): number => {
    let v = mul();
    while (isOp("+") || isOp("-")) { const o = (toks[p++] as { v: string }).v; const r = mul(); v = o === "+" ? v + r : v - r; }
    return v;
  };
  const v = add();
  if (p !== toks.length) throw new Error("Trailing input");
  if (!Number.isFinite(v)) throw new Error("Not a finite number");
  return v;
}

export function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : String(parseFloat(n.toPrecision(12)));
}

/** Replace every [[calc: expr]] tag the model wrote with the exact local result. */
export function resolveCalcTags(text: string): { text: string; count: number } {
  let count = 0;
  const out = text.replace(/\[\[calc:\s*([^\]]+?)\s*\]\]/gi, (_m, expr: string) => {
    try { count++; return `${expr} = **${formatNumber(evaluate(expr))}**`; } catch { return `${expr} (could not compute)`; }
  });
  return { text: out, count };
}

/** If a user message is a pure arithmetic expression, return its exact value. */
export function directMath(msg: string): string | null {
  const m = msg.trim().replace(/^(what is|what's|calculate|compute)\s+/i, "").replace(/[?=\s]+$/, "");
  if (!/\d/.test(m) || !/^[\d\s.+\-*/%^()×÷,a-z]+$/i.test(m) || /[a-z]{2,}/i.test(m.replace(/sqrt|abs|ln|log|sin|cos|tan|pi|floor|ceil|round/gi, ""))) return null;
  try { return formatNumber(evaluate(m)); } catch { return null; }
}
