import { getContext, roleLabel } from "@/lib/context";
import { HandToggle } from "@/components/HandToggle";

export const metadata = { title: "Ajustes" };

export default async function Ajustes() {
  const { email, household, hand } = await getContext();
  return (
    <>
      <div className="pagehead"><div><h1>Ajustes</h1></div></div>
      <div className="card" style={{ maxWidth: 560, marginBottom: 16 }}>
        <h2>Uso con una mano</h2>
        <p className="muted">En el móvil, el botón «+» y el menú inferior se colocan del lado de tu pulgar.</p>
        <HandToggle initial={hand} />
      </div>
      <div className="card" style={{ maxWidth: 560 }}>
        <h2>Cuenta</h2>
        <p style={{ margin: 0 }}>{email}</p>
        <p className="muted">Hogar: <strong>{household?.name}</strong> · Rol: <strong>{household ? roleLabel[household.role] : "—"}</strong></p>
        <form action="/auth/salir" method="post"><button className="btn ghost">Cerrar sesión</button></form>
      </div>
    </>
  );
}
