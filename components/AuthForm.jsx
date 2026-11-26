"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function AuthForm({ next }) {
  const router = useRouter();
  const [mode, setMode] = useState("login");
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Something went wrong. Try again."); setBusy(false); return; }
      router.push(next);
      router.refresh();
    } catch {
      setError("Could not reach the server. Check your connection."); setBusy(false);
    }
  };

  const reg = mode === "register";
  return (
    <section className="panel auth">
      <h1>{reg ? "Create your account" : "Welcome back"}</h1>
      <p className="muted">{reg ? "Your phone number is shared with rescuers only if you send an SOS." : "Log in to use the dashboard and send SOS alerts."}</p>
      <form onSubmit={submit} className="stack">
        {reg && (
          <label className="field">Full name
            <input value={f.name} onChange={set("name")} autoComplete="name" required />
          </label>
        )}
        <label className="field">Email
          <input type="email" value={f.email} onChange={set("email")} autoComplete="email" required />
        </label>
        {reg && (
          <label className="field">Phone number
            <input type="tel" value={f.phone} onChange={set("phone")} autoComplete="tel" placeholder="+91 98765 43210" required />
          </label>
        )}
        <label className="field">Password
          <input type="password" value={f.password} onChange={set("password")} autoComplete={reg ? "new-password" : "current-password"} minLength={reg ? 8 : undefined} required />
        </label>
        {!reg && <p className="forgot"><Link href="/forgot-password">Forgot password?</Link></p>}
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : reg ? "Create account" : "Log in"}</button>
      </form>
      <p className="muted switch">
        {reg ? "Already have an account? " : "New to FloodWatch? "}
        <button type="button" className="link" onClick={() => { setMode(reg ? "login" : "register"); setError(""); }}>{reg ? "Log in" : "Create an account"}</button>
      </p>
    </section>
  );
}
