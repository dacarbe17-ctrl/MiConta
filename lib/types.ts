export type Role = "superadmin" | "admin" | "contable" | "grabador";
export type Category = { id: string; kind: "income" | "expense"; path: string[]; active: boolean };
export const catLabel = (c: Pick<Category, "path">) => c.path.join(" › ");
export const roleLabel: Record<Role, string> = {
  superadmin: "Superadmin", admin: "Administrador", contable: "Contable", grabador: "Grabador",
};
