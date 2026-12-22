import type { Role } from "./types";
export type NavItem = { href: string; label: string; icon: string; roles: Role[]; desktopOnly?: boolean };
const ALL: Role[] = ["superadmin", "admin", "contable", "grabador"];
const MANAGE: Role[] = ["superadmin", "admin", "contable"];
export const NAV: NavItem[] = [
  { href: "/panel", label: "Panel", icon: "chart", roles: ["superadmin", "admin"] },
  { href: "/movimientos", label: "Movimientos", icon: "list", roles: MANAGE },
  { href: "/nuevo", label: "Nuevo", icon: "plus", roles: ALL },
  { href: "/importar", label: "Importar", icon: "upload", roles: MANAGE },
  { href: "/presupuestos", label: "Presupuestos", icon: "target", roles: MANAGE },
  { href: "/reglas", label: "Reglas", icon: "tag", roles: MANAGE },
  { href: "/usuarios", label: "Usuarios", icon: "users", roles: ["superadmin"], desktopOnly: true },
  { href: "/ajustes", label: "Ajustes", icon: "gear", roles: ALL },
];
export const homeFor = (r: Role) => (r === "grabador" ? "/nuevo" : r === "contable" ? "/movimientos" : "/panel");
