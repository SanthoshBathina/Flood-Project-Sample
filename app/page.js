import Link from "next/link";

const pins = [
  { x: 150, y: 150, r: 26, name: "Riverside Colony", score: 600, top: true },
  { x: 340, y: 110, r: 16, name: "Old Market", score: 180 },
  { x: 390, y: 270, r: 12, name: "North Camp", score: 90 },
  { x: 120, y: 320, r: 9, name: "Hill Road", score: 40 },
];

export default function Home() {
  return (
    <main>
      <section className="hero">
        <div className="hero-text">
          <h1>Send boats where the water is deepest first.</h1>
          <p className="lead">
            When a flood hits, rescue teams have a fixed number of boats, medical kits and food packets.
            FloodWatch scores every affected area by how many people are there and how severe the flooding is,
            then splits supplies so the most critical areas are covered first.
          </p>
          <div className="row">
            <Link href="/dashboard" className="btn">Plan an allocation</Link>
            <Link href="/how-it-works" className="btn ghost">See how scoring works</Link>
            <Link href="/sos" className="btn danger">Need help? Send SOS</Link>
          </div>
        </div>
        <svg className="map" viewBox="0 0 520 420" role="img" aria-label="Map of four flooded areas sized by priority score">
          <rect width="520" height="420" rx="14" fill="#DCEBEF" />
          <path d="M-10 190 C 90 140, 160 240, 260 200 S 440 150, 530 210 L530 250 C 440 200, 340 260, 260 250 S 90 190, -10 240 Z" fill="#A9D0DB" />
          {pins.map((p) => (
            <g key={p.name}>
              {p.top && <circle className="pulse" cx={p.x} cy={p.y} r={p.r} fill="none" stroke="#E8590C" strokeWidth="2" />}
              <circle cx={p.x} cy={p.y} r={p.r} fill={p.top ? "#E8590C" : "#12303F"} />
              <text x={p.x + p.r + 8} y={p.y - 2} className="pin-name">{p.name}</text>
              <text x={p.x + p.r + 8} y={p.y + 16} className="pin-score">score {p.score}</text>
            </g>
          ))}
        </svg>
      </section>

      <section className="grid3">
        <article>
          <h2>Three resources, one plan</h2>
          <p>Boats, medical kits and food packets are allocated together, so no area is left with boats but no supplies.</p>
        </article>
        <article>
          <h2>Priority you can explain</h2>
          <p>Score is people multiplied by severity (1 to 5). Anyone on the team can check why an area ranks where it does.</p>
        </article>
        <article>
          <h2>No area left at zero</h2>
          <p>Supplies are shared by score first. Anything left over goes to the areas that are still short, highest priority first.</p>
        </article>
      </section>
    </main>
  );
}
