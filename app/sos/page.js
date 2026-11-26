import { getUser } from "../../lib/auth";
import SosPanel from "../../components/SosPanel";

export const metadata = { title: "SOS – FloodWatch" };

export default async function Sos() {
  const user = await getUser();
  return (
    <main className="page">
      <h1>Emergency SOS</h1>
      <p className="lead">
        {user?.role === "responder"
          ? "Review your eligible offers and assigned emergencies. Update status as your team responds."
          : "Trapped or in danger? Send your location to rescue teams in one tap."}
      </p>
      <SosPanel user={user} />
    </main>
  );
}
