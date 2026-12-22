"use client";
import Link from "next/link";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Mode = "login" | "registro" | "recuperar" | "clave";
const TITLES: Record<Mode, string> = { login: "Entrar", registro: "Crear cuenta", recuperar: "Recuperar contraseña", clave: "Nueva contraseña" };

export function AuthForm({ mode }: { mode: Mode }) {
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setInfo("");
    const sb = supabaseBrowser();
    const origin = window.location.origin;
    try {
      if (mode === "login") {
        const { error } = await sb.auth.signInWithPassword({ email, password: pass });
        if (error) throw error;
        window.location.assign("/");
        return;
      }
      if (mode === "registro") {
        if (pass.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        const { error } = await sb.auth.signUp({ email, password: pass, options: { emailRedirectTo: `${origin}/auth/callback` } });
        if (error) throw error;
        setInfo("Te hemos enviado un correo para confirmar la cuenta. Ábrelo y vuelve aquí.");
      }
      if (mode === "recuperar") {
        const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/clave` });
        if (error) throw error;
        setInfo("Si el correo existe, recibirás un enlace para elegir una contraseña nueva.");
      }
      if (mode === "clave") {
        if (pass.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        const { error } = await sb.auth.updateUser({ password: pass });
        if (error) throw error;
        window.location.assign("/");
        return;
      }
    } catch (err) {
      const m = (err as Error).message || "Error";
      setError(m === "Invalid login credentials" ? "Correo o contraseña incorrectos." : m);
    } finally { setBusy(false); }
  }

  return (
    <div className="authwrap"><div className="card authcard">
      <img className="logo" src="/brand/logo-vertical.svg" alt="MiConta" />
      <h1>{TITLES[mode]}</h1>
      <form onSubmit={submit} noValidate>
        {mode !== "clave" && (
          <div className="field"><label htmlFor="email">Correo electrónico</label>
            <input id="email" type="email" autoComplete="email" inputMode="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        )}
        {mode !== "recuperar" && (
          <div className="field"><label htmlFor="pass">{mode === "clave" ? "Contraseña nueva" : "Contraseña"}</label>
            <input id="pass" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} required value={pass} onChange={(e) => setPass(e.target.value)} /></div>
        )}
        {error && <div className="msg err" role="alert">{error}</div>}
        {info && <div className="msg okm" role="status">{info}</div>}
        <button className="btn" style={{ width: "100%" }} disabled={busy}>{busy ? "Un momento…" : TITLES[mode]}</button>
      </form>
      <p className="hint" style={{ marginTop: 16, textAlign: "center" }}>
        {mode === "login" && <><Link href="/recuperar">He olvidado la contraseña</Link> · <Link href="/registro">Crear cuenta</Link></>}
        {mode === "registro" && <>¿Ya tienes cuenta? <Link href="/login">Entrar</Link><br />Usa el mismo correo con el que te han invitado.</>}
        {mode === "recuperar" && <Link href="/login">Volver a entrar</Link>}
      </p>
    </div></div>
  );
}
