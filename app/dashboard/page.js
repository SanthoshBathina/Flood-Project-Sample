import Optimizer from "../../components/Optimizer";

export const metadata = { title: "Dashboard – FloodWatch" };

export default function Dashboard() {
  return (
    <main className="page">
      <h1>Allocation dashboard</h1>
      <p className="lead">Set the supplies you have, list the affected areas, then optimize.</p>
      <Optimizer />
    </main>
  );
}
