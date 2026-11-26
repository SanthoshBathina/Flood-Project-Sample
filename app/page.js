import Link from "next/link";
import LiveEmergencyOverview from "../components/LiveEmergencyOverview";

function Icon({ name }) {
  const paths = {
    report: <><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.6 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z" /></>,
    allocate: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M17.5 14v7M14 17.5h7" /></>,
    response: <><path d="M3 12h4l2-5 4 10 2-5h6" /><circle cx="12" cy="12" r="9" /></>,
    monitoring: <><path d="M3 18c3-5 6-8 9-8s6 3 9 8" /><path d="M5 21h14M12 10V3" /><circle cx="12" cy="3" r="1" /></>,
    sos: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    resources: <><path d="M4 6h16v12H4z" /><path d="M8 6V4h8v2M8 12h8M12 9v6" /></>,
    team: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    tracking: <><circle cx="12" cy="12" r="3" /><path d="M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12" /><path d="M12 6v6l4 2" /></>,
  };
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

export default function Home() {
  return (
    <main>
      <section className="hero">
        <div className="hero-text">
          <span className="eyebrow"><span className="status-dot" /> Emergency coordination platform</span>
          <h1>Smart Flood Rescue &amp; Emergency Response System</h1>
          <p className="lead">FloodWatch connects emergency requests with rescue resources, helping teams prioritize affected areas and respond with the right boats, medical supplies and food.</p>
          <div className="hero-actions">
            <Link href="/sos" className="btn hero-primary"><Icon name="report" /> Report Emergency</Link>
            <Link href="/dashboard" className="btn hero-secondary"><Icon name="allocate" /> Explore Dashboard</Link>
          </div>
        </div>
        <div className="hero-visual" role="img" aria-label="Flood emergency coordination map">
          <div className="visual-top">
            <div><span className="visual-kicker">REGION VIEW</span><strong>Flood response map</strong></div>
            <span className="live-badge"><span /> LIVE</span>
          </div>
          <svg className="map" viewBox="0 0 520 420">
            <rect width="520" height="420" rx="18" fill="#EAF2F4" />
            <path d="M-20 230 C70 180 125 285 220 235 S390 155 540 220" fill="none" stroke="#9FC3CE" strokeWidth="54" />
            <path d="M-20 230 C70 180 125 285 220 235 S390 155 540 220" fill="none" stroke="#C8DDE3" strokeWidth="28" />
            <g fill="#CAD8DC" stroke="#B4C7CC">
              <rect x="52" y="72" width="74" height="44" rx="7" /><rect x="164" y="55" width="92" height="58" rx="7" />
              <rect x="325" y="82" width="70" height="44" rx="7" /><rect x="420" y="132" width="62" height="46" rx="7" />
              <rect x="68" y="302" width="88" height="48" rx="7" /><rect x="248" y="300" width="74" height="56" rx="7" />
              <rect x="374" y="318" width="96" height="42" rx="7" />
            </g>
            <g className="map-pin">
              <circle cx="150" cy="150" r="34" fill="#F9D8D1" /><circle cx="150" cy="150" r="16" fill="#E8590C" />
              <path d="M150 143v14M143 150h14" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
            </g>
            <g className="map-pin">
              <circle cx="350" cy="112" r="25" fill="#CFE1E5" /><circle cx="350" cy="112" r="11" fill="#12303F" />
            </g>
            <g className="map-pin">
              <circle cx="390" cy="270" r="22" fill="#CFE1E5" /><circle cx="390" cy="270" r="9" fill="#12303F" />
            </g>
            <path d="M150 150 C210 185 280 168 350 112" fill="none" stroke="#12303F" strokeWidth="3" strokeDasharray="7 7" />
          </svg>
          <div className="visual-caption"><span className="visual-shield"><Icon name="response" /></span><div><strong>Coordinated response</strong><small>Reports connect directly to rescue teams</small></div></div>
        </div>
      </section>

      <LiveEmergencyOverview />

      <section className="home-section how-section">
        <div className="section-heading">
          <span>HOW IT WORKS</span>
          <h2>From emergency report to rescue response</h2>
        </div>
        <div className="workflow">
          <article>
            <div className="workflow-icon"><Icon name="report" /></div>
            <span>01</span><h3>Report Emergency</h3>
            <p>Share the location, number of people and immediate rescue needs.</p>
          </article>
          <article>
            <div className="workflow-icon"><Icon name="allocate" /></div>
            <span>02</span><h3>Smart Resource Allocation</h3>
            <p>Prioritize affected areas and distribute available rescue resources.</p>
          </article>
          <article>
            <div className="workflow-icon"><Icon name="response" /></div>
            <span>03</span><h3>Rescue Response</h3>
            <p>Coordinate teams and track each emergency until it is resolved.</p>
          </article>
        </div>
      </section>

      <section className="home-section features-section">
        <div className="section-heading">
          <span>PLATFORM FEATURES</span>
          <h2>Built for faster, coordinated action</h2>
        </div>
        <div className="features-grid">
          {[
            ["monitoring", "Interactive flood monitoring", "See affected areas and understand regional flood risk."],
            ["sos", "SOS emergency reporting", "Submit urgent requests with location and contact details."],
            ["resources", "Intelligent resource allocation", "Balance boats, medical kits and food by area priority."],
            ["team", "Rescue team coordination", "Keep responders aligned on incoming and active alerts."],
            ["tracking", "Real-time emergency tracking", "Follow active, responding and resolved cases as statuses change."],
          ].map(([icon, title, text]) => (
            <article className="feature-card" key={title}>
              <div className="feature-icon"><Icon name={icon} /></div>
              <h3>{title}</h3><p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
