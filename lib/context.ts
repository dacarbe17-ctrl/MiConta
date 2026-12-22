import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import type { Role, Category } from "./types";
export { catLabel, roleLabel } from "./types";
export type { Role, Category } from "./types";

export type Household = { id: string; name: string; role: Role };

export const can = {
  dashboard: (r: Role) => r === "superadmin" || r === "admin",
  manage: (r: Role) => r !== "grabador",
  users: (r: Role) => r === "superadmin",
};

export async function getContext() {
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");
  const email = String(claims.claims.email ?? "");
  let { data: hs } = await supabase.rpc("my_households");
  if (!hs || hs.length === 0) {
    await supabase.rpc("claim_invitations");
    ({ data: hs } = await supabase.rpc("my_households"));
  }
  const households = (hs ?? []) as Household[];
  const store = await cookies();
  const wanted = store.get("mc_hh")?.value;
  const household = households.find((h) => h.id === wanted) ?? households[0] ?? null;
  const hand = store.get("mc_hand")?.value === "left" ? "left" : "right";
  return { supabase, email, households, household, hand: hand as "left" | "right" };
}

export async function loadCategories(supabase: Awaited<ReturnType<typeof supabaseServer>>, activeOnly = true) {
  let q = supabase.from("categories").select("id,kind,path,active").order("kind").order("path");
  if (activeOnly) q = q.eq("active", true);
  const { data } = await q;
  return (data ?? []) as Category[];
}

