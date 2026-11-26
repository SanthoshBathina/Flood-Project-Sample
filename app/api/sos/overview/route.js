import { read } from "../../../../lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const alerts = await read("sos");
  const stats = {
    total: alerts.length,
    pending: alerts.filter((alert) => alert.status === "active").length,
    responding: alerts.filter((alert) => alert.status === "responding").length,
    resolved: alerts.filter((alert) => alert.status === "resolved").length,
  };
  return Response.json(stats);
}
