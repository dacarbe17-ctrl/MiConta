"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { EntryForm, type EntryRow } from "./EntryForm";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";
import { eur, fmtDate } from "@/lib/money";
import { catLabel, type Category } from "@/lib/types";

const KIND = { income: "Ingreso", expense: "Gasto", transfer: "Transferencia", refund: "Devolución" } as const;

export function EntryList({ household, entries, categories }: { household: string; entries: EntryRow[]; categories: Category[] }) {
  const router = useRouter();
  const [edit, setEdit] = useState<EntryRow | null>(null);
  const [error, setError] = useState("");
  const cat = new Map(categories.map((c) => [c.id, c]));

  async function voidEntry(e: EntryRow) {
    if (!confirm(`¿Anular «${e.description}»? Quedará tachado y no contará en los totales.`)) return;
    const { error: err } = await supabaseBrowser().rpc("change_entry", { target: household, entry_id: e.id, expected_version: e.version, replacement: null });
    if (err) setError(friendly(err)); else { setError(""); router.refresh(); }
  }

  if (!entries.length) return <div className="card"><p className="muted" style={{ margin: 0 }}>No hay movimientos con estos filtros.</p></div>;
  return (
    <>
      {error && <div className="msg err" role="alert">{error}</div>}
      <div className="card tablewrap">
        <table>
          <thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th className="r">Importe</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>
            {entries.map((e) => {
              const sign = e.kind === "income" || e.kind === "refund" ? "+" : e.kind === "expense" ? "−" : "";
              const c = e.category_id ? cat.get(e.category_id) : null;
              return (
                <tr key={e.id} className={e.status === "void" ? "void" : ""}>
                  <td className="num">{fmtDate(e.date)}</td>
                  <td>{e.description}{e.status === "planned" && <> <span className="tag warn">Previsto</span></>}{e.source === "excel" && <> <span className="tag">Excel</span></>}
                    {e.notes && <div className="hint">{e.notes}</div>}</td>
                  <td>{c ? catLabel(c) : <span className="muted">{KIND[e.kind]}</span>}</td>
                  <td className={`r num ${e.kind === "income" || e.kind === "refund" ? "income" : "expense"}`}><strong>{sign} {eur(e.cents)}</strong></td>
                  <td className="r" style={{ whiteSpace: "nowrap" }}>
                    {e.status !== "void" && (
                      <>
                        {(e.kind === "income" || e.kind === "expense") && <button className="btn ghost small" onClick={() => setEdit(e)}>Editar</button>}{" "}
                        <button className="btn danger small" onClick={() => voidEntry(e)}>Anular</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {edit && (
        <div className="sheetbg" onClick={() => setEdit(null)}>
          <div className="sheet" role="dialog" aria-label="Editar movimiento" onClick={(ev) => ev.stopPropagation()}>
            <h2>Editar movimiento</h2>
            <EntryForm household={household} categories={categories} entry={edit} onDone={() => setEdit(null)} />
          </div>
        </div>
      )}
    </>
  );
}
