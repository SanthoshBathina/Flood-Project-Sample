import "./globals.css";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { getUser } from "../lib/auth";
import { Archivo, IBM_Plex_Sans } from "next/font/google";

const head = Archivo({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-head" });
const body = IBM_Plex_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-body" });

export const metadata = {
  title: "FloodWatch – Flood Rescue Resource Optimization System",
  description: "Allocate boats, medical kits and food packets to the areas that need them most.",
};

export default async function RootLayout({ children }) {
  const user = await getUser();
  return (
    <html lang="en">
      <body className={`${head.variable} ${body.variable}`}>
        <header className="top">
          <Link href="/" className="brand">FloodWatch</Link>
          <nav>
            <Link href="/how-it-works">How it works</Link>
            <Link href="/dashboard">Dashboard</Link>
            {user?.role === "responder" && <Link href="/rescue-dashboard">Rescue team</Link>}
            <Link href="/sos" className="btn small danger">SOS</Link>
            {user ? (
              <>
                <span className="who">{user.name}</span>
                <form action="/api/auth/logout" method="post"><button className="link">Log out</button></form>
              </>
            ) : (
              <Link href="/login" className="btn small ghost">Log in</Link>
            )}
          </nav>
        </header>
        {children}
        <footer className="foot">
          <p>FloodWatch is a Flood Rescue Resource Optimization System built with React and Next.js.</p>
        </footer>
      </body>
    </html>
  );
}
