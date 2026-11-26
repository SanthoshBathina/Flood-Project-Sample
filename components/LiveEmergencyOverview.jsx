"use client";

import { useCallback, useEffect, useState } from "react";

const cards = [
  { key: "total", label: "Total SOS alerts", className: "navy", icon: "!" },
  { key: "pending", label: "Pending emergencies", className: "orange", icon: "!" },
  { key: "responding", label: "Active rescue operations", className: "blue", icon: "↗" },
  { key: "resolved", label: "Resolved cases", className: "green", icon: "✓" },
];

export default function LiveEmergencyOverview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/sos/overview", { cache: "no-store" });
      if (!res.ok) throw new Error("Overview unavailable");
      const data = await res.json();
      setStats(data);
    } catch {
      setError("Live emergency data could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [retry]);

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 30000);
    return () => window.clearInterval(timer);
  }, [load]);

  return (
    <section className="overview" aria-live="polite">
      <div className="overview-heading">
        <div><span>LIVE EMERGENCY OVERVIEW</span><h2>Current rescue activity</h2></div>
        <span className="overview-status"><i /> Updated automatically</span>
      </div>
      {loading && !stats && (
        <div className="overview-grid" aria-label="Loading emergency statistics">
          {cards.map((card) => <article className="stat-card skeleton-card" key={card.key}><span /><strong /><small /></article>)}
        </div>
      )}
      {error && (
        <div className="overview-error" role="alert">
          <span>{error}</span>
          <button type="button" className="link" onClick={() => setRetry((value) => value + 1)}>Try again</button>
        </div>
      )}
      {stats && !error && (
        <div className="overview-grid">
          {cards.map((card) => (
            <article className={`stat-card ${card.className}`} key={card.key}>
              <div className="stat-icon">{card.icon}</div>
              <div><strong>{stats[card.key]}</strong><span>{card.label}</span></div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
