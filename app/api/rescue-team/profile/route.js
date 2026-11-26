import { getUser } from "../../../../lib/auth";
import { read, update } from "../../../../lib/db";
import { calculateTeamUsage, RESOURCE_KEYS, validateTeamProfile } from "../../../../lib/rescue-assignments.mjs";

export async function PUT(req) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Please log in." }, { status: 401 });
  if (user.role !== "responder") return Response.json({ error: "Responder access required." }, { status: 403 });

  const body = await req.json().catch(() => null);
  const profile = validateTeamProfile(body);
  if (!profile) {
    return Response.json({ error: "Capacity must be 1–1000 and each resource must be a whole number from 0–10000." }, { status: 400 });
  }

  const result = await update("users", async (users) => {
    const member = users.find((item) => item.id === user.id);
    if (!member) return { code: 404 };
    const alerts = await read("sos");
    const usage = calculateTeamUsage(alerts, user.id, profile);
    if (usage.activeOperations > profile.capacity ||
      RESOURCE_KEYS.some((key) => usage.reserved[key] > profile.resources[key])) {
      return { code: 409 };
    }
    member.rescueProfile = profile;
    return { profile };
  });
  if (result.code) {
    return Response.json({
      error: result.code === 404 ? "Team profile not found." : "Capacity or inventory cannot be lower than resources already in use.",
    }, { status: result.code });
  }
  return Response.json({ profile: result.profile });
}
