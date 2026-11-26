"use client";
import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";

const EmergencyMap = dynamic(() => import("./EmergencyMap"), {
  ssr: false,
  loading: () => <div className="emergency-map-loading" role="status">Loading interactive map…</div>,
});

const NEEDS = { rescue: "Rescue / evacuation", medical: "Medical help", food: "Food & water", other: "Other" };
const LABEL = { active: "Active", responding: "Help on the way", resolved: "Resolved", cancelled: "Cancelled" };
const ago = (iso) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export default function SosPanel({ user }) {
  const [alerts, setAlerts] = useState([]);
  const [role, setRole] = useState(user?.role || "user");
  const [loc, setLoc] = useState(null); // { lat, lng, accuracy }
  const [locMsg, setLocMsg] = useState("");
  const [form, setForm] = useState({ people: 1, need: "rescue", severity: 3, place: "", note: "", name: "", phone: user?.phone || "" });
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/sos", { cache: "no-store" });
      if (!res.ok) return;
      const d = await res.json();
      setAlerts(d.alerts); setRole(d.role);
    } catch {}
  }, []);

  useEffect(() => {
    if (!user) return;
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  const getLocation = () => {
    if (!navigator.geolocation) { setLocMsg("Location is not supported on this device. Type where you are below."); return; }
    setLocMsg("Finding your location…");
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }); setLocMsg(""); },
      () => setLocMsg("Could not get your location. Allow location access, or type where you are below."),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  };

  useEffect(() => { if (role !== "responder") getLocation(); }, [role]);

  const send = async (e) => {
    e.preventDefault();
    setError(""); setBusy(true);
    try {
      const res = await fetch("/api/sos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, ...(loc || {}) }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) setError(d.error || "Could not send. Call 112 now.");
      else { setSent(true); load(); }
    } catch { setError("No connection. Call 112 or send an SMS to someone nearby."); }
    setBusy(false);
  };

  const setStatus = async (id, status) => {
    await fetch("/api/sos", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    load();
  };

  const mapUrl = (a) => `https://www.google.com/maps?q=${a.lat},${a.lng}`;
  const isResp = role === "responder";

  return (
    <div className={isResp ? "" : "dash"}>
      {!isResp && (
        <section className="panel sos-panel">
          <p className="call">
            In immediate danger? <a href="tel:112" className="btn danger small">Call 112</a>
          </p>
          <form onSubmit={send} className="stack">
            <button className="sos-btn" disabled={busy} aria-label="Send SOS alert">
              <span>SOS</span><small>{busy ? "Sending…" : "Tap to send alert"}</small>
            </button>
            {sent && <p className="ok" role="status">SOS sent. Rescue teams can see your location and phone number. Stay where you are, keep your phone on and charged.</p>}
            {error && <p className="error" role="alert">{error}</p>}

            <p className="muted">
              {loc ? (Number.isFinite(loc.accuracy) ? `Location ready (accurate to about ${loc.accuracy} m).` : "Location selected on the map.") : locMsg || "Location not shared yet."}{" "}
              <button type="button" className="link" onClick={getLocation}>{loc ? "Refresh" : "Share my location"}</button>
            </p>

            <div className="location-picker">
              <div className="location-picker-heading">
                <strong>Select location on the map</strong>
                <span>Tap the map or use your current location.</span>
              </div>
              <EmergencyMap
                selectable
                selectedLocation={loc}
                onLocationSelect={(location) => { setLoc(location); setLocMsg(""); }}
                onLocationError={setLocMsg}
                showEmergencies={false}
              />
            </div>

            <div className="row wrap">
              <label className="field grow">What do you need?
                <select value={form.need} onChange={set("need")}>
                  {Object.entries(NEEDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </label>
              <label className="field">People with you
                <input type="number" min="1" max="1000" value={form.people} onChange={set("people")} />
              </label>
              <label className="field">Severity
                <select value={form.severity} onChange={set("severity")}>
                  {[1, 2, 3, 4, 5].map((severity) => <option key={severity} value={severity}>{severity}</option>)}
                </select>
              </label>
            </div>
            <label className="field">Where are you? {loc ? "(optional)" : "(required without location)"}
              <input value={form.place} onChange={set("place")} maxLength={120} placeholder="e.g. 2nd floor, house near the temple, Riverside Colony" />
            </label>
            {!user && (
              <label className="field">Your name
                <input value={form.name} onChange={set("name")} autoComplete="name" required />
              </label>
            )}
            <label className="field">Phone number (so rescuers can call you)
              <input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" required />
            </label>
            {/* honeypot: hidden from people, filled by bots */}
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px", width: 1, height: 1 }} value={form.website || ""} onChange={set("website")} />
            <label className="field">Anything else rescuers should know?
              <input value={form.note} onChange={set("note")} maxLength={300} placeholder="Elderly person, injured, water rising…" />
            </label>
          </form>
        </section>
      )}

      {!user && (
        <section className="panel">
          <h2>Rescue team member?</h2>
          <p className="muted">Log in with your team account to see all incoming alerts.</p>
          <a href="/login?next=/sos" className="btn small ghost">Log in</a>
        </section>
      )}
      {user && (
        <section className="panel emergency-map-panel">
          <div className="card-head">
            <div>
              <h2>Emergency map</h2>
              <p className="muted">{isResp ? "Your eligible offers, assigned emergencies and available rescue teams." : "Your authorized emergency locations."}</p>
            </div>
          </div>
          <EmergencyMap />
        </section>
      )}
      {user && <section className={isResp ? "" : "panel"}>
        <h2>{isResp ? "Eligible offers & assigned emergencies" : "Your alerts"}</h2>
        {alerts.length === 0 && <p className="muted">No alerts yet.</p>}
        {alerts.map((a) => (
          <article key={a.id} className={`card alert ${a.status}`}>
            <div className="card-head">
              <h3>{isResp ? (a.name || "New assignment offer") : NEEDS[a.need]}</h3>
              <span className={`tag ${a.status}`}>{LABEL[a.status]}</span>
            </div>
            <p className="muted">
              {NEEDS[a.need]} · {a.people} {a.people === 1 ? "person" : "people"} · {ago(a.createdAt)}
            </p>
            {isResp && a.assignmentStatus === "offered" && (
              <p className="muted">Assignment awaiting your decision. <a href="/rescue-dashboard">Open rescue dashboard</a></p>
            )}
            {a.place && <p>{a.place}</p>}
            {a.note && <p>{a.note}</p>}
            <p className="muted">
              {isResp && a.phone && <>Phone: <a href={`tel:${a.phone}`}>{a.phone}</a> · </>}
              {a.lat !== null && <a href={mapUrl(a)} target="_blank" rel="noreferrer">Open in Maps</a>}
            </p>
            <div className="row wrap">
              {isResp && a.assignmentStatus === "accepted" && <button className="btn small" onClick={() => setStatus(a.id, "responding")}>Mark responding</button>}
              {isResp && a.assignmentStatus === "responding" && <button className="btn small ghost" onClick={() => setStatus(a.id, "resolved")}>Mark resolved</button>}
              {isResp && !a.assignmentStatus && a.status === "active" && <button className="btn small" onClick={() => setStatus(a.id, "responding")}>Mark responding</button>}
              {isResp && !a.assignmentStatus && ["active", "responding"].includes(a.status) && <button className="btn small ghost" onClick={() => setStatus(a.id, "resolved")}>Mark resolved</button>}
              {!isResp && ["active", "responding"].includes(a.status) && (
                <>
                  <button className="btn small ghost" onClick={() => setStatus(a.id, "resolved")}>I&apos;m safe</button>
                  <button className="link" onClick={() => setStatus(a.id, "cancelled")}>Cancel alert</button>
                </>
              )}
            </div>
          </article>
        ))}
      </section>}
    </div>
  );
}
