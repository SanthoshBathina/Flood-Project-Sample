import { redirect } from "next/navigation";
import RescueDashboard from "../../components/RescueDashboard";
import { getUser } from "../../lib/auth";

export const metadata = { title: "Rescue Team Dashboard – FloodWatch" };

export default async function RescueTeamDashboardPage() {
  const user = await getUser();
  if (!user) redirect("/login?next=/rescue-dashboard");
  if (user.role !== "responder") redirect("/sos");

  return (
    <main className="page rescue-dashboard-page">
      <span className="eyebrow rescue-page-eyebrow">Responder workspace</span>
      <h1>Rescue team dashboard</h1>
      <p className="lead">Review assignment offers, coordinate active operations, and track your team&apos;s available capacity.</p>
      <RescueDashboard />
    </main>
  );
}
