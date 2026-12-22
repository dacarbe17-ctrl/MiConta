import Link from "next/link";
import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { BudgetGrid } from "@/components/BudgetGrid";
import { monthLabel, shiftMonth, todayMadrid } from "@/lib/money";

export const metadata = { title: "Presupuestos" };

export default async function Presupuestos({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const { supabase, household } = await getContext();
  if (!can.manage(household!.role)) redirect("/nuevo");
  const m = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : todayMadrid().slice(0, 7);
  const [cats, bud] = await Promise.all([
    loadCategories(supabase),
    supabase.from("budgets").select("category_id,cents").eq("household_id", household!.id).eq("month_start", `${m}-01`),
  ]);
  const byCat = new Map((bud.data ?? []).map((b: { category_id: string; cents: number }) => [b.category_id, Number(b.cents)]));
  const rows = cats.filter((c) => c.kind === "expense").map((c) => ({
    id: c.id, group: c.path[0], label: c.path.slice(1).join(" › ") || c.path[0], cents: byCat.get(c.id) ?? null,
  }));
  return (
    <>
      <div className="pagehead">
        <div><h1>Presupuestos</h1><p className="muted" style={{ margin: 0 }}>Gasto previsto por categoría y mes.</p></div>
        <div className="monthnav">
          <Link href={`/presupuestos?m=${shiftMonth(m, -1)}`} aria-label="Mes anterior">‹</Link>
          <strong>{monthLabel(m)}</strong>
          <Link href={`/presupuestos?m=${shiftMonth(m, 1)}`} aria-label="Mes siguiente">›</Link>
        </div>
      </div>
      <BudgetGrid key={m} household={household!.id} month={m} rows={rows} />
    </>
  );
}
