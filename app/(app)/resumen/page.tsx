import Link from "next/link";
import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { todayMadrid } from "@/lib/money";
import { AnnualTable, type ReportRow } from "@/components/AnnualTable";

export const metadata = { title: "Detalle mensual" };
type Value = { actual: number | null; planned: number | null };
type Entry = { date: string; kind: string; category_id: string; cents: number };
type Budget = { month_start: string; category_id: string; cents: number };

export default async function Resumen({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { supabase, household } = await getContext();
  if (!can.manage(household!.role)) redirect("/nuevo");
  const input = Number((await searchParams).year);
  const today = todayMadrid();
  const year = input >= 2022 && input <= 2032 && Number.isInteger(input) ? input : Math.min(2032, Math.max(2022, Number(today.slice(0, 4))));
  const id = household!.id;
  const cats = await loadCategories(supabase, false);
  const entries: Entry[] = [], budgets: Budget[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("entries").select("date,kind,category_id,cents")
      .eq("household_id", id).eq("status", "done").gte("date", "2022-01-01")
      .lte("date", today < year + "-12-31" ? today : year + "-12-31")
      .order("date").order("id").range(offset, offset + 999);
    if (error) throw new Error("No se pudieron cargar los movimientos.");
    entries.push(...(data ?? []) as Entry[]);
    if ((data?.length ?? 0) < 1000) break;
  }
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.from("budgets").select("month_start,category_id,cents")
      .eq("household_id", id).gte("month_start", "2022-01-01").lte("month_start", year + "-12-01")
      .order("month_start").order("category_id").range(offset, offset + 999);
    if (error) throw new Error("No se pudieron cargar las previsiones.");
    budgets.push(...(data ?? []) as Budget[]);
    if ((data?.length ?? 0) < 1000) break;
  }
  const activeMonths = new Set<string>(), actual = new Map<string, number>(), planned = new Map<string, number>();
  for (const e of entries) {
    if (!["income", "expense", "refund"].includes(e.kind)) continue;
    const month = e.date.slice(0, 7), key = month + ":" + e.category_id;
    activeMonths.add(month);
    actual.set(key, (actual.get(key) ?? 0) + Number(e.cents) * (e.kind === "refund" ? -1 : 1));
  }
  for (const b of budgets) planned.set(b.month_start.slice(0, 7) + ":" + b.category_id, Number(b.cents));
  const values = new Map<string, Value[]>();
  for (const c of cats) {
    const months: Value[] = [];
    for (let m = 1; m <= 12; m++) {
      let previous: number | null = null;
      for (let y = 2022; y <= year; y++) {
        const month = y + "-" + String(m).padStart(2, "0"), key = month + ":" + c.id;
        const real = activeMonths.has(month) ? (actual.get(key) ?? 0) : null;
        const forecast: number | null = planned.get(key) ?? previous;
        if (y === year) months.push({ actual: real, planned: forecast });
        previous = real ?? forecast;
      }
    }
    values.set(c.id, months);
  }
  function aggregate(ids: string[], net = false): Value[] {
    return Array.from({ length: 12 }, (_, m) => {
      let a = 0, p = 0, hasA = false, hasP = false;
      for (const c of cats.filter(c => ids.includes(c.id))) {
        const v = values.get(c.id)![m], sign = net && c.kind === "expense" ? -1 : 1;
        if (v.actual !== null) { a += sign * v.actual; hasA = true; }
        if (v.planned !== null) { p += sign * v.planned; hasP = true; }
      }
      return { actual: hasA ? a : null, planned: hasP ? p : null };
    });
  }
  const rows: ReportRow[] = [];
  for (const kind of ["income", "expense"] as const) {
    const list = cats.filter(c => c.kind === kind);
    rows.push({ label: kind === "income" ? "Ingresos" : "Gastos", depth: 0, values: aggregate(list.map(c => c.id)) });
    for (const group of [...new Set(list.map(c => c.path[0]))]) {
      const members = list.filter(c => c.path[0] === group);
      rows.push({ label: group, depth: 1, values: aggregate(members.map(c => c.id)) });
      for (const c of members) rows.push({ label: c.path.slice(1).join(" › ") || c.path[0], depth: 2, id: c.id, values: values.get(c.id)! });
    }
  }
  rows.push({ label: "Resultado / balance", depth: 0, values: aggregate(cats.map(c => c.id), true) });
  return <>
    <div className="pagehead"><div><h1>Detalle mensual</h1><p className="muted">Real, previsión y desviación por categoría.</p></div>
      <form><label htmlFor="year">Año </label><select id="year" name="year" defaultValue={year}>
        {Array.from({length: 11}, (_, i) => <option key={i} value={2022+i}>{2022+i}</option>)}
      </select> <button type="submit">Ver</button></form>
    </div>
    <p className="hint">La previsión toma el mismo mes del año anterior por defecto. Puedes editarla en cada categoría. <Link href="/panel">Volver al panel</Link></p>
    <AnnualTable key={year} household={id} year={year} rows={rows} />
  </>;
}
