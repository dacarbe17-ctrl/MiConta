import { redirect } from "next/navigation";
import { can, getContext, loadCategories } from "@/lib/context";
import { RulesManager, type RuleRow } from "@/components/RulesManager";

export const metadata = { title: "Reglas de clasificación" };

export default async function Reglas() {
  const { supabase, household } = await getContext();
  if (!can.manage(household!.role)) redirect("/nuevo");
  const [cats, r] = await Promise.all([
    loadCategories(supabase),
    supabase.from("classification_rules").select("id,kind,match_type,pattern,category_id,priority,active").eq("household_id", household!.id).order("priority", { ascending: false }),
  ]);
  return (
    <>
      <div className="pagehead"><div><h1>Reglas de clasificación</h1><p className="muted">Asignan categoría automáticamente a los movimientos al importar el extracto.</p></div></div>
      <RulesManager household={household!.id} categories={cats} rules={(r.data ?? []) as RuleRow[]} />
    </>
  );
}
