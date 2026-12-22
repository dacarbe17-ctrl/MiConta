export function friendly(err: { code?: string; message?: string } | null | undefined): string {
  if (!err) return "";
  if (err.code === "42501") return "No tienes permiso para esta acción.";
  if (err.code === "PT409") return err.message || "El dato cambió mientras lo editabas. Recarga e inténtalo de nuevo.";
  if (err.code === "23505") return "Ese dato ya existe.";
  if (err.code === "22023" || err.code === "22023") return err.message || "Dato no válido.";
  if (err.code === "P0002") return "No se ha encontrado el registro.";
  return err.message || "Ha ocurrido un error.";
}
