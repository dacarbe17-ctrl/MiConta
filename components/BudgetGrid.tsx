"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";
import { parseEuros } from "@/lib/money";

type Row = { id: string; group: string; label: string; cents: number | null };

export function BudgetGrid({ household, month, rows }: { household: string; month: string; rows: Row[] }) {
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(rows.map((r) => [r.id, r.cents === null ? "" : (r.cents / 100).toFixed(2).replace(".", ",")])));
  const [state, setState] = useState<Record<string, "ok" | "err" | "…">>({});
  const [error, setError] = useState("");

  async function save(id: string) {
    const raw = vals[id].trim();
    const cents = raw === "" ? null : parseEuros(raw);
    if (raw !== "" && (cents === null || cents < 0)) { setState((s) => ({ ...s, [id]: "err" })); return setError("Importe no válido."); }
    setState((s) => ({ ...s, [id]: "…" })); setError("");
    const { error: e } = await supabaseBrowser().rpc("save_budget", { target: household, category: id, period: `${month}-01`, amount: cents });
    if (e) { setState((s) => ({ ...s, [id]: "err" })); setError(friendly(e)); } else setState((s) => ({ ...s, [id]: "ok" }));
  }

  const groups = [...new Set(rows.map((r) => r.group))];
  const total = Object.values(vals).reduce((s, v) => s + (parseEuros(v) ?? 0), 0);
  return (
    <>
      {error && <div className="msg err" role="alert">{error}</div>}
      <div className="card">
        {groups.map((g) => (
          <section key={g} style={{ marginBottom: 18 }}>
            <h2>{g}</h2>
            {rows.filter((r) => r.group === g).map((r) => (
              <div key={r.id} style={{ display: "grid", gridTemplateColumns: "1fr 140px 28px", gap: 10, alignItems: "center", marginBottom: 8 }}>
                <label htmlFor={`b-${r.id}`} style={{ margin: 0, fontWeight: 500 }}>{r.label}</label>
                <input id={`b-${r.id}`} inputMode="decimal" placeholder="—" value={vals[r.id]} style={{ textAlign: "right" }}
                  onChange={(e) => { setVals((v) => ({ ...v, [r.id]: e.target.value })); setState((s) => ({ ...s, [r.id]: undefined as never })); }}
                  onBlur={() => save(r.id)} />
                <span aria-live="polite" className={state[r.id] === "ok" ? "income" : "expense"}>{state[r.id] === "ok" ? "✓" : state[r.id] === "err" ? "!" : state[r.id] ?? ""}</span>
              </div>
            ))}
          </section>
        ))}
        <p className="hint" style={{ margin: 0 }}>Total presupuestado: <strong className="num">{(total / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" })}</strong>. Se guarda al salir de cada casilla. Vacío = sin presupuesto.</p>
      </div>
    </>
  );
}
