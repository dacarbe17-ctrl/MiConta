import { redirect } from "next/navigation";
import { can, getContext } from "@/lib/context";
import { AccessManager, type AccessRow } from "@/components/AccessManager";

export const metadata = { title: "Usuarios" };

export default async function Usuarios() {
  const { supabase, household } = await getContext();
  if (!can.users(household!.role)) redirect("/");
  const [m, s] = await Promise.all([
    supabase.rpc("admin_access_list", { target: household!.id }),
    supabase.rpc("admin_access_list", { target: null }),
  ]);
  return (
    <>
      <div className="pagehead"><div><h1>Usuarios y accesos</h1><p className="muted">Solo el superadmin gestiona accesos.</p></div></div>
      <p className="mobilenote card">La gestión de usuarios solo está disponible desde la versión de ordenador.</p>
      <div className="desktoponly">
        {(m.error || s.error) && <div className="msg err">{m.error?.message || s.error?.message}</div>}
        <AccessManager household={household!.id} members={(m.data ?? []) as AccessRow[]} supers={(s.data ?? []) as AccessRow[]} />
      </div>
    </>
  );
}
