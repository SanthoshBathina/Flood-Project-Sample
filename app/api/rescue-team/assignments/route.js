import { getUser } from "../../../../lib/auth";
import { read, update } from "../../../../lib/db";
import {
  calculateTeamUsage,
  decideAssignment,
  ensureAssignmentOffers,
  isResponderEmail,
  updateAssignmentStatus,
  validateTeamProfile,
} from "../../../../lib/rescue-assignments.mjs";

function assignmentResponse(result) {
  const { alert, assignment } = result;
  return {
    ok: true,
    emergency: {
      id: alert.id,
      severity: Number.isInteger(alert.severity) ? alert.severity : 1,
      place: alert.place || "",
      people: Number.isInteger(alert.people) ? alert.people : 1,
      status: alert.status,
    },
    assignment: {
      status: assignment.status,
      resources: assignment.resources || { boats: 0, medkits: 0, food: 0 },
      history: (assignment.history || []).map(({ status, at, resources }) => ({ status, at, ...(resources ? { resources } : {}) })),
    },
  };
}

export async function POST(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  if (user.role !== "responder") return Response.json({ error: "Responder access required." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.alertId !== "string" || body.alertId.length > 128) {
    return Response.json({ error: "A valid emergency ID is required." }, { status: 400 });
  }
  if (!["accept", "reject"].includes(body.action)) return Response.json({ error: "Choose accept or reject." }, { status: 400 });

  const result = await update("sos", async (alerts) => {
    const users = await read("users");
    const responderIds = users
      .filter((member) => isResponderEmail(member.email, process.env.RESPONDER_EMAILS))
      .map((member) => member.id);
    ensureAssignmentOffers(alerts, responderIds);
    const member = users.find((item) => item.id === user.id);
    return decideAssignment(alerts, {
      alertId: body.alertId,
      teamId: user.id,
      action: body.action,
      resources: body.resources,
      profile: validateTeamProfile(member?.rescueProfile),
    });
  });

  if (result.code !== 200) return Response.json({ error: result.error }, { status: result.code });
  return Response.json(assignmentResponse(result));
}

export async function PATCH(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  if (user.role !== "responder") return Response.json({ error: "Responder access required." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body.alertId !== "string" || body.alertId.length > 128) {
    return Response.json({ error: "A valid emergency ID is required." }, { status: 400 });
  }

  const result = await update("sos", (alerts) => updateAssignmentStatus(alerts, {
    alertId: body.alertId,
    teamId: user.id,
    status: body.status,
  }));
  if (result.code !== 200) return Response.json({ error: result.error }, { status: result.code });
  return Response.json(assignmentResponse(result));
}
