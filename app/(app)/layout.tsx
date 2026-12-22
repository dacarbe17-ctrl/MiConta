import { getContext } from "@/lib/context";
import { Shell } from "@/components/Shell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { household, email, hand } = await getContext();
  if (!household) {
    return (
      <div className="authwrap"><div className="card authcard">
        <img className="logo" src="/brand/logo-vertical.svg" alt="MiConta" />
        <h1>Sin acceso todavía</h1>
        <p className="muted">Tu cuenta ({email}) aún no tiene ningún hogar asignado. Pide al superadmin que te dé acceso con este mismo correo.</p>
        <form action="/auth/salir" method="post"><button className="btn ghost">Salir</button></form>
      </div></div>
    );
  }
  return <Shell role={household.role} household={household.name} email={email} hand={hand}>{children}</Shell>;
}
