export const RESOURCE_KEYS = ["boats", "medkits", "food"];
const ASSIGNED_STATES = new Set(["accepted", "responding"]);
const VISIBLE_RESPONDER_STATES = new Set(["offered", "accepted", "responding", "resolved"]);
const PRIVATE_DETAIL_STATES = new Set(["accepted", "responding", "resolved"]);

export function isResponderEmail(email, configuredEmails) {
  if (typeof email !== "string") return false;
  const allowed = Array.isArray(configuredEmails) ? configuredEmails : String(configuredEmails || "").split(",");
  return allowed.some((entry) => typeof entry === "string" && entry.trim().toLowerCase() === email.trim().toLowerCase());
}

export function canAccessTeamAssignment(user, assignment) {
  return user?.role === "responder" && assignment?.teamId === user.id;
}

function isIntegerInRange(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

export function validateTeamProfile(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  if (!isIntegerInRange(value.capacity, 1, 1000)) return null;
  if (!value.resources || typeof value.resources !== "object" || Array.isArray(value.resources)) return null;
  const resources = {};
  for (const key of RESOURCE_KEYS) {
    if (!isIntegerInRange(value.resources[key], 0, 10000)) return null;
    resources[key] = value.resources[key];
  }
  return { capacity: value.capacity, resources };
}

export function validateResourceAllocation(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const allocation = {};
  for (const key of RESOURCE_KEYS) {
    if (!isIntegerInRange(value[key], 0, 10000)) return null;
    allocation[key] = value[key];
  }
  return allocation;
}

function appendHistory(assignment, status, at, resources = undefined) {
  assignment.status = status;
  assignment.updatedAt = at;
  assignment.history = Array.isArray(assignment.history) ? assignment.history : [];
  assignment.history.push({ status, at, ...(resources ? { resources: { ...resources } } : {}) });
}

export function createAssignmentOffer(teamId, at = new Date().toISOString()) {
  return {
    teamId,
    status: "offered",
    resources: null,
    createdAt: at,
    updatedAt: at,
    history: [{ status: "offered", at }],
  };
}

export function ensureAssignmentOffers(alerts, teamIds, at = new Date().toISOString()) {
  let changed = false;
  for (const alert of alerts) {
    if (alert.status !== "active") continue;
    const assignments = Array.isArray(alert.assignments) ? alert.assignments : [];
    if (assignments.some((assignment) => ASSIGNED_STATES.has(assignment.status))) continue;
    alert.assignments = assignments;
    for (const teamId of teamIds) {
      if (!assignments.some((assignment) => assignment.teamId === teamId)) {
        assignments.push(createAssignmentOffer(teamId, at));
        changed = true;
      }
    }
  }
  return changed;
}

export function needsAssignmentOffers(alerts, teamIds) {
  return alerts.some((alert) => {
    if (alert.status !== "active") return false;
    const assignments = Array.isArray(alert.assignments) ? alert.assignments : [];
    if (assignments.some((assignment) => ASSIGNED_STATES.has(assignment.status))) return false;
    return teamIds.some((teamId) => !assignments.some((assignment) => assignment.teamId === teamId));
  });
}

export function serializeResponderAlert(alert, teamId) {
  const assignment = Array.isArray(alert.assignments)
    ? alert.assignments.find((item) => item.teamId === teamId)
    : null;
  if (!assignment || !VISIBLE_RESPONDER_STATES.has(assignment.status)) return null;

  const safe = {
    id: alert.id,
    lat: alert.lat,
    lng: alert.lng,
    place: alert.place,
    people: alert.people,
    need: alert.need,
    severity: alert.severity,
    status: alert.status,
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
    assignmentStatus: assignment.status,
  };
  if (!PRIVATE_DETAIL_STATES.has(assignment.status)) return safe;

  return { ...safe, name: alert.name, phone: alert.phone, note: alert.note };
}

export function calculateTeamUsage(alerts, teamId, profile) {
  const activeAssignments = [];
  for (const alert of alerts) {
    const assignment = Array.isArray(alert.assignments)
      ? alert.assignments.find((item) => item.teamId === teamId && ASSIGNED_STATES.has(item.status))
      : null;
    if (assignment) activeAssignments.push(assignment);
  }

  const reserved = Object.fromEntries(RESOURCE_KEYS.map((key) => [key, 0]));
  for (const assignment of activeAssignments) {
    for (const key of RESOURCE_KEYS) {
      const amount = assignment.resources?.[key];
      if (Number.isInteger(amount) && amount > 0) reserved[key] += amount;
    }
  }

  const totals = profile?.resources || Object.fromEntries(RESOURCE_KEYS.map((key) => [key, 0]));
  const available = Object.fromEntries(RESOURCE_KEYS.map((key) => [
    key,
    Math.max(0, (totals[key] || 0) - reserved[key]),
  ]));

  return {
    activeOperations: activeAssignments.length,
    capacityAvailable: profile ? Math.max(0, profile.capacity - activeAssignments.length) : 0,
    reserved,
    available,
  };
}

export function decideAssignment(alerts, { alertId, teamId, action, resources, profile, at = new Date().toISOString() }) {
  if (!["accept", "reject"].includes(action)) return { code: 400, error: "Choose accept or reject." };
  const alert = alerts.find((item) => item.id === alertId);
  if (!alert) return { code: 404, error: "Emergency not found." };
  if (alert.status !== "active") return { code: 409, error: "This emergency is no longer available." };

  const assignments = Array.isArray(alert.assignments) ? alert.assignments : [];
  const assignment = assignments.find((item) => item.teamId === teamId);
  if (!assignment || assignment.status !== "offered") {
    return { code: 409, error: "This assignment is no longer available to your team." };
  }

  if (action === "reject") {
    appendHistory(assignment, "rejected", at);
    return { code: 200, alert, assignment };
  }

  if (!profile) return { code: 409, error: "Configure team capacity and resources before accepting assignments." };
  const allocation = validateResourceAllocation(resources);
  if (!allocation) return { code: 400, error: "Resource allocations must be whole numbers from 0 to 10000." };
  const currentOwner = assignments.find((item) => ASSIGNED_STATES.has(item.status));
  if (currentOwner) return { code: 409, error: "Another team has already accepted this emergency." };

  const usage = calculateTeamUsage(alerts, teamId, profile);
  if (usage.activeOperations >= profile.capacity) {
    return { code: 409, error: "Your team has reached its concurrent operation capacity." };
  }
  for (const key of RESOURCE_KEYS) {
    if (allocation[key] > usage.available[key]) {
      return { code: 409, error: `Not enough available ${key} for this assignment.` };
    }
  }

  assignment.resources = allocation;
  appendHistory(assignment, "accepted", at, allocation);
  for (const other of assignments) {
    if (other !== assignment && other.status === "offered") appendHistory(other, "withdrawn", at);
  }
  return { code: 200, alert, assignment };
}

export function updateAssignmentStatus(alerts, { alertId, teamId, status, at = new Date().toISOString() }) {
  if (!["responding", "resolved"].includes(status)) return { code: 400, error: "Status must be responding or resolved." };
  const alert = alerts.find((item) => item.id === alertId);
  if (!alert) return { code: 404, error: "Emergency not found." };
  const assignments = Array.isArray(alert.assignments) ? alert.assignments : [];
  const assignment = assignments.find((item) => item.teamId === teamId);
  const activeOwner = assignments.find((item) => ASSIGNED_STATES.has(item.status));
  if (!assignment || !canAccessTeamAssignment({ id: teamId, role: "responder" }, assignment) ||
    !ASSIGNED_STATES.has(assignment.status) || (activeOwner && activeOwner.teamId !== teamId)) {
    return { code: 403, error: "This emergency is not assigned to your team." };
  }
  const expectedPrevious = status === "responding" ? "accepted" : "responding";
  if (assignment.status !== expectedPrevious) {
    return { code: 409, error: status === "responding" ? "Accept this assignment before responding." : "Mark the assignment responding before resolving it." };
  }

  appendHistory(assignment, status, at);
  alert.status = status;
  alert.updatedAt = at;
  return { code: 200, alert, assignment };
}

export function closeAssignments(alert, status, at = new Date().toISOString()) {
  if (!Array.isArray(alert.assignments)) return;
  for (const assignment of alert.assignments) {
    if (assignment.status === "offered") appendHistory(assignment, "withdrawn", at);
    else if (ASSIGNED_STATES.has(assignment.status)) appendHistory(assignment, "cancelled", at);
  }
  alert.status = status;
  alert.updatedAt = at;
}
