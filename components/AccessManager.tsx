"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { friendly } from "@/lib/errors";

export type AccessRow = { id: string; email: string; role: string; status: string; self: boolean };
const ROLES = [["admin", "Administrador"], ["contable", "Contable"], ["grabador", "Grabador"]] as const;
const ST: Record<string, string> = { active: "Activo", revoked: "Revocado", invited: "Invitado", unsent: "Pendiente", expired: "Caducada" };

export function AccessManager({ household, members, supers }: { household: string; members: AccessRow[]; supers: AccessRow[] }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("grabador");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function call(fn: string, args: Record<string, unknown>, ok?: string) {
    setError(""); setInfo("");
    const { data, error: e } = await supabaseBrowser().rpc(fn, args);
    if (e) return setError(friendly(e));
    if (ok) setInfo(ok);
    router.refresh();
    return data;
  }
  async function add(ev: React.FormEvent) {
    ev.preventDefault();
    const d = (await call("admin_request_access", { target: household, invite_email: email, role_name: role })) as { status?: string } | undefined;
    if (d?.status === "granted") setInfo("Acceso concedido: esa persona ya tenía cuenta.");
    else if (d?.status === "pending") setInfo("Invitación creada. Pide a la persona que cree su cuenta con ese correo (pantalla «Crear cuenta») y entrará con este rol.");
    setEmail("");
  }

  return (
    <>
      <form className="card" onSubmit={add} style={{ marginBottom: 16 }} noValidate>
        <h2>Dar acceso</h2>
        <div className="row">
          <div className="field"><label htmlFor="ue">Correo electrónico</label><input id="ue" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="field"><label htmlFor="ur">Rol</label>
            <select id="ur" value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        </div>
        {error && <div className="msg err" role="alert">{error}</div>}
        {info && <div className="msg okm" role="status">{info}</div>}
        <button className="btn">Dar acceso</button>
      </form>
      <div className="card tablewrap" style={{ marginBottom: 16 }}>
        <h2>Accesos al hogar</h2>
        <table>
          <thead><tr><th>Correo</th><th>Rol</th><th>Estado</th><th><span className="sr">Acciones</span></th></tr></thead>
          <tbody>
            {members.map((m) => {
              const isInvite = ["invited", "unsent", "expired"].includes(m.status);
              return (
                <tr key={m.id}>
                  <td>{m.email}{m.self && <> <span className="tag">Tú</span></>}</td>
                  <td>
                    {m.status === "active" && !m.self ? (
                      <select aria-label={`Rol de ${m.email}`} value={m.role} onChange={(e) => call("admin_change_access", { target: household, subject_id: m.id, operation: "role", role_name: e.target.value })}>
                        {ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    ) : (ROLES.find(([v]) => v === m.role)?.[1] ?? m.role)}
                  </td>
                  <td><span className={`tag ${m.status === "active" ? "ok" : m.status === "revoked" ? "bad" : "warn"}`}>{ST[m.status] ?? m.status}</span></td>
                  <td className="r">
                    {m.status === "active" && !m.self && <button className="btn danger small" onClick={() => confirm(`¿Revocar el acceso de ${m.email}?`) && call("admin_change_access", { target: household, subject_id: m.id, operation: "revoke" })}>Revocar</button>}
                    {m.status === "revoked" && <button className="btn ghost small" onClick={() => call("admin_change_access", { target: household, subject_id: m.id, operation: "restore", role_name: m.role })}>Restaurar</button>}
                    {isInvite && <button className="btn danger small" onClick={() => call("admin_change_access", { target: household, subject_id: m.id, operation: "cancel" })}>Cancelar</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card tablewrap">
        <h2>Superadmins</h2>
        <table><tbody>{supers.map((s) => <tr key={s.id}><td>{s.email}{s.self && <> <span className="tag">Tú</span></>}</td></tr>)}</tbody></table>
      </div>
    </>
  );
}
