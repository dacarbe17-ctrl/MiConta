"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Icon } from "./Icon";
import { NAV } from "@/lib/nav";
import type { Role } from "@/lib/types";

const MOBILE_PRIMARY: Record<Role, string[]> = {
  superadmin: ["/panel", "/movimientos", "/importar"],
  admin: ["/panel", "/movimientos", "/importar"],
  contable: ["/movimientos", "/importar", "/presupuestos"],
  grabador: ["/nuevo", "/ajustes"],
};

export function Shell({ role, household, email, hand, children }: {
  role: Role; household: string; email: string; hand: "left" | "right"; children: React.ReactNode;
}) {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const items = NAV.filter((n) => n.roles.includes(role));
  const mobileItems = items.filter((n) => !n.desktopOnly);
  const primary = mobileItems.filter((n) => MOBILE_PRIMARY[role].includes(n.href));
  const rest = mobileItems.filter((n) => !MOBILE_PRIMARY[role].includes(n.href));
  const cur = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);

  return (
    <div className="app" data-hand={hand}>
      <aside className="side" aria-label="Menú principal">
        <div className="brand"><img src="/brand/logo-horizontal.svg" alt="MiConta" /></div>
        <nav>
          {items.map((n) => (
            <Link key={n.href} href={n.href} className="navlink" aria-current={cur(n.href)}>
              <Icon name={n.icon} />{n.label}
            </Link>
          ))}
        </nav>
        <div className="foot">
          <div><strong>{household}</strong></div>
          <div className="muted" style={{ overflowWrap: "anywhere" }}>{email}</div>
          <form action="/auth/salir" method="post" style={{ marginTop: 8 }}>
            <button className="btn ghost small" type="submit"><Icon name="out" /> Salir</button>
          </form>
        </div>
      </aside>

      <main className="main" id="contenido">
        <div className="topbar"><img src="/brand/logo-horizontal.svg" alt="MiConta" /><span className="tag">{household}</span></div>
        <div className="page">{children}</div>
      </main>

      {path !== "/nuevo" && (
        <Link href="/nuevo" className="fab" aria-label="Añadir movimiento"><Icon name="plus" /></Link>
      )}

      <nav className="bottom" aria-label="Navegación móvil">
        {primary.map((n) => (
          <Link key={n.href} href={n.href} className="navlink" aria-current={cur(n.href)}>
            <Icon name={n.icon} />{n.label}
          </Link>
        ))}
        {rest.length > 0 && (
          <button className="navlink" onClick={() => setMore(true)} aria-haspopup="dialog"><Icon name="more" />Más</button>
        )}
      </nav>

      {more && (
        <div className="sheetbg" onClick={() => setMore(false)}>
          <div className="sheet" role="dialog" aria-label="Más opciones" onClick={(e) => e.stopPropagation()}>
            <h2>Más</h2>
            {rest.map((n) => (
              <Link key={n.href} href={n.href} className="navlink" onClick={() => setMore(false)}><Icon name={n.icon} />{n.label}</Link>
            ))}
            <form action="/auth/salir" method="post"><button className="navlink" style={{ width: "100%", border: 0, background: "none", font: "inherit", cursor: "pointer" }}><Icon name="out" />Salir</button></form>
          </div>
        </div>
      )}
    </div>
  );
}
