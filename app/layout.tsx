import type { Metadata } from "next";
import Link from "next/link";
import { Compass } from "lucide-react";
import { Theme } from "@/components/theme";
import "./globals.css";
import "leaflet/dist/leaflet.css";
const site = process.env.SITE_URL ?? "http://localhost:3000";
export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: {
    default: "TripPilot | Smart Travel Planner",
    template: "%s | TripPilot",
  },
  description:
    "Discover destinations and plan your itinerary, travel budget and packing checklist in one place.",
  openGraph: { siteName: "TripPilot", type: "website" },
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <a className="skip" href="#content">
          Skip to content
        </a>
        <header className="site-header">
          <nav className="shell nav" aria-label="Main navigation">
            <Link className="brand" href="/">
              <span className="brand-icon">
                <Compass size={21} />
              </span>
              TripPilot
            </Link>
            <div className="nav-links">
              <Link href="/destinations">Explore</Link>
              <Link href="/dashboard">My trips</Link>
            </div>
            <div className="nav-actions">
              <Theme />
              <Link className="login-link" href="/login">
                Log in
              </Link>
              <Link className="button primary small" href="/register">
                Get started
              </Link>
            </div>
          </nav>
        </header>
        <main id="content">{children}</main>
        <footer className="site-footer">
          <div className="shell footer-row">
            <Link className="brand" href="/">
              <Compass size={21} /> TripPilot
            </Link>
            <a className="text-link" href="https://www.geonames.org/">
              City data by GeoNames
            </a>
            <Link href="/destinations">Explore destinations</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
