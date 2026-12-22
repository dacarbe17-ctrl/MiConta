// Lectura y clasificación de extractos bancarios (formato Plantilla-MiConta.xlsx). Lógica pura, sin dependencias de UI.
export type Cell = unknown;
export type BankRow = {
  row: number; date: string; valueDate: string | null; concept: string; cents: number; currency: string;
  balanceCents: number | null; code: string; doc: string; ref1: string; ref2: string; info: string;
  kind: "income" | "expense"; externalId: string;
};
export type Rule = { kind: "income" | "expense"; match_type: "contains" | "starts_with"; pattern: string; category_id: string; priority: number };

const norm = (s: unknown) =>
  String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
export const normText = norm;

export function toIsoDate(v: Cell): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === "string") {
    const m = v.trim().match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v.trim())) return v.trim();
  }
  return null;
}

export function toCents(v: Cell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v * 100) : null;
  if (typeof v !== "string") return null;
  let s = v.replace(/[€\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export async function sha256File(bytes: ArrayBuffer) {
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const HEADERS = {
  date: "fecha operacion", valueDate: "fecha valor", concept: "concepto", amount: "importe", currency: "divisa",
  balance: "saldo", code: "codigo", doc: "numero de documento", ref1: "referencia 1", ref2: "referencia 2", info: "informacion adicional",
};

export type ParseResult = { rows: BankRow[]; errors: string[]; newestFirst: boolean };

export async function parseBankRows(sheet: Cell[][]): Promise<ParseResult> {
  const errors: string[] = [];
  const h = sheet.findIndex((r) => r?.some((c) => norm(c) === HEADERS.date));
  if (h < 0) return { rows: [], errors: ["No encuentro la cabecera «Fecha Operación». ¿Es el extracto correcto?"], newestFirst: true };
  const head = sheet[h].map(norm);
  const col = (name: string, from = 0) => head.indexOf(name, from);
  const c = {
    date: col(HEADERS.date), valueDate: col(HEADERS.valueDate), concept: col(HEADERS.concept), amount: col(HEADERS.amount),
    currency: col(HEADERS.currency), balance: col(HEADERS.balance), code: col(HEADERS.code), doc: col(HEADERS.doc),
    ref1: col(HEADERS.ref1), ref2: col(HEADERS.ref2), info: col(HEADERS.info),
  };
  if (c.concept < 0 || c.amount < 0) return { rows: [], errors: ["Faltan las columnas «Concepto» o «Importe»."], newestFirst: true };
  const text = (r: Cell[], i: number) => (i < 0 ? "" : String(r[i] ?? "").trim());

  const seen = new Map<string, number>();
  const rows: BankRow[] = [];
  for (let i = h + 1; i < sheet.length; i++) {
    const r = sheet[i] ?? [];
    if (r.every((x) => x === null || x === undefined || String(x).trim() === "")) continue;
    const line = i + 1;
    const date = toIsoDate(r[c.date]);
    const cents = toCents(r[c.amount]);
    if (!date) { errors.push(`Fila ${line}: fecha no válida.`); continue; }
    if (cents === null || cents === 0) { errors.push(`Fila ${line}: importe no válido.`); continue; }
    const currency = (text(r, c.currency) || "EUR").toUpperCase();
    if (currency !== "EUR") { errors.push(`Fila ${line}: divisa ${currency} no soportada (solo EUR).`); continue; }
    const concept = text(r, c.concept);
    if (!concept) { errors.push(`Fila ${line}: concepto vacío.`); continue; }
    const balanceCents = c.balance >= 0 ? toCents(r[c.balance]) : null;
    const base = [date, toIsoDate(r[c.valueDate]) ?? "", norm(concept), cents, balanceCents ?? "", text(r, c.code), text(r, c.doc), text(r, c.ref1), text(r, c.ref2), norm(text(r, c.info))].join("|");
    const hash = await sha256Hex(base);
    const n = (seen.get(hash) ?? 0) + 1;
    seen.set(hash, n);
    rows.push({
      row: line, date, valueDate: toIsoDate(r[c.valueDate]), concept, cents: Math.abs(cents), currency, balanceCents,
      code: text(r, c.code), doc: text(r, c.doc), ref1: text(r, c.ref1), ref2: text(r, c.ref2), info: text(r, c.info),
      kind: cents > 0 ? "income" : "expense", externalId: `banco:${hash}:${n}`,
    });
  }
  const newestFirst = rows.length < 2 || rows[0].date >= rows[rows.length - 1].date;
  return { rows, errors, newestFirst };
}

/** Primera regla que encaja: mayor prioridad y, a igualdad, patrón más largo. */
export function classify(concept: string, kind: "income" | "expense", rules: Rule[]): string | null {
  const t = norm(concept);
  const sorted = rules.filter((r) => r.kind === kind).sort((a, b) => b.priority - a.priority || b.pattern.length - a.pattern.length);
  for (const r of sorted) {
    const p = norm(r.pattern);
    if (!p) continue;
    if (r.match_type === "starts_with" ? t.startsWith(p) : t.includes(p)) return r.category_id;
  }
  return null;
}

/** Saldo a registrar: el de la última operación del día más reciente entre las filas importadas. */
export function balanceFor(rows: BankRow[], newestFirst: boolean): { date: string; cents: number } | null {
  if (!rows.length) return null;
  const max = rows.reduce((m, r) => (r.date > m ? r.date : m), rows[0].date);
  const same = rows.filter((r) => r.date === max && r.balanceCents !== null);
  if (!same.length) return null;
  const pick = newestFirst ? same[0] : same[same.length - 1];
  return { date: max, cents: pick.balanceCents! };
}
