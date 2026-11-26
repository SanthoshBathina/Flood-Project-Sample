import crypto from "crypto";
import { update, read } from "../../../lib/db";
import { getUser } from "../../../lib/auth";
import {
  closeAssignments,
  createAssignmentOffer,
  ensureAssignmentOffers,
  isResponderEmail,
  needsAssignmentOffers,
  serializeResponderAlert,
  updateAssignmentStatus,
} from "../../../lib/rescue-assignments.mjs";

const NEEDS = ["rescue", "medical", "food", "other"];
const STATUSES = ["active", "responding", "resolved", "cancelled"];
const num = (v, lo, hi) => (Number.isFinite(Number(v)) && v !== null && v !== "" && Number(v) >= lo && Number(v) <= hi ? Number(v) : null);
const serializeCitizenAlert = (alert) => {
  const safe = { ...alert };
  delete safe.ip;
  delete safe.userId;
  delete safe.phone;
  delete safe.assignments;
  return safe;
};

// Rescuers see every alert; everyone else sees only their own.
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  let list = await read("sos");
  if (user.role === "responder") {
    const responderIds = (await read("users"))
      .filter((member) => isResponderEmail(member.email, process.env.RESPONDER_EMAILS))
      .map((member) => member.id);
    if (needsAssignmentOffers(list, responderIds)) {
      await update("sos", (alerts) => ensureAssignmentOffers(alerts, responderIds));
      list = await read("sos");
    }
  }
  if (user.role === "responder") {
    list = list.map((alert) => serializeResponderAlert(alert, user.id)).filter(Boolean);
  } else {
    list = list.filter((alert) => alert.userId === user.id).map(serializeCitizenAlert);
  }
  const rank = { active: 0, responding: 1, resolved: 2, cancelled: 3 };
  list.sort((a, b) => rank[a.status] - rank[b.status] || b.createdAt.localeCompare(a.createdAt));
  let teams = [];
  if (user.role === "responder") {
    const responderEmails = (process.env.RESPONDER_EMAILS || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
    teams = (await read("users"))
      .filter((member) => responderEmails.includes(member.email?.toLowerCase()))
      .filter((member) => num(member.lat, -90, 90) !== null && num(member.lng, -180, 180) !== null)
      .map((member) => ({ id: member.id, name: member.name, lat: num(member.lat, -90, 90), lng: num(member.lng, -180, 180) }));
  }
  return Response.json({ role: user.role, alerts: list.slice(0, 100), teams });
}

// Open to everyone: a person in danger must not need an account.
// Logged-in users get their name/phone filled in; anonymous senders must give them.
export async function POST(req) {
  const user = await getUser();
  const b = await req.json().catch(() => ({}));
  if (b.website) return Response.json({ ok: true }); // honeypot field: bots fill it, people never see it

  const name = user ? user.name : String(b.name || "").trim().slice(0, 60);
  const phone = String(b.phone || user?.phone || "").replace(/[^\d+]/g, "").slice(0, 15);
  if (name.length < 2) return Response.json({ error: "Enter your name." }, { status: 400 });
  if (phone.length < 7) return Response.json({ error: "Enter a phone number rescuers can call." }, { status: 400 });

  const lat = num(b.lat, -90, 90), lng = num(b.lng, -180, 180);
  const place = String(b.place || "").trim().slice(0, 120);
  if ((lat === null || lng === null) && !place) return Response.json({ error: "Share your location or type where you are." }, { status: 400 });
  const severity = num(b.severity, 1, 5) ?? (b.need === "medical" ? 4 : b.need === "rescue" ? 3 : 2);
  const responderUsers = (await read("users")).filter((member) => isResponderEmail(member.email, process.env.RESPONDER_EMAILS));
  const createdAt = new Date().toISOString();

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const alert = {
    id: crypto.randomUUID(),
    userId: user ? user.id : null,
    ip,
    name, phone, lat, lng,
    accuracy: num(b.accuracy, 0, 100000),
    place,
    people: num(b.people, 1, 1000) ?? 1,
    need: NEEDS.includes(b.need) ? b.need : "rescue",
    severity,
    note: String(b.note || "").trim().slice(0, 300),
    status: "active",
    createdAt,
    updatedAt: createdAt,
    assignments: responderUsers.map((member) => createAssignmentOffer(member.id, createdAt)),
  };

  const result = await update("sos", (all) => {
    const mine = all.filter((a) => (user ? a.userId === user.id : a.ip === ip));
    const now = Date.now();
    if (mine.some((a) => a.status === "active" && now - Date.parse(a.createdAt) < 60000)) return { tooSoon: true };
    if (mine.filter((a) => now - Date.parse(a.createdAt) < 3600000).length >= 5) return { tooMany: true };
    all.push(alert);
    return { ok: true };
  });
  if (result.tooSoon) return Response.json({ error: "You already sent an SOS a moment ago. Help is being alerted; keep your phone on." }, { status: 429 });
  if (result.tooMany) return Response.json({ error: "Too many alerts from this device. Please call 112." }, { status: 429 });
  return Response.json({ ok: true }, { status: 201 });
}

export async function PATCH(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  const { id, status } = await req.json().catch(() => ({}));
  if (!STATUSES.includes(status)) return Response.json({ error: "Invalid status." }, { status: 400 });

  const result = await update("sos", (all) => {
    const a = all.find((x) => x.id === id);
    if (!a) return { code: 404 };
    const isOwner = a.userId === user.id;
    const now = new Date().toISOString();
    if (isOwner && ["cancelled", "resolved"].includes(status)) {
      if (!["active", "responding"].includes(a.status)) {
        return { code: 409, error: "This emergency is already closed." };
      }
      closeAssignments(a, status, now);
      return { alert: a };
    }
    if (user.role !== "responder") return { code: 403 };

    const assignments = Array.isArray(a.assignments) ? a.assignments : [];
    const assignedTo = assignments.find((assignment) => ["accepted", "responding"].includes(assignment.status));
    if (assignedTo) {
      if (assignedTo.teamId !== user.id) return { code: 403 };
      const transition = updateAssignmentStatus(all, { alertId: a.id, teamId: user.id, status, at: now });
      if (transition.code !== 200) return { code: transition.code, error: transition.error };
    } else {
      return { code: 403, error: "Accept this assignment in the rescue dashboard before updating its status." };
    }
    return { alert: a };
  });
  if (result.code) return Response.json({ error: result.error || (result.code === 404 ? "Alert not found." : "Not allowed.") }, { status: result.code });
  const alert = user.role === "responder"
    ? serializeResponderAlert(result.alert, user.id)
    : serializeCitizenAlert(result.alert);
  return Response.json({ alert });
}
