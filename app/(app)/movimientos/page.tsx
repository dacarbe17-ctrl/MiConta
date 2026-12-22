import Link from "next/link";
import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { EntryList } from "@/components/EntryList";
import type { EntryRow } from "@/components/EntryForm";
import { monthLabel, shiftMonth, todayMadrid, eur } from "@/lib/money";

export const metadata = { title: "Movimientos" };

export default async function Movimientos({ searchParams }: { searchParams: Promise<{ m?: string; q?: string; v?: string; c?: string }> }) {
  const sp = await searchParams;
  const { supabase, household } = await getContext();
  if (!can.manage(household!.role)) redirect("/nuevo");
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : todayMadrid().slice(0, 7);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const categories = await loadCategories(supabase, false);

  let query = supabase.from("entries")
    .select("id,date,kind,category_id,description,cents,notes,status,source,version")
    .eq("household_id", household!.id)
    .gte("date", `${m}-01`).lt("date", `${shiftMonth(m, 1)}-01`)
    .order("date", { ascending: false }).order("created_at", { ascending: false }).limit(500);
  if (!sp.v) query = query.neq("status", "void");
  if (q) query = query.ilike("description", `%${q.replace(/[%_,]/g, " ")}%`);
  if (sp.c) query = query.eq("category_id", sp.c);
  const { data, error } = await query;
  const entries = (data ?? []) as EntryRow[];
  const active = entries.filter((e) => e.status === "done");
  const inc = active.filter((e) => e.kind === "income").reduce((s, e) => s + e.cents, 0);
  const exp = active.filter((e) => e.kind === "expense").reduce((s, e) => s + e.cents, 0)
    - active.filter((e) => e.kind === "refund").reduce((s, e) => s + e.cents, 0);
  const href = (mm: string) => `/movimientos?m=${mm}${q ? `&q=${encodeURIComponent(q)}` : ""}${sp.v ? "&v=1" : ""}`;

  return (
    <>
      <div className="pagehead">
        <div><h1>Movimientos</h1>
          <p className="muted" style={{ margin: 0 }}>Ingresos <strong className="income num">{eur(inc)}</strong> · Gastos <strong className="expense num">{eur(exp)}</strong></p></div>
        <div className="monthnav">
          <Link href={href(shiftMonth(m, -1))} aria-label="Mes anterior">‹</Link>
          <strong>{monthLabel(m)}</strong>
          <Link href={href(shiftMonth(m, 1))} aria-label="Mes siguiente">›</Link>
        </div>
      </div>
      <form className="filters" method="get">
        <input type="hidden" name="m" value={m} />
        <div className="field"><label htmlFor="q">Buscar concepto</label><input id="q" name="q" defaultValue={q} placeholder="Ej.: Mercadona" /></div>
        <div className="field"><label htmlFor="c">Categoría</label>
          <select id="c" name="c" defaultValue={sp.c ?? ""}>
            <option value="">Todas</option>
            {categories.filter((c) => c.active).map((c) => <option key={c.id} value={c.id}>{c.path.join(" › ")}</option>)}
          </select></div>
        <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 48, margin: 0 }}>
          <input type="checkbox" name="v" value="1" defaultChecked={!!sp.v} style={{ width: 22 }} /> Ver anulados</label>
        <button className="btn">Filtrar</button>
      </form>
      {error && <div className="msg err">{error.message}</div>}
      <EntryList household={household!.id} entries={entries} categories={categories} />
      {entries.length === 500 && <p className="hint">Se muestran los 500 primeros movimientos del mes. Afina el filtro para ver el resto.</p>}
    </>
  );
}
