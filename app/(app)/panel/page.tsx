import Link from "next/link";
import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { MonthlyChart } from "@/components/MonthlyChart";
import { eur, fmtDate, monthLabel, shiftMonth, todayMadrid } from "@/lib/money";

export const metadata = { title: "Panel" };

type Summary = { income: number; expense: number; lines: { categoryId: string; cents: number; count: number }[] };
type Annual = {
  asOf: string; firstYear: number;
  balance: { date: string; cents: number; source: string } | null;
  months: { month: string; actual: { income: number; expense: number } }[];
};

export default async function Panel({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const { supabase, household } = await getContext();
  if (!can.dashboard(household!.role)) redirect("/nuevo");
  const today = todayMadrid();
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") && sp.m! <= today.slice(0, 7) ? sp.m! : today.slice(0, 7);
  const year = Number(m.slice(0, 4));
  const id = household!.id;

  const [sumR, annR, cats, budR] = await Promise.all([
    supabase.rpc("month_summary", { target: id, month_start: `${m}-01` }),
    supabase.rpc("annual_report", { target: id, exercise: year }),
    loadCategories(supabase, false),
    supabase.from("budgets").select("category_id,cents").eq("household_id", id).eq("month_start", `${m}-01`),
  ]);
  const sum = (sumR.data ?? { income: 0, expense: 0, lines: [] }) as Summary;
  const ann = annR.data as Annual | null;
  const budgets = new Map<string, number>((budR.data ?? []).map((b: { category_id: string; cents: number }) => [b.category_id, Number(b.cents)]));
  const catById = new Map(cats.map((c) => [c.id, c]));

  const saving = sum.income - sum.expense;
  const rate = sum.income > 0 ? Math.round((saving / sum.income) * 100) : null;

  // Agrupar por primer nivel
  type G = { name: string; total: number; items: { id: string; label: string; cents: number; budget?: number }[] };
  const group = (kind: "income" | "expense") => {
    const g = new Map<string, G>();
    for (const l of sum.lines) {
      const c = catById.get(l.categoryId);
      if (!c || c.kind !== kind) continue;
      const key = c.path[0];
      const e = g.get(key) ?? { name: key, total: 0, items: [] };
      e.total += Number(l.cents);
      e.items.push({ id: c.id, label: c.path.slice(1).join(" › ") || c.path[0], cents: Number(l.cents), budget: budgets.get(c.id) });
      g.set(key, e);
    }
    return [...g.values()].sort((a, b) => b.total - a.total);
  };
  const exp = group("expense"), inc = group("income");
  const budgetTotal = [...budgets.values()].reduce((a, b) => a + b, 0);
  const maxExp = Math.max(1, ...exp.map((g) => g.total));

  const months = (ann?.months ?? []).map((x) => ({ month: x.month, income: Number(x.actual?.income ?? 0), expense: Number(x.actual?.expense ?? 0) }));
  const err = sumR.error?.message || annR.error?.message;

  return (
    <>
      <div className="pagehead">
        <div><h1>Panel de resultados</h1><p className="muted" style={{ margin: 0 }}>{household!.name}</p></div>
        <div className="monthnav">
          <Link href={`/panel?m=${shiftMonth(m, -1)}`} aria-label="Mes anterior">‹</Link>
          <strong>{monthLabel(m)}</strong>
          {m < today.slice(0, 7) ? <Link href={`/panel?m=${shiftMonth(m, 1)}`} aria-label="Mes siguiente">›</Link> : <span style={{ minWidth: 48 }} />}
        </div>
      </div>
      {err && <div className="msg err">{err}</div>}

      <div className="grid kpis">
        <div className="card kpi"><div className="label">Ingresos</div><div className="value income">{eur(sum.income)}</div></div>
        <div className="card kpi"><div className="label">Gastos</div><div className="value expense">{eur(sum.expense)}</div>
          {budgetTotal > 0 && <div className="sub">Presupuesto {eur(budgetTotal)}</div>}</div>
        <div className="card kpi"><div className="label">Ahorro del mes</div>
          <div className={`value ${saving >= 0 ? "income" : "expense"}`}>{saving >= 0 ? "+" : "−"} {eur(Math.abs(saving))}</div>
          <div className="sub">{rate === null ? "Sin ingresos" : `${rate} % de los ingresos`}</div></div>
        <div className="card kpi"><div className="label">Saldo en cuenta</div>
          <div className="value">{ann?.balance ? eur(ann.balance.cents) : "—"}</div>
          <div className="sub">{ann?.balance ? `A ${fmtDate(ann.balance.date)}` : "Sin saldo registrado"}</div></div>
      </div>

      <p><Link href={`/resumen?year=${year}`}>Abrir detalle mensual y descargar Excel</Link></p>
      <div className="card" style={{ marginBottom: 20 }}>
        <h2>Ingresos y gastos de {year}</h2>
        {months.length ? <MonthlyChart data={months} /> : <p className="muted">Sin datos.</p>}
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(320px,1fr))" }}>
        <div className="card">
          <h2>Gastos por categoría</h2>
          {!exp.length && <p className="muted">No hay gastos este mes.</p>}
          {exp.map((g) => (
            <details key={g.name} style={{ marginBottom: 12 }}>
              <summary style={{ cursor: "pointer", listStyle: "none" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>{g.name}</strong><span className="num expense"><strong>{eur(g.total)}</strong></span></div>
                <div className="bar"><i style={{ width: `${(g.total / maxExp) * 100}%` }} /></div>
              </summary>
              <table style={{ marginTop: 6 }}><tbody>
                {g.items.sort((a, b) => b.cents - a.cents).map((it) => {
                  const over = it.budget !== undefined && it.cents > it.budget;
                  return (
                    <tr key={it.id}><td>{it.label}{it.budget !== undefined && <div className="hint">Presupuesto {eur(it.budget)} {over && <span className="tag bad">Superado</span>}</div>}</td>
                      <td className="r num">{eur(it.cents)}</td></tr>
                  );
                })}
              </tbody></table>
            </details>
          ))}
        </div>
        <div className="card">
          <h2>Ingresos por concepto</h2>
          {!inc.length && <p className="muted">No hay ingresos este mes.</p>}
          {inc.map((g) => (
            <div key={g.name} style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><strong>{g.name}</strong><span className="num income"><strong>{eur(g.total)}</strong></span></div>
              {g.items.length > 1 || g.items[0].label !== g.name ? (
                <table><tbody>{g.items.map((it) => <tr key={it.id}><td>{it.label}</td><td className="r num">{eur(it.cents)}</td></tr>)}</tbody></table>
              ) : null}
            </div>
          ))}
        </div>
      </div>
      <p className="hint" style={{ marginTop: 16 }}>Solo cuentan los movimientos realizados. Datos a {fmtDate(ann?.asOf ?? today)}.</p>
    </>
  );
}
