import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { Importer } from "@/components/Importer";
import type { Rule } from "@/lib/bank";

export const metadata = { title: "Importar extracto" };

export default async function Importar() {
  const { supabase, household } = await getContext();
  if (!can.manage(household!.role)) redirect("/nuevo");
  const id = household!.id;
  const [categories, rulesR, payrollR] = await Promise.all([
    loadCategories(supabase),
    supabase.from("classification_rules").select("kind,match_type,pattern,category_id,priority").eq("household_id", id).eq("active", true),
    supabase.from("bank_payroll_concepts").select("phrase,category_id").eq("household_id", id),
  ]);
  const rules: Rule[] = [
    ...((rulesR.data ?? []) as Rule[]),
    // Los conceptos de nómina ya definidos se tratan como reglas de ingreso de máxima prioridad.
    ...((payrollR.data ?? []) as { phrase: string; category_id: string }[]).map((p) => ({
      kind: "income" as const, match_type: "contains" as const, pattern: p.phrase, category_id: p.category_id, priority: 1000,
    })),
  ];
  return (
    <>
      <div className="pagehead"><div><h1>Importar extracto</h1><p className="muted">Carga el Excel del banco, revisa la clasificación y confirma.</p></div></div>
      <Importer household={id} categories={categories} rules={rules} />
    </>
  );
}
