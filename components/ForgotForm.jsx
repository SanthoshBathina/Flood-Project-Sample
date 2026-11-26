"use client";
import { useState } from "react";
import Link from "next/link";

export default function ForgotForm() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(""); setMsg(""); setBusy(true);
    try {
      const res = await fetch("/api/auth/forgot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setError(d.error || "Something went wrong. Try again.");
      else setMsg(d.message);
    } catch { setError("Could not reach the server."); }
    setBusy(false);
  };

  return (
    <section className="panel auth">
      <h1>Forgot your password?</h1>
      <p className="muted">Enter your account email and we&apos;ll send you a link to set a new password.</p>
      <form onSubmit={submit} className="stack">
        <label className="field">Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        {msg && <p className="ok" role="status">{msg}</p>}
        <button className="btn" disabled={busy}>{busy ? "Sending…" : "Send reset link"}</button>
      </form>
      <p className="muted switch"><Link href="/login">Back to log in</Link></p>
    </section>
  );
}
