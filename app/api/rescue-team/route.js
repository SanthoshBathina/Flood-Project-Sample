import { getUser } from "../../../lib/auth";
import { read, update } from "../../../lib/db";
import {
  calculateTeamUsage,
  ensureAssignmentOffers,
  isResponderEmail,
  needsAssignmentOffers,
  validateTeamProfile,
} from "../../../lib/rescue-assignments.mjs";

const ASSIGNED_STATES = new Set(["accepted", "responding"]);
const HISTORY_STATES = new Set(["resolved", "rejected", "withdrawn", "cancelled"]);

function emergencyForTeam(alert, assignment) {
  const severity = Number.isInteger(alert.severity) && alert.severity >= 1 && alert.severity <= 5
    ? alert.severity
    : alert.need === "medical" ? 4 : alert.need === "rescue" ? 3 : 2;
  return {
    id: alert.id,
    severity,
    place: alert.place || "",
    lat: Number.isFinite(alert.lat) ? alert.lat : null,
    lng: Number.isFinite(alert.lng) ? alert.lng : null,
    people: Number.isInteger(alert.people) ? alert.people : 1,
    need: alert.need,
    status: assignment.status,
    createdAt: alert.createdAt,
    updatedAt: assignment.updatedAt || alert.updatedAt || alert.createdAt,
    resources: assignment.resources || { boats: 0, medkits: 0, food: 0 },
    history: Array.isArray(assignment.history)
      ? assignment.history.map(({ status, at, resources }) => ({ status, at, ...(resources ? { resources } : {}) }))
      : [],
  };
}

export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  if (user.role !== "responder") return Response.json({ error: "Responder access required." }, { status: 403 });

  const users = await read("users");
  const responderIds = users
    .filter((member) => isResponderEmail(member.email, process.env.RESPONDER_EMAILS))
    .map((member) => member.id);
  const initialAlerts = await read("sos");
  const shouldBackfillOffers = needsAssignmentOffers(initialAlerts, responderIds);
  if (shouldBackfillOffers) {
    await update("sos", (alerts) => ensureAssignmentOffers(alerts, responderIds));
  }

  const member = users.find((item) => item.id === user.id);
  const profile = validateTeamProfile(member?.rescueProfile);
  const alerts = shouldBackfillOffers ? await read("sos") : initialAlerts;
  const matched = alerts.flatMap((alert) => {
    const assignment = Array.isArray(alert.assignments)
      ? alert.assignments.find((item) => item.teamId === user.id)
      : null;
    return assignment ? [{ alert, assignment }] : [];
  });
  const offers = matched
    .filter(({ alert, assignment }) => alert.status === "active" && assignment.status === "offered")
    .map(({ alert, assignment }) => emergencyForTeam(alert, assignment));
  const assigned = matched
    .filter(({ assignment }) => ASSIGNED_STATES.has(assignment.status))
    .map(({ alert, assignment }) => emergencyForTeam(alert, assignment));
  const history = matched
    .filter(({ assignment }) => HISTORY_STATES.has(assignment.status))
    .map(({ alert, assignment }) => emergencyForTeam(alert, assignment))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const usage = calculateTeamUsage(alerts, user.id, profile);

  return Response.json({
    team: {
      name: user.name,
      profileConfigured: Boolean(profile),
      capacity: profile?.capacity ?? null,
      activeOperations: usage.activeOperations,
      availableCapacity: profile ? usage.capacityAvailable : null,
      resources: profile ? { total: profile.resources, reserved: usage.reserved, available: usage.available } : null,
    },
    statistics: {
      pending: offers.length,
      active: assigned.length,
      resolved: history.filter((item) => item.status === "resolved").length,
    },
    offers,
    assigned,
    history,
  });
}
