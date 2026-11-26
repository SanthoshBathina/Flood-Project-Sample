"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const EmergencyMap = dynamic(() => import("./EmergencyMap"), {
  ssr: false,
  loading: () => <div className="emergency-map-loading" role="status">Loading interactive map…</div>,
});

const RESOURCES = [
  ["boats", "Boats"],
  ["medkits", "Medical kits"],
  ["food", "Food packets"],
];

const ZERO_ALLOCATION = { boats: 0, medkits: 0, food: 0 };

function RescueDashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyAction, setBusyAction] = useState("");
  const [profileForm, setProfileForm] = useState({ capacity: "", boats: "", medkits: "", food: "" });
  const profileDirty = useRef(false);
  const [allocations, setAllocations] = useState({});

  const load = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const response = await fetch("/api/rescue-team", { cache: "no-store" });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not load the rescue dashboard.");
      setData(body);
      setError("");
      if (body.team.profileConfigured && !profileDirty.current) {
        setProfileForm({
          capacity: String(body.team.capacity),
          boats: String(body.team.resources.total.boats),
          medkits: String(body.team.resources.total.medkits),
          food: String(body.team.resources.total.food),
        });
      }
    } catch (reason) {
      setError(reason.message || "Could not load the rescue dashboard.");
    } finally {
      if (initial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(true);
    const timer = window.setInterval(() => load(false), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const mapAlerts = useMemo(
    () => (data?.assigned || []).map((emergency) => ({ ...emergency, status: emergency.status })),
    [data]
  );

  const setAllocation = (alertId, key, value) => {
    setAllocations((current) => ({
      ...current,
      [alertId]: { ...(current[alertId] || ZERO_ALLOCATION), [key]: Number(value) },
    }));
  };

  const runAction = async (alertId, action, resources = undefined) => {
    setBusyAction(`${alertId}:${action}`);
    setActionError("");
    try {
      const response = await fetch("/api/rescue-team/assignments", {
        method: action === "responding" || action === "resolved" ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(action === "responding" || action === "resolved"
          ? { alertId, status: action }
          : { alertId, action, resources }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not update this assignment.");
      await load(false);
    } catch (reason) {
      setActionError(reason.message || "Could not update this assignment.");
    } finally {
      setBusyAction("");
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setBusyAction("profile");
    setActionError("");
    try {
      const response = await fetch("/api/rescue-team/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capacity: Number(profileForm.capacity),
          resources: {
            boats: Number(profileForm.boats),
            medkits: Number(profileForm.medkits),
            food: Number(profileForm.food),
          },
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || "Could not save team capacity.");
      profileDirty.current = false;
      await load(false);
    } catch (reason) {
      setActionError(reason.message || "Could not save team capacity.");
    } finally {
      setBusyAction("");
    }
  };

  if (loading && !data) {
    return <div className="panel rescue-state" role="status">Loading team assignments and resources…</div>;
  }
  if (!data) {
    return (
      <div className="panel rescue-state rescue-error" role="alert">
        <p>{error || "The rescue dashboard is unavailable."}</p>
        <button className="btn small" onClick={() => load(true)}>Try again</button>
      </div>
    );
  }

  const stats = data.statistics;
  const team = data.team;
  return (
    <div className="rescue-dashboard" aria-live="polite">
      {error && <p className="error rescue-inline-error" role="alert">{error}</p>}
      {actionError && <p className="error rescue-inline-error" role="alert">{actionError}</p>}

      <section className="rescue-stats" aria-label="Assignment statistics">
        {[["Pending", stats.pending, "orange"], ["Active", stats.active, "blue"], ["Resolved", stats.resolved, "green"]].map(([label, count, color]) => (
          <article className={`rescue-stat ${color}`} key={label}>
            <strong>{count}</strong><span>{label} emergencies</span>
          </article>
        ))}
      </section>

      <section className="panel rescue-profile">
        <div className="rescue-section-heading">
          <div><h2>Team resources &amp; capacity</h2><p className="muted">Set the real resources available to your team. Reserved resources return to availability when an operation is resolved.</p></div>
          {team.profileConfigured && <span className="tag responding">Profile configured</span>}
        </div>
        {team.profileConfigured && (
          <div className="rescue-availability">
            <div><strong>{team.availableCapacity} / {team.capacity}</strong><span>operations available</span></div>
            {RESOURCES.map(([key, label]) => (
              <div key={key}><strong>{team.resources.available[key]} / {team.resources.total[key]}</strong><span>{label} available</span><small>{team.resources.reserved[key]} reserved</small></div>
            ))}
          </div>
        )}
        {!team.profileConfigured && <p className="rescue-notice">Configure capacity and inventory before accepting an assignment.</p>}
        <form className="row wrap rescue-profile-form" onSubmit={saveProfile}>
          <label className="field">Concurrent operation capacity
            <input type="number" min="1" max="1000" required value={profileForm.capacity} onChange={(event) => { profileDirty.current = true; setProfileForm({ ...profileForm, capacity: event.target.value }); }} />
          </label>
          {RESOURCES.map(([key, label]) => (
            <label className="field" key={key}>{label}
              <input type="number" min="0" max="10000" required value={profileForm[key]} onChange={(event) => { profileDirty.current = true; setProfileForm({ ...profileForm, [key]: event.target.value }); }} />
            </label>
          ))}
          <button className="btn small" type="submit" disabled={busyAction === "profile"}>
            {busyAction === "profile" ? "Saving…" : "Save team capacity"}
          </button>
        </form>
      </section>

      <section className="panel rescue-map-panel">
        <div className="rescue-section-heading">
          <div><h2>Assigned operations map</h2><p className="muted">Only emergencies accepted by your team are shown.</p></div>
        </div>
        <EmergencyMap alerts={mapAlerts} teams={[]} />
      </section>

      <section className="panel">
        <div className="rescue-section-heading"><div><h2>New assignment offers</h2><p className="muted">Each offer is private to your responder account. Only one team can accept an emergency.</p></div></div>
        {data.offers.length === 0 && <p className="muted">No pending assignments for your team.</p>}
        {data.offers.map((emergency) => {
          const allocation = allocations[emergency.id] || ZERO_ALLOCATION;
          const actionBusy = busyAction.startsWith(`${emergency.id}:`);
          return (
            <article className="card rescue-card" key={emergency.id}>
              <div className="card-head"><h3>Emergency {emergency.id}</h3><span className="tag active">Pending</span></div>
              <div className="rescue-details">
                <span><strong>Severity:</strong> {emergency.severity} / 5</span>
                <span><strong>People:</strong> {emergency.people}</span>
                <span><strong>Location:</strong> {emergency.place || (Number.isFinite(emergency.lat) ? `${emergency.lat}, ${emergency.lng}` : "Location not provided")}</span>
              </div>
              <p className="muted">Request type: {emergency.need}</p>
              <div className="row wrap rescue-allocation">
                {RESOURCES.map(([key, label]) => (
                  <label className="field" key={key}>{label} to reserve
                    <input
                      type="number"
                      min="0"
                      max={team.resources?.available[key] ?? 0}
                      disabled={!team.profileConfigured}
                      value={allocation[key]}
                      onChange={(event) => setAllocation(emergency.id, key, event.target.value)}
                    />
                  </label>
                ))}
              </div>
              <div className="row wrap rescue-actions">
                <button className="btn small" disabled={actionBusy || !team.profileConfigured || (team.availableCapacity ?? 0) < 1} onClick={() => runAction(emergency.id, "accept", allocation)}>
                  {busyAction === `${emergency.id}:accept` ? "Accepting…" : "Accept assignment"}
                </button>
                <button className="btn small ghost" disabled={actionBusy} onClick={() => runAction(emergency.id, "reject")}>
                  {busyAction === `${emergency.id}:reject` ? "Rejecting…" : "Reject"}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <section className="panel">
        <div className="rescue-section-heading"><div><h2>My active assignments</h2><p className="muted">Operations accepted by this team.</p></div></div>
        {data.assigned.length === 0 && <p className="muted">Your team has no active operations.</p>}
        {data.assigned.map((emergency) => (
          <article className="card rescue-card" key={emergency.id}>
            <div className="card-head"><h3>Emergency {emergency.id}</h3><span className={`tag ${emergency.status}`}>{emergency.status[0].toUpperCase() + emergency.status.slice(1)}</span></div>
            <div className="rescue-details">
              <span><strong>Severity:</strong> {emergency.severity} / 5</span>
              <span><strong>People:</strong> {emergency.people}</span>
              <span><strong>Location:</strong> {emergency.place || "Shared coordinates"}</span>
            </div>
            <p className="muted">Reserved: {RESOURCES.map(([key, label]) => `${emergency.resources[key]} ${label.toLowerCase()}`).join(" · ")}</p>
            <p className="rescue-history-line">Assignment history: {emergency.history.map((item) => item.status).join(" → ")}</p>
            {emergency.status === "accepted" && (
              <button className="btn small" disabled={busyAction === `${emergency.id}:responding`} onClick={() => runAction(emergency.id, "responding")}>Mark responding</button>
            )}
            {emergency.status === "responding" && (
              <button className="btn small" disabled={busyAction === `${emergency.id}:resolved`} onClick={() => runAction(emergency.id, "resolved")}>Mark resolved</button>
            )}
          </article>
        ))}
      </section>

      <section className="panel">
        <div className="rescue-section-heading"><div><h2>Completed operations &amp; assignment history</h2><p className="muted">Resolved, rejected and withdrawn assignments for your team.</p></div></div>
        {data.history.length === 0 && <p className="muted">No completed or declined assignments yet.</p>}
        {data.history.map((emergency) => (
          <article className="card rescue-card rescue-history-card" key={`${emergency.id}-${emergency.status}`}>
            <div className="card-head"><h3>Emergency {emergency.id}</h3><span className={`tag ${emergency.status}`}>{emergency.status}</span></div>
            <div className="rescue-details">
              <span><strong>Severity:</strong> {emergency.severity} / 5</span>
              <span><strong>People:</strong> {emergency.people}</span>
              <span><strong>Location:</strong> {emergency.place || "Shared coordinates"}</span>
            </div>
            <p className="rescue-history-line">History: {emergency.history.map((item) => item.status).join(" → ")}</p>
            <small className="muted">Updated {new Date(emergency.updatedAt).toLocaleString()}</small>
          </article>
        ))}
      </section>
    </div>
  );
}

export default RescueDashboard;
