"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";
import { catLabel, type Category } from "@/lib/types";

export type RuleRow = { id: string; kind: "income" | "expense"; match_type: "contains" | "starts_with"; pattern: string; category_id: string; priority: number; active: boolean };

export function RulesManager({ household, categories, rules }: { household: string; categories: Category[]; rules: RuleRow[] }) {
  const router = useRouter();
  const [kind, setKind] = useState<"income" | "expense">("expense");
  const [matchType, setMatchType] = useState<"contains" | "starts_with">("contains");
  const [pattern, setPattern] = useState("");
  const [category, setCategory] = useState("");
  const [priority, setPriority] = useState("100");
  const [error, setError] = useState("");
  const cat = new Map(categories.map((c) => [c.id, c]));

  async function add(e: React.FormEvent) {
    e.preventDefault(); setError("");
    if (pattern.trim().length < 3) return setError("El texto debe tener al menos 3 caracteres.");
    if (!category) return setError("Elige una categoría.");
    const { error: err } = await supabaseBrowser().rpc("save_classification_rule", {
      target: household, rule: { kind, matchType, pattern: pattern.trim(), categoryId: category, priority: Number(priority) || 100, active: true },
    });
    if (err) return setError(friendly(err));
    setPattern(""); router.refresh();
  }
  async function del(id: string) {
    if (!confirm("¿Borrar esta regla?")) return;
    const { error: err } = await supabaseBrowser().rpc("delete_classification_rule", { target: household, rule_id: id });
    if (err) setError(friendly(err)); else router.refresh();
  }

  return (
    <>
      <form className="card" onSubmit={add} style={{ marginBottom: 16 }} noValidate>
        <h2>Nueva regla</h2>
        <div className="row">
          <div className="field"><label htmlFor="rk">Tipo</label>
            <select id="rk" value={kind} onChange={(e) => { setKind(e.target.value as "income" | "expense"); setCategory(""); }}>
              <option value="expense">Gasto</option><option value="income">Ingreso</option></select></div>
          <div className="field"><label htmlFor="rm">Si el concepto…</label>
            <select id="rm" value={matchType} onChange={(e) => setMatchType(e.target.value as "contains" | "starts_with")}>
              <option value="contains">contiene</option><option value="starts_with">empieza por</option></select></div>
          <div className="field"><label htmlFor="rp">Texto</label><input id="rp" value={pattern} onChange={(e) => setPattern(e.target.value)} placeholder="Ej.: MERCADONA" /></div>
        </div>
        <div className="row">
          <div className="field"><label htmlFor="rc">Asignar categoría</label>
            <select id="rc" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Elige…</option>{categories.filter((c) => c.kind === kind).map((c) => <option key={c.id} value={c.id}>{catLabel(c)}</option>)}</select></div>
          <div className="field"><label htmlFor="rr">Prioridad (0–1000)</label><input id="rr" inputMode="numeric" value={priority} onChange={(e) => setPriority(e.target.value)} /></div>
        </div>
        {error && <div className="msg err" role="alert">{error}</div>}
        <button className="btn">Añadir regla</button>
      </form>
      <div className="card tablewrap">
        <table>
          <thead><tr><th>Si el concepto</th><th>Categoría</th><th className="r">Prioridad</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>
            {rules.length === 0 && <tr><td colSpan={4} className="muted">Aún no hay reglas. Las nóminas ya definidas se aplican aparte.</td></tr>}
            {rules.map((r) => (
              <tr key={r.id}>
                <td><span className={`tag ${r.kind === "income" ? "ok" : "bad"}`}>{r.kind === "income" ? "Ingreso" : "Gasto"}</span> {r.match_type === "contains" ? "contiene" : "empieza por"} <strong>«{r.pattern}»</strong></td>
                <td>{cat.get(r.category_id) ? catLabel(cat.get(r.category_id)!) : "—"}</td>
                <td className="r num">{r.priority}</td>
                <td className="r"><button className="btn danger small" onClick={() => del(r.id)}>Borrar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
