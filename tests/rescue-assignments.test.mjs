import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateTeamUsage,
  canAccessTeamAssignment,
  closeAssignments,
  createAssignmentOffer,
  decideAssignment,
  ensureAssignmentOffers,
  isResponderEmail,
  needsAssignmentOffers,
  serializeResponderAlert,
  updateAssignmentStatus,
  validateTeamProfile,
} from "../lib/rescue-assignments.mjs";
import { createSerialQueue } from "../lib/serial-queue.mjs";

const profile = { capacity: 1, resources: { boats: 1, medkits: 2, food: 5 } };
const allocation = { boats: 1, medkits: 0, food: 0 };

function alert(id, teamIds = ["team-a", "team-b"]) {
  return {
    id,
    status: "active",
    assignments: teamIds.map((teamId) => createAssignmentOffer(teamId, "2026-01-01T00:00:00.000Z")),
  };
}

test("responder authorization is an exact allowlist match", () => {
  assert.equal(isResponderEmail("Rescue@example.test", "rescue@example.test"), true);
  assert.equal(isResponderEmail("citizen@example.test", "rescue@example.test"), false);
  assert.equal(isResponderEmail("rescue@example.test.attacker", "rescue@example.test"), false);
  assert.equal(canAccessTeamAssignment({ id: "team-a", role: "responder" }, { teamId: "team-a" }), true);
  assert.equal(canAccessTeamAssignment({ id: "team-b", role: "responder" }, { teamId: "team-a" }), false);
  assert.equal(canAccessTeamAssignment({ id: "team-a", role: "user" }, { teamId: "team-a" }), false);
});

test("team profiles validate capacity and each resource count", () => {
  assert.deepEqual(validateTeamProfile(profile), profile);
  assert.equal(validateTeamProfile({ ...profile, capacity: 0 }), null);
  assert.equal(validateTeamProfile({ ...profile, resources: { ...profile.resources, boats: 1.5 } }), null);
});

test("responder SOS feed is team-scoped and withholds contact details until assigned", () => {
  const source = {
    id: "sos-private",
    userId: "citizen-internal-id",
    ip: "192.0.2.1",
    name: "Test citizen",
    phone: "+15555550199",
    note: "Private test note",
    lat: 1,
    lng: 2,
    status: "active",
    assignments: [
      { teamId: "team-a", status: "offered" },
      { teamId: "team-b", status: "withdrawn" },
    ],
  };
  const offered = serializeResponderAlert(source, "team-a");
  assert.equal(offered.assignmentStatus, "offered");
  assert.equal("name" in offered, false);
  assert.equal("phone" in offered, false);
  assert.equal("note" in offered, false);
  assert.equal("userId" in offered, false);
  assert.equal("ip" in offered, false);
  assert.equal(serializeResponderAlert(source, "team-b"), null);

  source.assignments[0].status = "accepted";
  const assigned = serializeResponderAlert(source, "team-a");
  assert.equal(assigned.name, "Test citizen");
  assert.equal(assigned.phone, "+15555550199");
  assert.equal(assigned.note, "Private test note");
  assert.equal("userId" in assigned, false);
  assert.equal("ip" in assigned, false);
});

test("rejecting an offer records history without assigning the emergency", () => {
  const alerts = [alert("sos-1")];
  const result = decideAssignment(alerts, { alertId: "sos-1", teamId: "team-a", action: "reject", at: "2026-01-01T01:00:00.000Z" });
  assert.equal(result.code, 200);
  assert.equal(result.assignment.status, "rejected");
  assert.deepEqual(result.assignment.history.map((item) => item.status), ["offered", "rejected"]);
  assert.equal(alerts[0].assignments.find((item) => item.teamId === "team-b").status, "offered");
});

test("accepting reserves resources and withdraws competing offers", () => {
  const alerts = [alert("sos-1")];
  const result = decideAssignment(alerts, { alertId: "sos-1", teamId: "team-a", action: "accept", resources: allocation, profile });
  assert.equal(result.code, 200);
  assert.equal(alerts[0].assignments.find((item) => item.teamId === "team-a").status, "accepted");
  assert.equal(alerts[0].assignments.find((item) => item.teamId === "team-b").status, "withdrawn");
  assert.deepEqual(calculateTeamUsage(alerts, "team-a", profile), {
    activeOperations: 1,
    capacityAvailable: 0,
    reserved: { boats: 1, medkits: 0, food: 0 },
    available: { boats: 0, medkits: 2, food: 5 },
  });
});

test("serialized concurrent accepts cannot claim one emergency or resource twice", async () => {
  const alerts = [alert("sos-1")];
  const enqueue = createSerialQueue();
  const attempt = (teamId) => enqueue(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return decideAssignment(alerts, { alertId: "sos-1", teamId, action: "accept", resources: allocation, profile });
  });
  const results = await Promise.all([attempt("team-a"), attempt("team-b")]);
  assert.deepEqual(results.map((result) => result.code).sort(), [200, 409]);
  assert.equal(alerts[0].assignments.filter((item) => ["accepted", "responding"].includes(item.status)).length, 1);
});

test("serialized accepts across different emergencies cannot reserve one resource twice", async () => {
  const alerts = [alert("sos-1", ["team-a"]), alert("sos-2", ["team-a"])];
  const enqueue = createSerialQueue();
  const attempt = (alertId) => enqueue(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    return decideAssignment(alerts, { alertId, teamId: "team-a", action: "accept", resources: allocation, profile });
  });
  const results = await Promise.all([attempt("sos-1"), attempt("sos-2")]);
  assert.deepEqual(results.map((result) => result.code).sort(), [200, 409]);
  assert.equal(calculateTeamUsage(alerts, "team-a", profile).reserved.boats, 1);
});

test("only the assigned team can advance accepted then responding work", () => {
  const alerts = [alert("sos-1")];
  decideAssignment(alerts, { alertId: "sos-1", teamId: "team-a", action: "accept", resources: allocation, profile });
  assert.equal(updateAssignmentStatus(alerts, { alertId: "sos-1", teamId: "team-b", status: "responding" }).code, 403);
  assert.equal(updateAssignmentStatus(alerts, { alertId: "sos-1", teamId: "team-a", status: "resolved" }).code, 409);
  assert.equal(updateAssignmentStatus(alerts, { alertId: "sos-1", teamId: "team-a", status: "responding" }).code, 200);
  assert.equal(updateAssignmentStatus(alerts, { alertId: "sos-1", teamId: "team-a", status: "resolved" }).code, 200);
  assert.equal(alerts[0].status, "resolved");
  assert.deepEqual(alerts[0].assignments[0].history.map((item) => item.status), ["offered", "accepted", "responding", "resolved"]);
});

test("new offers are idempotent and owner closure releases outstanding assignments", () => {
  const alerts = [alert("sos-1", [])];
  assert.equal(ensureAssignmentOffers(alerts, ["team-a", "team-b"], "2026-01-01T00:00:00.000Z"), true);
  assert.equal(ensureAssignmentOffers(alerts, ["team-a", "team-b"], "2026-01-02T00:00:00.000Z"), false);
  assert.equal(needsAssignmentOffers(alerts, ["team-a", "team-b"]), false);
  assert.equal(needsAssignmentOffers([{ id: "legacy", status: "active" }], ["team-a"]), true);
  closeAssignments(alerts[0], "cancelled", "2026-01-03T00:00:00.000Z");
  assert.equal(alerts[0].assignments.every((item) => item.status === "withdrawn"), true);
});
