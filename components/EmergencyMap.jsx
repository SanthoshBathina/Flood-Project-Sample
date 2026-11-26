"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import L from "leaflet";

const STATUS_COLORS = {
  active: "#C0182B",
  accepted: "#1F7A8C",
  responding: "#E8590C",
  resolved: "#277354",
  cancelled: "#667985",
};

const STATUS_LABELS = {
  active: "Active",
  accepted: "Accepted",
  responding: "Help on the way",
  resolved: "Resolved",
  cancelled: "Cancelled",
};

function getSeverity(alert) {
  if (Number.isFinite(alert.severity) && alert.severity >= 1 && alert.severity <= 5) return alert.severity;
  if (alert.need === "medical") return 4;
  if (alert.need === "rescue") return 3;
  return 2;
}

function hasCoordinates(item) {
  return Number.isFinite(item.lat) && item.lat >= -90 && item.lat <= 90 &&
    Number.isFinite(item.lng) && item.lng >= -180 && item.lng <= 180;
}

function markerIcon(status) {
  const color = STATUS_COLORS[status] || STATUS_COLORS.active;
  return L.divIcon({
    className: "floodwatch-marker",
    html: `<span style="background:${color}"><i></i></span>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
}

const teamIcon = L.divIcon({
  className: "floodwatch-team-marker",
  html: '<span>R</span>',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  popupAnchor: [0, -17],
});

function MapClick({ enabled, onLocationSelect }) {
  useMapEvents({
    click(event) {
      if (enabled) onLocationSelect({ lat: event.latlng.lat, lng: event.latlng.lng, accuracy: null });
    },
  });
  return null;
}

function MapControls({ onLocationSelect, onLocationError }) {
  const map = useMap();
  const controlsRef = useRef(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    map.invalidateSize();
  }, [map]);

  useEffect(() => {
    if (controlsRef.current) L.DomEvent.disableClickPropagation(controlsRef.current);
  }, []);

  const locate = () => {
    if (!navigator.geolocation) {
      onLocationError("Location is not supported on this device. Tap the map or type where you are.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: Math.round(position.coords.accuracy),
        };
        onLocationSelect(location);
        map.flyTo([location.lat, location.lng], 15);
        setLocating(false);
      },
      () => {
        onLocationError("Could not get your location. Allow location access, tap the map, or type where you are.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );
  };

  return (
    <div ref={controlsRef}>
      <button type="button" className="map-locate" onClick={(event) => { event.stopPropagation(); locate(); }} disabled={locating} aria-label="Use my current location">
        {locating ? "Locating…" : "Use my location"}
      </button>
    </div>
  );
}

function FitMarkers({ alerts, teams, selectedLocation }) {
  const map = useMap();
  useEffect(() => {
    const points = [
      ...alerts.filter(hasCoordinates).map((alert) => [alert.lat, alert.lng]),
      ...teams.filter(hasCoordinates).map((team) => [team.lat, team.lng]),
    ];
    if (selectedLocation) points.push([selectedLocation.lat, selectedLocation.lng]);
    if (points.length > 0) map.fitBounds(points, { padding: [32, 32], maxZoom: 14 });
  }, [map, alerts, teams, selectedLocation]);
  return null;
}

export default function EmergencyMap({
  selectable = false,
  selectedLocation = null,
  onLocationSelect = () => {},
  onLocationError = () => {},
  showEmergencies = true,
  alerts: suppliedAlerts,
  teams: suppliedTeams,
}) {
  const [fetchedAlerts, setFetchedAlerts] = useState([]);
  const [fetchedTeams, setFetchedTeams] = useState([]);
  const [role, setRole] = useState("user");
  const controlled = Array.isArray(suppliedAlerts);
  const alerts = controlled ? suppliedAlerts : fetchedAlerts;
  const teams = controlled ? (suppliedTeams || []) : fetchedTeams;
  const [loading, setLoading] = useState(showEmergencies && !controlled);
  const [error, setError] = useState("");

  const load = async () => {
    if (!showEmergencies || controlled) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/sos", { cache: "no-store" });
      if (response.status === 401) {
        setError("Log in to view authorized emergency locations.");
        return;
      }
      if (!response.ok) throw new Error();
      const data = await response.json();
      setRole(data.role);
      setFetchedAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      setFetchedTeams(Array.isArray(data.teams) ? data.teams : []);
    } catch {
      setError("Emergency locations could not be loaded.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (controlled) {
      setLoading(false);
      setError("");
      return undefined;
    }
    load();
    if (!showEmergencies) return undefined;
    const timer = window.setInterval(load, 15000);
    return () => window.clearInterval(timer);
  }, [showEmergencies, controlled]);

  const positionedAlerts = useMemo(
    () => alerts.filter(hasCoordinates),
    [alerts]
  );
  const positionedTeams = useMemo(
    () => teams.filter(hasCoordinates),
    [teams]
  );

  return (
    <div className="emergency-map-shell">
      {loading && <div className="map-state" role="status">Loading emergency map…</div>}
      {error && <div className="map-state map-error" role="alert">{error}</div>}
      {!loading && !error && showEmergencies && positionedAlerts.length === 0 && <div className="map-empty">No mapped emergencies yet.</div>}
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={5}
        zoomControl={false}
        className="emergency-map"
        aria-label="Interactive flood emergency map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />
        <MapClick enabled={selectable} onLocationSelect={onLocationSelect} />
        {selectable && <MapControls onLocationSelect={onLocationSelect} onLocationError={onLocationError} />}
        <FitMarkers alerts={positionedAlerts} teams={positionedTeams} selectedLocation={selectedLocation} />

        {positionedAlerts.map((alert) => (
          <Marker key={alert.id} position={[Number(alert.lat), Number(alert.lng)]} icon={markerIcon(alert.status)}>
            <Popup>
              <div className="emergency-popup">
                <strong>{alert.id}</strong>
                <dl>
                  <div><dt>Severity</dt><dd>{getSeverity(alert)} / 5</dd></div>
                  <div><dt>Affected people</dt><dd>{alert.people}</dd></div>
                  <div><dt>Location</dt><dd>{alert.place || "Shared coordinates"}</dd></div>
                  <div><dt>Status</dt><dd>{STATUS_LABELS[alert.status] || alert.status}</dd></div>
                </dl>
              </div>
            </Popup>
          </Marker>
        ))}

        {role === "responder" && positionedTeams.map((team) => (
          <Marker key={team.id} position={[Number(team.lat), Number(team.lng)]} icon={teamIcon}>
            <Popup><strong>Rescue team</strong><div>{team.name}</div></Popup>
          </Marker>
        ))}

        {selectedLocation && (
          <Marker
            position={[selectedLocation.lat, selectedLocation.lng]}
            icon={L.divIcon({ className: "selected-location-marker", html: "<span></span>", iconSize: [24, 24], iconAnchor: [12, 12] })}
          >
            <Popup>Selected SOS location</Popup>
          </Marker>
        )}
      </MapContainer>
      {showEmergencies && <div className="map-legend" aria-label="Emergency status legend">
        <span><i style={{ background: STATUS_COLORS.active }} /> Active</span>
        <span><i style={{ background: STATUS_COLORS.accepted }} /> Accepted</span>
        <span><i style={{ background: STATUS_COLORS.responding }} /> Responding</span>
        <span><i style={{ background: STATUS_COLORS.resolved }} /> Resolved</span>
        <span><i style={{ background: STATUS_COLORS.cancelled }} /> Cancelled</span>
      </div>}
    </div>
  );
}
