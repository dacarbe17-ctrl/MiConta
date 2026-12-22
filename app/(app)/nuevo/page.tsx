import { getContext, loadCategories } from "@/lib/context";
import { EntryForm } from "@/components/EntryForm";

export const metadata = { title: "Nuevo movimiento" };

export default async function Nuevo() {
  const { supabase, household } = await getContext();
  const categories = await loadCategories(supabase);
  return (
    <>
      <div className="pagehead"><div><h1>Nuevo movimiento</h1><p className="muted">Registra un gasto o un ingreso.</p></div></div>
      <div className="card" style={{ maxWidth: 560 }}>
        <EntryForm household={household!.id} categories={categories} />
      </div>
    </>
  );
}
