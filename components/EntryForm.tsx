"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";
import { parseEuros, todayMadrid } from "@/lib/money";
import { catLabel, type Category } from "@/lib/types";

export type EntryRow = {
  id: string; date: string; kind: "income" | "expense" | "transfer" | "refund"; category_id: string | null;
  description: string; cents: number; notes: string; status: "done" | "planned" | "void"; source: string; version: number;
};

export function EntryForm({ household, categories, entry, onDone }: {
  household: string; categories: Category[]; entry?: EntryRow; onDone?: () => void;
}) {
  const router = useRouter();
  const editing = !!entry;
  const [kind, setKind] = useState<"income" | "expense">(entry && (entry.kind === "income" || entry.kind === "expense") ? entry.kind : "expense");
  const [category, setCategory] = useState(entry?.category_id ?? "");
  const [amount, setAmount] = useState(entry ? (entry.cents / 100).toFixed(2).replace(".", ",") : "");
  const [date, setDate] = useState(entry?.date ?? todayMadrid());
  const [desc, setDesc] = useState(entry?.description ?? "");
  const [notes, setNotes] = useState(entry?.notes ?? "");
  const [status, setStatus] = useState<"done" | "planned">(entry && entry.status === "planned" ? "planned" : "done");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [newId, setNewId] = useState(() => crypto.randomUUID());

  const options = useMemo(() => categories.filter((c) => c.kind === kind), [categories, kind]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSaved("");
    const cents = parseEuros(amount);
    if (!cents || cents < 1) return setError("Introduce un importe válido, por ejemplo 12,50.");
    if (!category) return setError("Elige una categoría.");
    if (!desc.trim()) return setError("Escribe un concepto.");
    if (status === "done" && date > todayMadrid()) return setError("Un movimiento realizado no puede tener fecha futura. Márcalo como «Previsto».");
    setBusy(true);
    const sb = supabaseBrowser();
    const item = { kind, categoryId: category, date, description: desc.trim(), cents, notes: notes.trim(), status };
    const { error: err } = editing
      ? await sb.rpc("change_entry", { target: household, entry_id: entry!.id, expected_version: entry!.version, replacement: item })
      : await sb.rpc("record_entry", { target: household, item: { ...item, id: newId } });
    setBusy(false);
    if (err) return setError(friendly(err));
    if (editing) { onDone?.(); router.refresh(); return; }
    setSaved(`Guardado: ${desc.trim()} (${amount} €)`);
    setAmount(""); setDesc(""); setNotes(""); setNewId(crypto.randomUUID());
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="field">
        <div className="seg" role="group" aria-label="Tipo de movimiento">
          <button type="button" className="exp" aria-pressed={kind === "expense"} onClick={() => { setKind("expense"); setCategory(""); }}>Gasto</button>
          <button type="button" aria-pressed={kind === "income"} onClick={() => { setKind("income"); setCategory(""); }}>Ingreso</button>
        </div>
      </div>
      <div className="field"><label htmlFor="amount">Importe (€)</label>
        <input id="amount" inputMode="decimal" autoComplete="off" placeholder="0,00" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ fontSize: "1.4rem", fontWeight: 800 }} /></div>
      <div className="field"><label htmlFor="cat">Categoría</label>
        <select id="cat" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Elige…</option>
          {options.map((c) => <option key={c.id} value={c.id}>{catLabel(c)}</option>)}
        </select></div>
      <div className="field"><label htmlFor="desc">Concepto</label>
        <input id="desc" maxLength={500} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Ej.: Compra semanal" /></div>
      <div className="row">
        <div className="field"><label htmlFor="date">Fecha</label>
          <input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="field"><label htmlFor="st">Estado</label>
          <select id="st" value={status} onChange={(e) => setStatus(e.target.value as "done" | "planned")}>
            <option value="done">Realizado</option><option value="planned">Previsto</option>
          </select></div>
      </div>
      <div className="field"><label htmlFor="notes">Notas (opcional)</label>
        <input id="notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} /></div>
      {error && <div className="msg err" role="alert">{error}</div>}
      {saved && <div className="msg okm" role="status">{saved}</div>}
      <div style={{ display: "flex", gap: 12 }}>
        <button className="btn" disabled={busy} style={{ flex: 1 }}>{busy ? "Guardando…" : editing ? "Guardar cambios" : "Guardar"}</button>
        {editing && <button type="button" className="btn ghost" onClick={onDone}>Cancelar</button>}
      </div>
    </form>
  );
}
