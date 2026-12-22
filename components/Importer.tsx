"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { readSheet } from "read-excel-file/browser";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";
import { balanceFor, classify, parseBankRows, sha256File, type BankRow, type Rule } from "@/lib/bank";
import { eur, fmtDate } from "@/lib/money";
import { catLabel, type Category } from "@/lib/types";

type Line = BankRow & { category: string; skip: boolean; dup: boolean; auto: boolean };

export function Importer({ household, categories, rules }: { household: string; categories: Category[]; rules: Rule[] }) {
  const router = useRouter();
  const [file, setFile] = useState("");
  const [hash, setHash] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [newestFirst, setNewestFirst] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const byKind = useMemo(() => ({
    income: categories.filter((c) => c.kind === "income"), expense: categories.filter((c) => c.kind === "expense"),
  }), [categories]);

  async function onFile(f: File | undefined) {
    setError(""); setDone(""); setLines([]); setErrors([]);
    if (!f) return;
    if (!/\.xlsx$/i.test(f.name)) return setError("Sube un archivo Excel .xlsx.");
    setBusy(true);
    try {
      const buf = await f.arrayBuffer();
      const sheet = (await readSheet(new File([buf], f.name))) as unknown[][];
      const res = await parseBankRows(sheet);
      setErrors(res.errors); setNewestFirst(res.newestFirst); setFile(f.name); setHash(await sha256File(buf));
      let dupSet = new Set<string>();
      if (res.rows.length) {
        const { data, error: e } = await supabaseBrowser().rpc("imported_bank_refs", { target: household, refs: res.rows.map((r) => r.externalId) });
        if (e) throw e;
        dupSet = new Set((data ?? []) as string[]);
      }
      setLines(res.rows.map((r) => {
        const cat = classify(r.concept, r.kind, rules) ?? "";
        return { ...r, category: cat, skip: false, dup: dupSet.has(r.externalId), auto: !!cat };
      }));
    } catch (e) {
      setError(`No he podido leer el archivo: ${friendly(e as { message?: string })}`);
    } finally { setBusy(false); }
  }

  const upd = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, k) => (k === i ? { ...l, ...patch } : l)));
  const todo = lines.filter((l) => !l.dup && !l.skip);
  const missing = todo.filter((l) => !l.category).length;
  const dups = lines.filter((l) => l.dup).length;

  async function run() {
    setError(""); setDone("");
    const bal = balanceFor(todo, newestFirst);
    if (!todo.length) return setError("No hay movimientos nuevos que importar.");
    if (missing) return setError(`Faltan ${missing} movimientos por clasificar (o márcalos como «Excluir»).`);
    if (!bal) return setError("El extracto no trae el saldo de la última operación; no puedo registrar el saldo.");
    setBusy(true);
    const items = todo.map((l) => ({
      kind: l.kind, categoryId: l.category, date: l.date, cents: l.cents, description: l.concept.slice(0, 500),
      notes: [l.info, l.ref1, l.ref2].filter(Boolean).join(" · ").slice(0, 500), externalId: l.externalId, row: l.row,
    }));
    const { data, error: e } = await supabaseBrowser().rpc("import_bank_entries", { target: household, fingerprint: hash, items, balance: bal });
    setBusy(false);
    if (e) return setError(friendly(e));
    const r = data as { imported: number; skipped: number; repeat: boolean };
    if (r.repeat) setDone("Este archivo ya estaba importado: no se ha añadido nada.");
    else setDone(`Importados ${r.imported} movimientos (${r.skipped} ya existían).`);
    setLines([]); router.refresh();
  }

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <label htmlFor="f">Extracto del banco (.xlsx)</label>
        <input id="f" type="file" accept=".xlsx" onChange={(e) => onFile(e.target.files?.[0])} />
        <p className="hint" style={{ marginTop: 8 }}>Formato «Movimientos de cuenta» (cabecera «Fecha Operación»). El mismo archivo no se puede importar dos veces, y los movimientos ya cargados se saltan solos.</p>
      </div>
      {busy && <div className="msg okm">Procesando…</div>}
      {error && <div className="msg err" role="alert">{error}</div>}
      {done && <div className="msg okm" role="status">{done}</div>}
      {errors.length > 0 && <div className="msg err"><strong>Filas con problemas ({errors.length}):</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>{errors.slice(0, 8).map((x) => <li key={x}>{x}</li>)}</ul></div>}

      {lines.length > 0 && (
        <>
          <div className="card" style={{ marginBottom: 16, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
            <div><strong>{file}</strong><div className="hint">{lines.length} filas · {todo.length} a importar · {dups} ya importadas · {missing} sin clasificar</div></div>
            <button className="btn" onClick={run} disabled={busy || missing > 0 || !todo.length}>Importar {todo.length} movimientos</button>
          </div>
          <div className="card tablewrap">
            <table>
              <thead><tr><th>Fecha</th><th>Concepto</th><th className="r">Importe</th><th>Categoría</th><th>Excluir</th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={l.externalId} style={l.dup || l.skip ? { opacity: 0.5 } : undefined}>
                    <td className="num">{fmtDate(l.date)}</td>
                    <td>{l.concept}{l.dup && <> <span className="tag">Ya importado</span></>}{l.auto && !l.dup && <> <span className="tag ok">Regla</span></>}</td>
                    <td className={`r num ${l.kind === "income" ? "income" : "expense"}`}><strong>{l.kind === "income" ? "+" : "−"} {eur(l.cents)}</strong></td>
                    <td style={{ minWidth: 220 }}>
                      {l.dup ? "—" : (
                        <select aria-label={`Categoría de ${l.concept}`} value={l.category} onChange={(e) => upd(i, { category: e.target.value, auto: false })}
                          style={!l.category && !l.skip ? { borderColor: "var(--mc-warning)" } : undefined}>
                          <option value="">Sin clasificar…</option>
                          {byKind[l.kind].map((c) => <option key={c.id} value={c.id}>{catLabel(c)}</option>)}
                        </select>
                      )}
                    </td>
                    <td>{!l.dup && <input type="checkbox" aria-label={`Excluir ${l.concept}`} checked={l.skip} onChange={(e) => upd(i, { skip: e.target.checked })} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
