"use client";
import { useEffect, useState } from "react";

const start = [
  { name: "Riverside Colony", people: 120, severity: 5 },
  { name: "Old Market", people: 60, severity: 3 },
  { name: "North Camp", people: 45, severity: 2 },
];

const storageKey = "floodwatch:allocation";

function isSavedData(value) {
  return value &&
    Array.isArray(value.areas) &&
    value.areas.every((area) =>
      area &&
      typeof area.name === "string" &&
      Number.isFinite(area.people) &&
      Number.isFinite(area.severity)
    ) &&
    value.resources &&
    ["boats", "medkits", "food"].every((key) =>
      Number.isFinite(value.resources[key]) && value.resources[key] >= 0
    );
}

export default function Optimizer() {
  const [areas, setAreas] = useState(start);
  const [form, setForm] = useState({ name: "", people: "", severity: 3 });
  const [resources, setResources] = useState({ boats: 15, medkits: 40, food: 500 });
  const [out, setOut] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const data = JSON.parse(saved);
        if (!isSavedData(data)) throw new Error("Invalid saved dashboard data.");
        setAreas(data.areas);
        setResources(data.resources);
        setOut(data.out && Array.isArray(data.out.result) && data.out.remaining ? data.out : null);
      }
    } catch {
      setError("Could not load saved dashboard data from this browser.");
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({ areas, resources, out }));
    } catch {
      setError("Could not save dashboard data in this browser.");
    }
  }, [areas, resources, out, loaded]);

  const add = (e) => {
    e.preventDefault();
    if (!form.name.trim() || Number(form.people) < 1) { setError("Enter an area name and at least 1 person."); return; }
    setError("");
    setAreas([...areas, { name: form.name.trim(), people: Number(form.people), severity: Number(form.severity) }]);
    setForm({ name: "", people: "", severity: 3 });
  };

  const run = async () => {
    if (areas.length === 0) { setError("Add at least one affected area first."); return; }
    setError(""); setBusy(true);
    try {
      const res = await fetch("/api/allocate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ areas, resources }) });
      if (!res.ok) throw new Error();
      setOut(await res.json());
    } catch { setError("Could not calculate the allocation. Check your inputs and try again."); }
    setBusy(false);
  };

  return (
    <div className="dash">
      <section className="panel">
        <h2>Supplies available</h2>
        <p className="muted">Dashboard changes are saved automatically on this device.</p>
        <div className="row wrap">
          {[["boats", "Boats"], ["medkits", "Medical kits"], ["food", "Food packets"]].map(([k, label]) => (
            <label key={k} className="field">{label}
              <input type="number" min="0" value={resources[k]} onChange={(e) => setResources({ ...resources, [k]: Math.max(0, Number(e.target.value)) })} />
            </label>
          ))}
        </div>

        <h2 className="gap">Affected areas</h2>
        <form className="row wrap" onSubmit={add}>
          <label className="field grow">Area name<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="field">People<input type="number" min="1" value={form.people} onChange={(e) => setForm({ ...form, people: e.target.value })} /></label>
          <label className="field">Severity
            <select value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <button className="btn ghost" type="submit">Add area</button>
        </form>

        <ul className="list">
          {areas.map((a, i) => (
            <li key={i}>
              <span><strong>{a.name}</strong> – {a.people} people, severity {a.severity}</span>
              <button className="link" onClick={() => setAreas(areas.filter((_, j) => j !== i))} aria-label={`Remove ${a.name}`}>Remove</button>
            </li>
          ))}
          {areas.length === 0 && <li>No areas yet. Add one above.</li>}
        </ul>

        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" onClick={run} disabled={busy}>{busy ? "Calculating…" : "Optimize allocation"}</button>
      </section>

      <section className="panel" aria-live="polite">
        <h2>Allocation plan</h2>
        {!out && <p className="muted">Your plan will appear here, highest priority first.</p>}
        {out && (
          <>
            {out.result.map((r, i) => (
              <div className="card" key={i}>
                <div className="card-head">
                  <h3>{i + 1}. {r.name}</h3>
                  <span className="score">Score {r.score}</span>
                </div>
                <div className="meter" role="img" aria-label={`${r.coverage}% of needs covered`}><div style={{ width: `${r.coverage}%` }} /></div>
                <p className="muted">{r.coverage}% of needs covered</p>
                <table>
                  <thead><tr><th></th><th>Boats</th><th>Medical kits</th><th>Food packets</th></tr></thead>
                  <tbody>
                    <tr><th>Assigned</th><td>{r.got.boats}</td><td>{r.got.medkits}</td><td>{r.got.food}</td></tr>
                    <tr><th>Needed</th><td>{r.need.boats}</td><td>{r.need.medkits}</td><td>{r.need.food}</td></tr>
                  </tbody>
                </table>
              </div>
            ))}
            <p><strong>Left in stock:</strong> {out.remaining.boats} boats, {out.remaining.medkits} medical kits, {out.remaining.food} food packets</p>
          </>
        )}
      </section>
    </div>
  );
}
