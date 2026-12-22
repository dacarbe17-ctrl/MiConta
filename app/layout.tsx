import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "MiConta", template: "%s · MiConta" },
  description: "Economía doméstica: ingresos y gastos",
  appleWebApp: { capable: true, title: "MiConta", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};
export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#075334" }, { media: "(prefers-color-scheme: dark)", color: "#0e1613" }],
  width: "device-width", initialScale: 1,
};
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="es"><body>{children}</body></html>;
}
