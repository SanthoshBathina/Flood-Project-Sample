import Link from "next/link";

export const metadata = { title: "How it works – FloodWatch" };

export default function How() {
  return (
    <main className="page narrow">
      <h1>How FloodWatch decides</h1>
      <ol className="steps">
        <li><h2>Enter affected areas</h2><p>For each area, add the number of people at risk and a severity from 1 (minor waterlogging) to 5 (life-threatening flooding).</p></li>
        <li><h2>Score each area</h2><p>Priority score = people × severity. An area with 120 people at severity 5 scores 600 and outranks 300 people at severity 1.</p></li>
        <li><h2>Work out what each area needs</h2><p>1 boat per 10 people, 1 medical kit per 5 people, 3 food packets per person.</p></li>
        <li><h2>Share supplies by score</h2><p>Each area gets a share of every resource in proportion to its score, never more than it needs.</p></li>
        <li><h2>Redistribute the leftovers</h2><p>Supplies not used in the first pass go to the highest-priority areas that are still short, until nothing is left or every need is met.</p></li>
      </ol>
      <h2>Technology</h2>
      <p>The interface is built with React components and hooks. Next.js provides file-based routing, the server-rendered pages, and the <code>/api/allocate</code> route that runs the algorithm.</p>
      <Link href="/dashboard" className="btn">Open dashboard</Link>
    </main>
  );
}
